
const express = require('express');
const db = require('../db');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

router.post('/', verifyToken, async (req, res) => {
    const { hostel_id, room_id, move_in_date, months } = req.body;
    const duration = Number(months);

    if (!hostel_id || !room_id || !move_in_date ||
        !Number.isInteger(duration) || duration < 1 || duration > 12) {
        return res.status(400).json({ message: 'Enter valid booking details' });
    }

    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        const [rooms] = await connection.execute(`
            SELECT r.*, h.is_approved
            FROM rooms r
            JOIN hostels h ON h.id = r.hostel_id
            WHERE r.id = ? AND r.hostel_id = ?
            FOR UPDATE
        `, [room_id, hostel_id]);

        if (!rooms.length || !rooms[0].is_approved) {
            await connection.rollback();
            return res.status(404).json({ message: 'Room not available' });
        }

        const room = rooms[0];

        if (room.available_beds < 1) {
            await connection.rollback();
            return res.status(409).json({ message: 'No beds available' });
        }

        const total = Number(room.monthly_rent) * duration;

        const [result] = await connection.execute(`
            INSERT INTO bookings
            (user_id, hostel_id, room_id, booking_date,
             move_in_date, months, total_amount, booking_status)
            VALUES (?, ?, ?, CURDATE(), ?, ?, ?, 'Pending')
        `, [
            req.user.id, hostel_id, room_id,
            move_in_date, duration, total
        ]);

        await connection.execute(
            'UPDATE rooms SET available_beds = available_beds - 1 WHERE id = ?',
            [room_id]
        );

        await connection.execute(
            'INSERT INTO notifications (user_id, message) VALUES (?, ?)',
            [req.user.id, `Your booking request #${result.insertId} has been created.`]
        );

        await connection.commit();

        res.status(201).json({
            message: 'Booking request created',
            bookingId: result.insertId,
            totalAmount: total,
            status: 'Pending'
        });
    } catch (error) {
        await connection.rollback();
        console.error(error);
        res.status(500).json({ message: 'Booking could not be created' });
    } finally {
        connection.release();
    }
});

router.get('/', verifyToken, async (req, res) => {
    try {
        const [rows] = await db.execute(`
            SELECT b.*, h.name AS hostel_name, h.location,
                   r.room_type
            FROM bookings b
            JOIN hostels h ON h.id = b.hostel_id
            LEFT JOIN rooms r ON r.id = b.room_id
            WHERE b.user_id = ?
            ORDER BY b.created_at DESC
        `, [req.user.id]);

        res.json(rows);
    } catch (error) {
        res.status(500).json({ message: 'Unable to load bookings' });
    }
});

router.patch('/:id/cancel', verifyToken, async (req, res) => {
    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        const [rows] = await connection.execute(`
            SELECT * FROM bookings
            WHERE id = ? AND user_id = ?
            FOR UPDATE
        `, [req.params.id, req.user.id]);

        if (!rows.length) {
            await connection.rollback();
            return res.status(404).json({ message: 'Booking not found' });
        }

        const booking = rows[0];

        if (booking.booking_status !== 'Pending') {
            await connection.rollback();
            return res.status(400).json({
                message: 'Only pending bookings can be cancelled'
            });
        }

        await connection.execute(
            "UPDATE bookings SET booking_status = 'Cancelled' WHERE id = ?",
            [booking.id]
        );

        if (booking.room_id) {
            await connection.execute(
                'UPDATE rooms SET available_beds = available_beds + 1 WHERE id = ?',
                [booking.room_id]
            );
        }

        await connection.commit();
        res.json({ message: 'Booking cancelled' });
    } catch (error) {
        await connection.rollback();
        res.status(500).json({ message: 'Unable to cancel booking' });
    } finally {
        connection.release();
    }
});

module.exports = router;
