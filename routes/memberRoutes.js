const express = require('express');
const router = express.Router();
const { pool } = require('../config/database'); // ✅ ADD THIS - missing pool import
const {
    getMembers,
    getMember,
    createMember,
    updateMember,
    deleteMember,
    getMemberStats
} = require('../controllers/memberController');
const { protect, admin } = require('../middleware/auth');

// Public routes - no authentication required
router.get('/', getMembers);           // Remove 'protect' - now public
router.get('/:id', getMember);         // Remove 'protect' - now public

// Protected routes - require authentication
router.get('/stats', protect, admin, getMemberStats);  // Admin only
router.post('/', protect, admin, createMember);        // Admin only
router.put('/:id', protect, admin, updateMember);      // Admin only
router.delete('/:id', protect, admin, deleteMember);   // Admin only

// Get current member details (for profile picture)
router.get('/me', protect, async (req, res) => {
    try {
        console.log('📸 Fetching member details for ID:', req.user.id);
        
        const [members] = await pool.query(
            `SELECT id, member_id, full_name, phone, email, location, member_type, status, 
                    total_contributions, join_date, profile_picture 
             FROM members WHERE id = ?`,
            [req.user.id]
        );
        
        if (members.length === 0) {
            return res.status(404).json({ success: false, message: 'Member not found' });
        }
        
        console.log('✅ Member details fetched:', members[0].full_name);
        
        res.json({ success: true, data: members[0] });
    } catch (error) {
        console.error('❌ Get member error:', error);
        res.status(500).json({ success: false, message: 'Server error: ' + error.message });
    }
});

module.exports = router;