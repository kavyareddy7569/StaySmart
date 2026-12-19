
const express = require('express');
const db = require('../db');

const router = express.Router();

router.get('/', async (req, res) => {
    try {
        const { location, type, maxRent } = req.query;

        let sql = `
            SELECT * FROM hostels
            WHERE is_approved = TRUE
        `;
        const values = [];

        if (location) {
            sql += ' AND location LIKE ?';
            values.push(`%${location}%`);
        }

        if (type && ['Boys', 'Girls'].includes(type)) {
            sql += ' AND hostel_type = ?';
            values.push(type);
        }

        if (maxRent) {
            sql += ' AND rent <= ?';
            values.push(Number(maxRent));
        }

        sql += ' ORDER BY created_at DESC';

        const [hostels] = await db.execute(sql, values);
        res.json(hostels);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Unable to load hostels' });
    }
});

router.get('/:id', async (req, res) => {
    try {
        const [rows] = await db.execute(
            'SELECT * FROM hostels WHERE id = ? AND is_approved = TRUE',
            [req.params.id]
        );

        if (!rows.length) {
            return res.status(404).json({ message: 'Hostel not found' });
        }

        const [rooms] = await db.execute(
            'SELECT * FROM rooms WHERE hostel_id = ?',
            [req.params.id]
        );

        res.json({ ...rows[0], rooms });
    } catch (error) {
        res.status(500).json({ message: 'Unable to load hostel details' });
    }
});

module.exports = router;
