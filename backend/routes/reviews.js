
const express = require('express');
const db = require('../db');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

router.get('/:hostelId', async (req, res) => {
    try {
        const [rows] = await db.execute(`
            SELECT r.id, r.rating, r.comment, r.created_at, u.name
            FROM reviews r
            JOIN users u ON u.id = r.user_id
            WHERE r.hostel_id = ?
            ORDER BY r.created_at DESC
        `, [req.params.hostelId]);

        res.json(rows);
    } catch (error) {
        res.status(500).json({ message: 'Unable to load reviews' });
    }
});

router.post('/', verifyToken, async (req, res) => {
    try {
        const { hostel_id, booking_id, rating, comment } = req.body;
        const score = Number(rating);

        if (!hostel_id || !booking_id ||
            !Number.isInteger(score) || score < 1 || score > 5) {
            return res.status(400).json({ message: 'Enter valid review details' });
        }

        const [bookings] = await db.execute(`
            SELECT id FROM bookings
            WHERE id = ? AND user_id = ? AND hostel_id = ?
            AND booking_status = 'Completed'
        `, [booking_id, req.user.id, hostel_id]);

        if (!bookings.length) {
            return res.status(403).json({
                message: 'A completed booking is required to review this hostel'
            });
        }

        await db.execute(`
            INSERT INTO reviews (user_id, hostel_id, booking_id, rating, comment)
            VALUES (?, ?, ?, ?, ?)
        `, [req.user.id, hostel_id, booking_id, score, comment || '']);

        res.status(201).json({ message: 'Review submitted successfully' });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'You already reviewed this booking' });
        }
        res.status(500).json({ message: 'Unable to submit review' });
    }
});

module.exports = router;
