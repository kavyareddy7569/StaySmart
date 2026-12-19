
const express = require('express');
const db = require('../db');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

router.get('/', verifyToken, async (req, res) => {
    try {
        const [rows] = await db.execute(`
            SELECT h.*
            FROM wishlist w
            JOIN hostels h ON h.id = w.hostel_id
            WHERE w.user_id = ? AND h.is_approved = TRUE
            ORDER BY w.created_at DESC
        `, [req.user.id]);

        res.json(rows);
    } catch (error) {
        res.status(500).json({ message: 'Unable to load wishlist' });
    }
});

router.post('/:hostelId', verifyToken, async (req, res) => {
    try {
        const [hostel] = await db.execute(
            'SELECT id FROM hostels WHERE id = ? AND is_approved = TRUE',
            [req.params.hostelId]
        );

        if (!hostel.length) {
            return res.status(404).json({ message: 'Hostel not found' });
        }

        await db.execute(
            'INSERT IGNORE INTO wishlist (user_id, hostel_id) VALUES (?, ?)',
            [req.user.id, req.params.hostelId]
        );

        res.json({ message: 'Hostel added to wishlist' });
    } catch (error) {
        res.status(500).json({ message: 'Unable to update wishlist' });
    }
});

router.delete('/:hostelId', verifyToken, async (req, res) => {
    try {
        await db.execute(
            'DELETE FROM wishlist WHERE user_id = ? AND hostel_id = ?',
            [req.user.id, req.params.hostelId]
        );

        res.json({ message: 'Hostel removed from wishlist' });
    } catch (error) {
        res.status(500).json({ message: 'Unable to remove hostel' });
    }
});

module.exports = router;
