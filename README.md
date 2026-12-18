# MiniMart – Online Shopping Store

A simple, beginner-friendly e-commerce web application built with **HTML, CSS, Vanilla JavaScript, Node.js, Express.js, and SQLite**. Designed to be clean, easy to understand, and straightforward to demonstrate.

---

## Project Overview

MiniMart is a lightweight full-stack online shopping store where users can browse products, view product details, manage a shopping cart, register or log in with hashed passwords, and place orders that are saved in a local SQLite database.

When the server starts for the first time, it automatically creates `database.sqlite` with three tables (`Users`, `Products`, and `Orders`) and populates 6 sample products.

---

## Features

- **Home & Products Pages**: Clean navigation bar (`Home`, `Products`, `Cart`, `Login`) and responsive product grid displaying 6 sample products.
- **Product Details**: Dedicated product view showing the product image, name, full description, price, and an **Add to Cart** button.
- **Shopping Cart**: Add items, increase or decrease quantities, remove products, view the live total price, and persist cart items in `localStorage`.
- **User Authentication**: Simple registration and login forms connected to SQLite with secure password hashing via `bcryptjs`.
- **Checkout & Order Processing**: Customer delivery form (name, address, phone number), server-side order total calculation, order storage in SQLite, and instant order confirmation.

---

## Technologies Used

- **Frontend**: HTML5, CSS3, Vanilla JavaScript (`fetch` API)
- **Backend**: Node.js, Express.js
- **Database**: SQLite (`sqlite3`)
- **Security**: Password hashing with `bcryptjs`

---

## Project Folder Structure

```text
minimart/
├── public/
│   ├── index.html        # Main HTML structure for all store views
│   ├── style.css         # Responsive white & blue UI styling
│   └── script.js         # Frontend logic & Express API integration
├── server.js             # Express server and REST API endpoints
├── database.js           # SQLite tables setup & 6 sample products seeding
├── database.sqlite       # SQLite database (auto-created when server starts)
├── package.json          # Project metadata and npm dependencies
├── .gitignore            # Files excluded from GitHub (node_modules, .env, etc.)
├── LICENSE               # MIT License
└── README.md             # Project documentation
```

---

## Installation Instructions

### Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher recommended) and `npm` installed on your computer.

### Setup Steps

1. **Clone the repository**
   ```bash
   git clone https://github.com/<your-username>/minimart.git
   cd minimart
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

---

## Commands to Run the Project

Start the backend server and initialize the SQLite database:

```bash
npm start
```

Or run directly with Node:

```bash
node server.js
```

Once started, open your browser and visit:

```text
http://localhost:3000
```

---

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/products` | Retrieve all 6 products |
| `GET` | `/api/products/:id` | Retrieve details for a single product |
| `POST` | `/api/register` | Register a new user (hashes password) |
| `POST` | `/api/login` | Authenticate an existing user |
| `POST` | `/api/orders` | Save a new customer order to SQLite |

---

## Screenshots

> Add screenshots of your running application here before pushing to GitHub (e.g. save images in a `screenshots/` folder or drag-and-drop them directly into GitHub's README editor).

- **Home Page**: *Product grid with MiniMart navigation bar and Add to Cart buttons*
- **Product Details**: *Detailed view with product description and price*
- **Shopping Cart**: *Quantity controls (`+` / `-`), remove button, and order summary*
- **Checkout Confirmation**: *Customer delivery form and order confirmation message*

---

## License

This project is licensed under the [MIT License](LICENSE).
