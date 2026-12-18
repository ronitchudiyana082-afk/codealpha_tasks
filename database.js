// database.js - SQLite database setup and initial sample data for MiniMart

const path = require('path');
const sqlite3 = require('sqlite3').verbose();

// Path to the SQLite database file in the project root
const dbPath = path.join(__dirname, 'database.sqlite');

// Open (or create) the SQLite database connection
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error connecting to SQLite database:', err.message);
  } else {
    console.log('Connected to the SQLite database (database.sqlite).');
  }
});

/**
 * Helper function to generate a crisp, offline-friendly SVG product image
 * encoded as a base64 Data URL so product images always load reliably.
 */
function createProductImage(bgColor, accentColor, title, iconPath) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">
      <rect width="400" height="300" fill="${bgColor}" />
      <circle cx="200" cy="130" r="72" fill="#ffffff" />
      <g transform="translate(152, 82)" fill="none" stroke="${accentColor}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
        ${iconPath}
      </g>
      <text x="200" y="248" font-family="Arial, sans-serif" font-size="18" font-weight="bold" fill="#1e293b" text-anchor="middle">${title}</text>
    </svg>
  `.trim();

  return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
}

// 6 sample products inserted automatically when the Products table is empty
const sampleProducts = [
  {
    name: 'Wireless Headphones',
    description:
      'Comfortable over-ear Bluetooth headphones with clear stereo sound, built-in microphone, and up to 20 hours of battery life for everyday listening.',
    price: 49.99,
    image: createProductImage(
      '#eff6ff',
      '#2563eb',
      'Wireless Headphones',
      '<path d="M12 60V46a36 36 0 0 1 72 0v14"/><rect x="10" y="54" width="16" height="26" rx="6" fill="#dbeafe"/><rect x="70" y="54" width="16" height="26" rx="6" fill="#dbeafe"/>'
    )
  },
  {
    name: 'Smart Fitness Watch',
    description:
      'Lightweight digital smartwatch featuring step tracking, heart rate monitoring, sleep insights, and smartphone call and message notifications.',
    price: 69.99,
    image: createProductImage(
      '#f0f9ff',
      '#0284c7',
      'Smart Fitness Watch',
      '<rect x="30" y="10" width="36" height="14" rx="4"/><rect x="30" y="72" width="36" height="14" rx="4"/><rect x="22" y="24" width="52" height="48" rx="10" fill="#e0f2fe"/><polyline points="34 48 44 48 48 38 54 58 58 48 64 48"/>'
    )
  },
  {
    name: 'Everyday Laptop Backpack',
    description:
      'Water-resistant travel and college backpack with a padded 15.6-inch laptop sleeve, front organizer pocket, and breathable shoulder straps.',
    price: 39.50,
    image: createProductImage(
      '#eef2ff',
      '#4f46e5',
      'Laptop Backpack',
      '<path d="M36 24V16a12 12 0 0 1 24 0v8"/><rect x="20" y="24" width="56" height="62" rx="12" fill="#e0e7ff"/><rect x="30" y="52" width="36" height="22" rx="6"/><line x1="20" y1="42" x2="76" y2="42"/>'
    )
  },
  {
    name: 'Wireless Optical Mouse',
    description:
      'Ergonomic 2.4GHz wireless mouse with silent clicks, smooth optical tracking, and a compact USB receiver ideal for home or office use.',
    price: 19.99,
    image: createProductImage(
      '#eff6ff',
      '#1d4ed8',
      'Wireless Mouse',
      '<rect x="26" y="12" width="44" height="72" rx="22" fill="#dbeafe"/><line x1="48" y1="12" x2="48" y2="42"/><line x1="26" y1="42" x2="70" y2="42"/><line x1="48" y1="22" x2="48" y2="32"/>'
    )
  },
  {
    name: 'LED Desk Lamp',
    description:
      'Minimalist foldable LED study lamp with three brightness levels, eye-care diffused lighting, and a sturdy non-slip base.',
    price: 29.99,
    image: createProductImage(
      '#f0f9ff',
      '#2563eb',
      'LED Desk Lamp',
      '<path d="M32 82h32"/><path d="M48 82V50L28 24"/><path d="M22 24h28l8 12H18z" fill="#dbeafe"/><line x1="34" y1="42" x2="34" y2="48"/><line x1="44" y1="42" x2="44" y2="48"/>'
    )
  },
  {
    name: 'Insulated Coffee Mug',
    description:
      'Stainless steel 350ml travel mug with double-wall insulation that keeps coffee hot for hours and features a spill-resistant lid.',
    price: 15.99,
    image: createProductImage(
      '#eff6ff',
      '#0369a1',
      'Insulated Mug',
      '<path d="M24 30h40v42a12 12 0 0 1-12 12H36a12 12 0 0 1-12-12V30z" fill="#e0f2fe"/><path d="M64 38h10a8 8 0 0 1 0 16H64"/><line x1="20" y1="30" x2="68" y2="30"/><path d="M38 18c0-4 4-6 4-10"/><path d="M50 18c0-4 4-6 4-10"/>'
    )
  }
];

/**
 * Creates the Users, Products, and Orders tables if they do not exist,
 * and inserts 6 sample products if the Products table is empty.
 */
function initializeDatabase() {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      // 1. Users table
      db.run(
        `CREATE TABLE IF NOT EXISTS Users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          password TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        (err) => {
          if (err) return reject(err);
        }
      );

      // 2. Products table
      db.run(
        `CREATE TABLE IF NOT EXISTS Products (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          description TEXT NOT NULL,
          price REAL NOT NULL,
          image TEXT NOT NULL
        )`,
        (err) => {
          if (err) return reject(err);
        }
      );

      // 3. Orders table
      db.run(
        `CREATE TABLE IF NOT EXISTS Orders (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER,
          customer_name TEXT NOT NULL,
          address TEXT NOT NULL,
          phone TEXT NOT NULL,
          items TEXT NOT NULL,
          total_price REAL NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES Users(id)
        )`,
        (err) => {
          if (err) return reject(err);
        }
      );

      // Check how many products exist; insert 6 sample products if empty
      db.get('SELECT COUNT(*) AS count FROM Products', (err, row) => {
        if (err) return reject(err);

        if (row.count === 0) {
          const insertStmt = db.prepare(
            'INSERT INTO Products (name, description, price, image) VALUES (?, ?, ?, ?)'
          );

          for (const product of sampleProducts) {
            insertStmt.run(product.name, product.description, product.price, product.image);
          }

          insertStmt.finalize((finalizeErr) => {
            if (finalizeErr) return reject(finalizeErr);
            console.log('Inserted 6 sample products into Products table.');
            resolve();
          });
        } else {
          resolve();
        }
      });
    });
  });
}

module.exports = {
  db,
  initializeDatabase
};
