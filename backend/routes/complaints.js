
const express = require('express');
const router = express.Router();
const db = require('../db');
const { verifyToken } = require('../middleware/auth');

// Check that the logged-in user is an admin
function verifyAdmin(req, res, next) {
    if (!req.user || String(req.user.role).toLowerCase() !== 'admin') {
        return res.status(403).json({
            message: 'Admin access required'
        });
    }
    next();
}

// STUDENT: Submit a support message
router.post('/', verifyToken, async (req, res) => {
    try {
        const { hostel_id, subject, description } = req.body;

        if (!subject || !description) {
            return res.status(400).json({
                message: 'Enter complaint subject and description'
            });
        }

        const [result] = await db.execute(
            `INSERT INTO complaints
             (user_id, hostel_id, subject, description)
             VALUES (?, ?, ?, ?)`,
            [req.user.id, hostel_id || null, subject, description]
        );

        res.status(201).json({
            success: true,
            message: 'Support message submitted successfully',
            complaintId: result.insertId
        });
    } catch (error) {
        console.error('Complaint submission error:', error);
        res.status(500).json({
            message: 'Unable to submit support message'
        });
    }
});

// ADMIN: View all student support messages
router.get('/', verifyToken, verifyAdmin, async (req, res) => {
    try {
        const [rows] = await db.execute(
            `SELECT
                c.id,
                c.user_id,
                c.hostel_id,
                c.subject,
                c.description,
                c.status,
                c.created_at,
                u.name AS student_name,
                u.email AS student_email
             FROM complaints c
             LEFT JOIN users u ON c.user_id = u.id
             ORDER BY c.created_at DESC`
        );

        res.json(rows);
    } catch (error) {
        console.error('Complaint loading error:', error);
        res.status(500).json({
            message: 'Unable to load student support messages'
        });
    }
});

// ADMIN: Update support message status
router.patch('/:id/status', verifyToken, verifyAdmin, async (req, res) => {
    try {
        const { status } = req.body;
        const allowedStatuses = ['Open', 'In Progress', 'Resolved'];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                message: 'Invalid complaint status'
            });
        }

        const [result] = await db.execute(
            'UPDATE complaints SET status = ? WHERE id = ?',
            [status, req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'Support message not found'
            });
        }

        res.json({
            success: true,
            message: 'Support message status updated'
        });
    } catch (error) {
        console.error('Complaint update error:', error);
        res.status(500).json({
            message: 'Unable to update complaint status'
        });
    }
});

module.exports = router;
