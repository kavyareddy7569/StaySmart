
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const db = require('./db');

const { verifyToken } = require('./middleware/auth');

const app = express();

// Middleware
app.use(cors({
    origin: [
        'http://localhost:5173',
        'https://stay-smart-two.vercel.app',
        'https://stay-smart-git-main-staysmart1.vercel.app'
    ]
}));

app.use(express.json());

// Home route
app.get('/', (req, res) => {
    res.json({
        message: 'StaySmart Backend is Running!'
    });
});

// Test database connection
app.get('/api/test-db', async (req, res) => {
    try {
        await db.query('SELECT 1');

        res.json({
            message: 'MySQL connected successfully!'
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: 'Database connection failed'
        });
    }
});

// Main routes
app.use('/api', require('./routes/auth'));
app.use('/api/hostels', require('./routes/hostels'));
app.use('/api/wishlist', require('./routes/wishlist'));
app.use('/api/bookings', require('./routes/bookings'));
app.use('/api/reviews', require('./routes/reviews'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/complaints', require('./routes/complaints'));
app.use('/api/payments', require('./routes/payments'));

// Student notifications
app.get('/api/notifications', verifyToken, async (req, res) => {
    try {
        const [rows] = await db.execute(
            `SELECT * FROM notifications
             WHERE user_id = ?
             ORDER BY created_at DESC`,
            [req.user.id]
        );

        res.json(rows);
    } catch (error) {
        console.error('Notification loading error:', error);

        res.status(500).json({
            message: 'Unable to load notifications'
        });
    }
});

// Mark notification as read
app.patch('/api/notifications/:id/read', verifyToken, async (req, res) => {
    try {
        await db.execute(
            `UPDATE notifications
             SET is_read = TRUE
             WHERE id = ? AND user_id = ?`,
            [req.params.id, req.user.id]
        );

        res.json({
            success: true,
            message: 'Notification marked as read'
        });
    } catch (error) {
        console.error('Notification update error:', error);

        res.status(500).json({
            message: 'Unable to update notification'
        });
    }
});

// Start server
const PORT = process.env.PORT || 5000;

async function startServer() {
    try {
        await db.query('SELECT 1');

        console.log('MySQL Database Connected Successfully!');

        app.listen(PORT, () => {
            console.log(
                `StaySmart server running at http://localhost:${PORT}`
            );
        });

    } catch (error) {
        console.error(
            'Database connection failed:',
            error.message
        );
    }
}

startServer();
