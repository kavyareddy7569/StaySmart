
const express = require('express');
const Razorpay = require('razorpay');
const crypto = require('crypto');
const db = require('../db');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

function getRazorpay() {
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
        throw new Error('Razorpay test credentials are not configured');
    }

    return new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET
    });
}

// Create a payment order for the logged-in student's pending booking
router.post('/create-order', verifyToken, async (req, res) => {
    try {
        const { booking_id } = req.body;

        const [rows] = await db.execute(`
            SELECT * FROM bookings
            WHERE id = ? AND user_id = ? AND booking_status = 'Pending'
        `, [booking_id, req.user.id]);

        if (!rows.length) {
            return res.status(404).json({ message: 'Pending booking not found' });
        }

        const booking = rows[0];
        const amount = Math.round(Number(booking.total_amount) * 100);

        const order = await getRazorpay().orders.create({
            amount,
            currency: 'INR',
            receipt: `booking_${booking.id}`
        });

        await db.execute(`
            INSERT INTO payments
            (booking_id, user_id, amount, payment_method,
             razorpay_order_id, payment_status)
            VALUES (?, ?, ?, 'Razorpay', ?, 'Pending')
        `, [booking.id, req.user.id, booking.total_amount, order.id]);

        res.json({
            key: process.env.RAZORPAY_KEY_ID,
            orderId: order.id,
            amount: order.amount,
            currency: order.currency
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Unable to create payment order' });
    }
});

// Verify the payment after checkout
router.post('/verify', verifyToken, async (req, res) => {
    const {
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature
    } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        return res.status(400).json({ message: 'Payment details are incomplete' });
    }

    try {
        const expectedSignature = crypto
            .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest('hex');

        const received = Buffer.from(razorpay_signature);
        const expected = Buffer.from(expectedSignature);

        if (received.length !== expected.length ||
            !crypto.timingSafeEqual(received, expected)) {
            return res.status(400).json({ message: 'Payment signature invalid' });
        }

        const connection = await db.getConnection();

        try {
            await connection.beginTransaction();

            const [payments] = await connection.execute(`
                SELECT * FROM payments
                WHERE razorpay_order_id = ? AND user_id = ?
                FOR UPDATE
            `, [razorpay_order_id, req.user.id]);

            if (!payments.length) {
                await connection.rollback();
                return res.status(404).json({ message: 'Payment order not found' });
            }

            if (payments[0].payment_status === 'Success') {
                await connection.rollback();
                return res.json({ message: 'Payment already verified' });
            }

            await connection.execute(`
                UPDATE payments
                SET razorpay_payment_id = ?, payment_status = 'Success'
                WHERE id = ?
            `, [razorpay_payment_id, payments[0].id]);

            await connection.execute(`
                UPDATE bookings SET booking_status = 'Confirmed'
                WHERE id = ? AND user_id = ?
            `, [payments[0].booking_id, req.user.id]);

            await connection.execute(
                'INSERT INTO notifications (user_id, message) VALUES (?, ?)',
                [req.user.id, 'Your payment was successful and your booking is confirmed.']
            );

            await connection.commit();
            res.json({ message: 'Payment verified and booking confirmed' });
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Payment verification failed' });
    }
});

router.get('/history', verifyToken, async (req, res) => {
    try {
        const [rows] = await db.execute(`
            SELECT p.*, h.name AS hostel_name
            FROM payments p
            JOIN bookings b ON b.id = p.booking_id
            JOIN hostels h ON h.id = b.hostel_id
            WHERE p.user_id = ?
            ORDER BY p.created_at DESC
        `, [req.user.id]);

        res.json(rows);
    } catch (error) {
        res.status(500).json({ message: 'Unable to load payment history' });
    }
});

module.exports = router;
