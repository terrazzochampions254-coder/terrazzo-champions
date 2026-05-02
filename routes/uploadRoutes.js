const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { pool } = require('../config/database');
const { protect } = require('../middleware/auth');

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, '../public/uploads/profiles');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Configure multer for file upload
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        cb(null, `profile-${req.user.id}-${uniqueSuffix}${ext}`);
    }
});

const fileFilter = (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
        cb(null, true);
    } else {
        cb(new Error('Only image files are allowed (jpeg, jpg, png, gif, webp)'));
    }
};

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: fileFilter
});

// Upload profile picture
router.post('/profile-picture', protect, upload.single('profile_picture'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'No file uploaded' });
        }
        
        const profilePictureUrl = `/uploads/profiles/${req.file.filename}`;
        
        // Delete old profile picture if exists
        const [oldPicture] = await pool.query(
            'SELECT profile_picture FROM members WHERE id = ?',
            [req.user.id]
        );
        
        if (oldPicture[0]?.profile_picture) {
            const oldPath = path.join(__dirname, '../public', oldPicture[0].profile_picture);
            if (fs.existsSync(oldPath)) {
                fs.unlinkSync(oldPath);
            }
        }
        
        // Update database
        await pool.query(
            'UPDATE members SET profile_picture = ?, profile_picture_updated_at = NOW() WHERE id = ?',
            [profilePictureUrl, req.user.id]
        );
        
        res.json({
            success: true,
            message: 'Profile picture updated successfully',
            data: { profile_picture: profilePictureUrl }
        });
        
    } catch (error) {
        console.error('Upload error:', error);
        res.status(500).json({ success: false, message: 'Upload failed: ' + error.message });
    }
});

// Remove profile picture
router.delete('/profile-picture', protect, async (req, res) => {
    try {
        const [member] = await pool.query(
            'SELECT profile_picture FROM members WHERE id = ?',
            [req.user.id]
        );
        
        if (member[0]?.profile_picture) {
            const oldPath = path.join(__dirname, '../public', member[0].profile_picture);
            if (fs.existsSync(oldPath)) {
                fs.unlinkSync(oldPath);
            }
        }
        
        await pool.query(
            'UPDATE members SET profile_picture = NULL WHERE id = ?',
            [req.user.id]
        );
        
        res.json({ success: true, message: 'Profile picture removed' });
        
    } catch (error) {
        console.error('Remove error:', error);
        res.status(500).json({ success: false, message: 'Failed to remove picture' });
    }
});



// Upload ID document
router.post('/id-document', protect, upload.single('id_document'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'No file uploaded' });
        }
        
        // Validate file type
        const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf'];
        if (!allowedTypes.includes(req.file.mimetype)) {
            // Delete uploaded file
            fs.unlinkSync(req.file.path);
            return res.status(400).json({ success: false, message: 'Only images and PDF files are allowed' });
        }
        
        // Validate file size (max 5MB already handled by multer)
        
        const idDocumentUrl = `/uploads/profiles/${req.file.filename}`;
        const { id_type } = req.body;
        
        // Update database
        await pool.query(
            `UPDATE members SET 
                id_document = ?, 
                id_document_type = ?,
                id_verified = 'Pending',
                id_submitted_at = NOW()
             WHERE id = ?`,
            [idDocumentUrl, id_type, req.user.id]
        );
        
        res.json({
            success: true,
            message: 'ID document uploaded successfully! Awaiting admin verification.',
            data: { id_document: idDocumentUrl }
        });
        
    } catch (error) {
        console.error('ID upload error:', error);
        res.status(500).json({ success: false, message: 'Upload failed: ' + error.message });
    }
});

// Get pending ID verifications (Admin only)
router.get('/pending-verifications', protect, async (req, res) => {
    try {
        // Check if user is admin (Premium)
        const [adminCheck] = await pool.query('SELECT member_type FROM members WHERE id = ?', [req.user.id]);
        if (adminCheck[0]?.member_type !== 'Premium') {
            return res.status(403).json({ success: false, message: 'Admin access required' });
        }
        
        const [pending] = await pool.query(
            `SELECT id, member_id, full_name, phone, email, 
                    id_document, id_document_type, id_verified, id_submitted_at
             FROM members 
             WHERE id_verified = 'Pending' AND id_document IS NOT NULL
             ORDER BY id_submitted_at ASC`
        );
        
        res.json({ success: true, data: pending });
    } catch (error) {
        console.error('Get pending verifications error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// Verify ID (Admin only)
router.put('/verify-id/:id', protect, async (req, res) => {
    try {
        // Check if user is admin
        const [adminCheck] = await pool.query('SELECT member_type FROM members WHERE id = ?', [req.user.id]);
        if (adminCheck[0]?.member_type !== 'Premium') {
            return res.status(403).json({ success: false, message: 'Admin access required' });
        }
        
        const { id } = req.params;
        const { status, notes } = req.body;
        
        if (!['Verified', 'Rejected'].includes(status)) {
            return res.status(400).json({ success: false, message: 'Invalid status' });
        }
        
        await pool.query(
            `UPDATE members SET 
                id_verified = ?,
                id_verified_at = NOW(),
                id_verification_notes = ?
             WHERE id = ?`,
            [status, notes || null, id]
        );
        
        res.json({ success: true, message: `ID ${status.toLowerCase()} successfully` });
    } catch (error) {
        console.error('Verify ID error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// Get my verification status (Member)
router.get('/my-verification', protect, async (req, res) => {
    try {
        const [member] = await pool.query(
            `SELECT id_document, id_document_type, id_verified, id_verified_at, id_verification_notes, id_submitted_at
             FROM members WHERE id = ?`,
            [req.user.id]
        );
        
        res.json({ success: true, data: member[0] });
    } catch (error) {
        console.error('Get verification error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

module.exports = router;