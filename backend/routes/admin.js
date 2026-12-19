
const express = require('express');
const db = require('../db');
const { verifyToken, verifyAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(verifyToken, verifyAdmin);

// Dashboard statistics
router.get('/stats', async (req, res) => {
    try {
        const [hostels] = await db.execute('SELECT COUNT(*) AS total FROM hostels');
        const [approved] = await db.execute('SELECT COUNT(*) AS total FROM hostels WHERE is_approved = TRUE');
        const [students] = await db.execute("SELECT COUNT(*) AS total FROM users WHERE role = 'student'");
        const [bookings] = await db.execute('SELECT COUNT(*) AS total FROM bookings');
        const [payments] = await db.execute("SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE payment_status = 'Success'");

        res.json({
            totalHostels: hostels[0].total,
            approvedHostels: approved[0].total,
            totalStudents: students[0].total,
            totalBookings: bookings[0].total,
            successfulPayments: payments[0].total
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Unable to load dashboard' });
    }
});

// All hostels
router.get('/hostels', async (req, res) => {
    try {
        const [rows] = await db.execute(
            'SELECT * FROM hostels ORDER BY created_at DESC'
        );
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Unable to load hostels' });
    }
});

// Add hostel
router.post('/hostels', async (req, res) => {
    try {
        const {
            name, location, rent, hostel_type, facilities,
            image_url, latitude, longitude, contact_number,
            description, tour_url, video_url
        } = req.body;

        if (!name || !location || !rent ||
            !['Boys', 'Girls'].includes(hostel_type) ||
            Number(rent) <= 0) {
            return res.status(400).json({ message: 'Enter valid hostel details' });
        }

        const [result] = await db.execute(`
            INSERT INTO hostels
            (
                name, location, rent, hostel_type, facilities,
                image_url, latitude, longitude, contact_number,
                description, tour_url, video_url,
                is_approved, is_verified
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, FALSE, FALSE)
        `, [
            name,
            location,
            Number(rent),
            hostel_type,
            facilities || '',
            image_url || null,
            latitude === '' || latitude == null ? null : Number(latitude),
            longitude === '' || longitude == null ? null : Number(longitude),
            contact_number || null,
            description || null,
            tour_url || null,
            video_url || null
        ]);

        res.status(201).json({
            message: 'Hostel added. Awaiting approval.',
            hostelId: result.insertId
        });
    } catch (error) {
        console.error('Add hostel error:', error);
        res.status(500).json({ message: 'Unable to add hostel' });
    }
});

// Edit hostel
router.put('/hostels/:id', async (req, res) => {
    try {
        const {
            name, location, rent, hostel_type, facilities,
            image_url, latitude, longitude, contact_number,
            description, tour_url, video_url
        } = req.body;

        if (!name || !location || Number(rent) <= 0 ||
            !['Boys', 'Girls'].includes(hostel_type)) {
            return res.status(400).json({ message: 'Invalid hostel details' });
        }

        const [result] = await db.execute(`
            UPDATE hostels SET
                name = ?,
                location = ?,
                rent = ?,
                hostel_type = ?,
                facilities = ?,
                image_url = ?,
                latitude = ?,
                longitude = ?,
                contact_number = ?,
                description = ?,
                tour_url = ?,
                video_url = ?
            WHERE id = ?
        `, [
            name,
            location,
            Number(rent),
            hostel_type,
            facilities || '',
            image_url || null,
            latitude === '' || latitude == null ? null : Number(latitude),
            longitude === '' || longitude == null ? null : Number(longitude),
            contact_number || null,
            description || null,
            tour_url || null,
            video_url || null,
            req.params.id
        ]);

        if (!result.affectedRows) {
            return res.status(404).json({ message: 'Hostel not found' });
        }

        res.json({ message: 'Hostel updated successfully' });
    } catch (error) {
        console.error('Update hostel error:', error);
        res.status(500).json({ message: 'Unable to update hostel' });
    }
});

// Approve or reject a hostel
router.patch('/hostels/:id/approval', async (req, res) => {
    try {
        const { approved } = req.body;

        if (typeof approved !== 'boolean') {
            return res.status(400).json({ message: 'Approval value is required' });
        }

        const [result] = await db.execute(
            'UPDATE hostels SET is_approved = ?, is_verified = ? WHERE id = ?',
            [approved, approved, req.params.id]
        );

        if (!result.affectedRows) {
            return res.status(404).json({ message: 'Hostel not found' });
        }

        res.json({
            message: approved ? 'Hostel approved' : 'Hostel approval removed'
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Unable to update approval' });
    }
});

// Delete hostel
router.delete('/hostels/:id', async (req, res) => {
    try {
        const [result] = await db.execute(
            'DELETE FROM hostels WHERE id = ?',
            [req.params.id]
        );

        if (!result.affectedRows) {
            return res.status(404).json({ message: 'Hostel not found' });
        }

        res.json({ message: 'Hostel deleted successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: 'Unable to delete hostel. Check whether it has bookings.'
        });
    }
});

// Student management
router.get('/students', async (req, res) => {
    try {
        const [rows] = await db.execute(`
            SELECT id, name, email, created_at
            FROM users
            WHERE role = 'student'
            ORDER BY created_at DESC
        `);
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Unable to load students' });
    }
});

// Booking management
router.get('/bookings', async (req, res) => {
    try {
        const [rows] = await db.execute(`
            SELECT b.*, u.name AS student_name, u.email,
                   h.name AS hostel_name
            FROM bookings b
            JOIN users u ON u.id = b.user_id
            JOIN hostels h ON h.id = b.hostel_id
            ORDER BY b.created_at DESC
        `);
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Unable to load bookings' });
    }
});

// Change booking status
router.patch('/bookings/:id/status', async (req, res) => {
    try {
        const allowed = ['Pending', 'Confirmed', 'Cancelled', 'Completed'];
        const { status } = req.body;

        if (!allowed.includes(status)) {
            return res.status(400).json({ message: 'Invalid booking status' });
        }

        const [result] = await db.execute(
            'UPDATE bookings SET booking_status = ? WHERE id = ?',
            [status, req.params.id]
        );

        if (!result.affectedRows) {
            return res.status(404).json({ message: 'Booking not found' });
        }

        res.json({ message: 'Booking status updated' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Unable to update booking' });
    }
});

// Review management
router.get('/reviews', async (req, res) => {
    try {
        const [rows] = await db.execute(`
            SELECT r.*, u.name AS student_name, h.name AS hostel_name
            FROM reviews r
            JOIN users u ON u.id = r.user_id
            JOIN hostels h ON h.id = r.hostel_id
            ORDER BY r.created_at DESC
        `);
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Unable to load reviews' });
    }
});

router.delete('/reviews/:id', async (req, res) => {
    try {
        await db.execute('DELETE FROM reviews WHERE id = ?', [req.params.id]);
        res.json({ message: 'Review deleted' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Unable to delete review' });
    }
});

// Complaints
router.get('/complaints', async (req, res) => {
    try {
        const [rows] = await db.execute(`
            SELECT c.*, u.name AS student_name
            FROM complaints c
            JOIN users u ON u.id = c.user_id
            ORDER BY c.created_at DESC
        `);
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Unable to load complaints' });
    }
});

router.patch('/complaints/:id', async (req, res) => {
    try {
        const allowed = ['Open', 'In Progress', 'Resolved'];

        if (!allowed.includes(req.body.status)) {
            return res.status(400).json({ message: 'Invalid complaint status' });
        }

        await db.execute(
            'UPDATE complaints SET status = ? WHERE id = ?',
            [req.body.status, req.params.id]
        );

        res.json({ message: 'Complaint status updated' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Unable to update complaint' });
    }
});

module.exports = router;
