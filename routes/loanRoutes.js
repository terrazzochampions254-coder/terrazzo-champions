const express = require('express');
const router = express.Router();
const {
    getLoans,
    getLoan,
    getMyLoans,
    applyLoan,
    approveLoan,
    rejectLoan,
    disburseLoan,
    getLoanStats
} = require('../controllers/loanController');
const { protect, admin } = require('../middleware/auth');

// ========== ADMIN ONLY ROUTES ==========
// Only Premium members can access these
router.get('/stats', protect, admin, getLoanStats);
router.get('/', protect, admin, getLoans);
router.put('/:id/approve', protect, admin, approveLoan);
router.put('/:id/reject', protect, admin, rejectLoan);
router.put('/:id/disburse', protect, admin, disburseLoan);

// ========== MEMBER ROUTES ==========
// Any logged-in member can access these
router.get('/my-loans', protect, getMyLoans);
router.get('/:id', protect, getLoan);
router.post('/', protect, applyLoan);

module.exports = router;