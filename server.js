// server.js - Express.js backend server and API routes for MiniMart

const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');
const { db, initializeDatabase } = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware to parse incoming JSON request bodies
app.use(express.json());

// Serve static frontend files (HTML, CSS, JS) from the public folder
app.use(express.static(path.join(__dirname, 'public')));

// =========================================================
// PRODUCT API ROUTES
// =========================================================

// GET /api/products - Fetch all products from SQLite
app.get('/api/products', (req, res) => {
  db.all('SELECT * FROM Products ORDER BY id ASC', [], (err, rows) => {
    if (err) {
      console.error('Database error fetching products:', err.message);
      return res.status(500).json({ error: 'Failed to load products.' });
    }
    res.json(rows);
  });
});

// GET /api/products/:id - Fetch a single product by ID
app.get('/api/products/:id', (req, res) => {
  const productId = Number(req.params.id);
  if (!Number.isInteger(productId) || productId <= 0) {
    return res.status(400).json({ error: 'Invalid product ID.' });
  }

  db.get('SELECT * FROM Products WHERE id = ?', [productId], (err, row) => {
    if (err) {
      console.error('Database error fetching product:', err.message);
      return res.status(500).json({ error: 'Failed to load product details.' });
    }
    if (!row) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    res.json(row);
  });
});

// =========================================================
// USER AUTHENTICATION API ROUTES
// =========================================================

// POST /api/register - Register a new user with password hashing
app.post('/api/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // Basic input validation
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }

    const trimmedName = String(name).trim();
    const normalizedEmail = String(email).trim().toLowerCase();

    if (trimmedName.length < 2) {
      return res.status(400).json({ error: 'Name must be at least 2 characters.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    // Check if an account with this email already exists
    db.get('SELECT id FROM Users WHERE email = ?', [normalizedEmail], async (err, existingUser) => {
      if (err) {
        console.error('Database error checking user:', err.message);
        return res.status(500).json({ error: 'Server error during registration.' });
      }

      if (existingUser) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }

      // Hash the password securely before saving to SQLite
      const saltRounds = 10;
      const hashedPassword = await bcrypt.hash(String(password), saltRounds);

      db.run(
        'INSERT INTO Users (name, email, password) VALUES (?, ?, ?)',
        [trimmedName, normalizedEmail, hashedPassword],
        function (insertErr) {
          if (insertErr) {
            console.error('Database error creating user:', insertErr.message);
            return res.status(500).json({ error: 'Failed to register user.' });
          }

          res.status(201).json({
            message: 'Registration successful! You can now log in.',
            user: {
              id: this.lastID,
              name: trimmedName,
              email: normalizedEmail
            }
          });
        }
      );
    });
  } catch (error) {
    console.error('Unexpected error in /api/register:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// POST /api/login - Authenticate an existing user
app.post('/api/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();

  db.get('SELECT * FROM Users WHERE email = ?', [normalizedEmail], async (err, user) => {
    if (err) {
      console.error('Database error during login:', err.message);
      return res.status(500).json({ error: 'Server error during login.' });
    }

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // Compare the provided password with the stored bcrypt hash
    const isPasswordMatch = await bcrypt.compare(String(password), user.password);
    if (!isPasswordMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    res.json({
      message: 'Login successful!',
      user: {
        id: user.id,
        name: user.name,
        email: user.email
      }
    });
  });
});

// =========================================================
// ORDER PROCESSING API ROUTE
// =========================================================

// POST /api/orders - Save a customer order to SQLite
app.post('/api/orders', (req, res) => {
  const { userId, customerName, address, phone, items } = req.body;

  // Validate customer details and cart items
  if (!customerName || !address || !phone) {
    return res.status(400).json({ error: 'Customer name, address, and phone number are required.' });
  }

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Your cart is empty.' });
  }

  // Fetch current products from DB to verify prices and compute total server-side
  db.all('SELECT id, name, price FROM Products', [], (err, products) => {
    if (err) {
      console.error('Database error verifying order items:', err.message);
      return res.status(500).json({ error: 'Failed to process order.' });
    }

    const productMap = new Map(products.map((p) => [p.id, p]));
    const verifiedItems = [];
    let totalPrice = 0;

    for (const item of items) {
      const product = productMap.get(Number(item.id));
      const quantity = Number(item.quantity);

      if (!product || !Number.isInteger(quantity) || quantity <= 0) {
        return res.status(400).json({ error: 'Invalid item or quantity in cart.' });
      }

      const lineTotal = product.price * quantity;
      totalPrice += lineTotal;

      verifiedItems.push({
        id: product.id,
        name: product.name,
        price: product.price,
        quantity
      });
    }

    totalPrice = Number(totalPrice.toFixed(2));
    const parsedUserId = userId ? Number(userId) : null;

    db.run(
      `INSERT INTO Orders (user_id, customer_name, address, phone, items, total_price)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        parsedUserId,
        String(customerName).trim(),
        String(address).trim(),
        String(phone).trim(),
        JSON.stringify(verifiedItems),
        totalPrice
      ],
      function (insertErr) {
        if (insertErr) {
          console.error('Database error saving order:', insertErr.message);
          return res.status(500).json({ error: 'Failed to save order.' });
        }

        res.status(201).json({
          message: 'Order placed successfully!',
          orderId: this.lastID,
          totalPrice
        });
      }
    );
  });
});

// Fallback route: serve index.html for unknown non-API paths
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Initialize the SQLite database first, then start the Express server
initializeDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`MiniMart server is running at http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to initialize database:', err);
    process.exit(1);
  });
