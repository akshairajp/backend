// Load environment variables from .env file
require('dotenv').config();

// Standard package imports
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');

// Using mysql2/promise for clean async/await syntax
const mysql = require('mysql2/promise');

// --- Canvas Environment Context Setup (Mandatory) ---
// These variables are provided by the hosting environment.
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
const firebaseConfig = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : {};
// Note: We are using MySQL for storage, but we must acknowledge the environment context.
console.log(`[APP] Initializing backend for App ID: ${appId}`);
// ---------------------------------------------------

const app = express();
const port = process.env.PORT || 3000;

// --- 1. Middleware Setup ---
// Enable All CORS Requests (Crucial for Angular frontend)
app.use(cors({
    origin: 'http://localhost:4200' // Change this to your Angular app's URL
}));

// Parse application/json and application/x-www-form-urlencoded
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// --- 2. Database Connection Pool ---
let pool;
try {
    pool = mysql.createPool({
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0
    });
    console.log('[DB] MySQL Connection Pool created successfully.');

    // Test connection
    pool.getConnection()
        .then(connection => {
            console.log('[DB] Test connection successful.');
            connection.release(); // Release the connection immediately
        })
        .catch(err => {
            console.error('[DB] Error connecting to MySQL:', err.message);
            console.error('Check your .env credentials and ensure MySQL server is running.');
        });

} catch (error) {
    console.error('[DB] Failed to create MySQL Pool:', error.message);
    process.exit(1);
}

// --- 3. CRUD API Routes for 'Products' ---

// GET All Products (READ)
app.get('/api/products', async (req, res) => {
    try {
        // Query to select all products
        const query = 'SELECT * FROM products ORDER BY id DESC';
        const [rows] = await pool.query(query);
        res.json(rows);
    } catch (error) {
        console.error('Error fetching products:', error);
        res.status(500).json({ message: 'Error fetching products from database.' });
    }
});

// POST New Product (CREATE)
app.post('/api/products', async (req, res) => {
    const { name, price, description, quantity, category } = req.body;
    if (!name || !price) {
        return res.status(400).json({ message: 'Name and Price are required.' });
    }

    try {
        // Insert a new product into the table
        const query = 'INSERT INTO products (name, price, description, quantity, category) VALUES (?, ?, ?)';
        const [result] = await pool.query(query, [name, price, description, quantity, category]);
        
        // Respond with the newly created product ID
        res.status(201).json({ 
            id: result.insertId, 
            name, 
            price, 
            description,
            quantity,
            category
        });
    } catch (error) {
        console.error('Error creating product:', error);
        res.status(500).json({ message: 'Error creating product.' });
    }
});

// GET Single Product by ID (READ ONE)
app.get('/api/products/:id', async (req, res) => {
    const productId = req.params.id;
    try {
        const query = 'SELECT * FROM products WHERE id = ?';
        const [rows] = await pool.query(query, [productId]);
        
        if (rows.length === 0) {
            return res.status(404).json({ message: 'Product not found.' });
        }
        res.json(rows[0]);
    } catch (error) {
        console.error(`Error fetching product ${productId}:`, error);
        res.status(500).json({ message: 'Error fetching product details.' });
    }
});

// PUT Update Product (UPDATE)
app.put('/api/products/:id', async (req, res) => {
    const productId = req.params.id;
    const { name, price, description, quantity, category } = req.body;
    
    if (!name || !price) {
        return res.status(400).json({ message: 'Name and Price are required for update.' });
    }

    try {
        // Update the product based on ID
        const query = 'UPDATE products SET name = ?, price = ?, description = ?, quantity = ?, category = ? WHERE id = ?';
        const [result] = await pool.query(query, [name, price, description, quantity, category, productId]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Product not found for update.' });
        }

        res.json({ message: 'Product updated successfully.' });
    } catch (error) {
        console.error(`Error updating product ${productId}:`, error);
        res.status(500).json({ message: 'Error updating product.' });
    }
});

// DELETE Product (DELETE)
app.delete('/api/products/:id', async (req, res) => {
    const productId = req.params.id;
    try {
        const query = 'DELETE FROM products WHERE id = ?';
        const [result] = await pool.query(query, [productId]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Product not found for deletion.' });
        }

        res.json({ message: 'Product deleted successfully.' });
    } catch (error) {
        console.error(`Error deleting product ${productId}:`, error);
        res.status(500).json({ message: 'Error deleting product.' });
    }
});

// --- 4. Server Start ---
app.listen(port, () => {
    console.log(`[SERVER] Express backend listening at http://localhost:${port}`);
    console.log('[SERVER] Backend is ready to serve Angular requests!');
});