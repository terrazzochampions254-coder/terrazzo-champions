const express = require('express');
const router = express.Router();
const {
    getContributions,
    getMyContributions,
    addContribution,
    getContributionStats
} = require('../controllers/contributionController');
const { protect, admin } = require('../middleware/auth');

// Admin only routes (Premium members only)
router.get('/stats', protect, admin, getContributionStats);
router.get('/', protect, admin, getContributions);

// Routes for any logged-in member
router.get('/my-contributions', protect, getMyContributions);
router.post('/', protect, addContribution);  // ← REMOVED 'admin' from here!

const { sendPendingVerificationAlert } = require('../config/email');

// Add contribution (member)
router.post('/', protect, async (req, res) => {
    try {
        // ... existing code to save contribution ...
        
        if (result.success) {
            // Send email notification to admin about pending verification
            const pendingCount = await getPendingVerificationCount();
            const pendingTransactions = await getPendingTransactions();
            const adminEmail = process.env.ADMIN_EMAIL;
            
            await sendPendingVerificationAlert(adminEmail, pendingCount, pendingTransactions);
            
            res.json({ success: true, message: 'Contribution recorded, pending admin verification' });
        }
    } catch (error) {
        // ... error handling ...
    }
});

module.exports = router;