const express = require('express');
const router = express.Router();
const {
    getPayments,
    getMyPayments,
    makePayment,
    getPaymentStats
} = require('../controllers/paymentController');
const { protect, admin } = require('../middleware/auth');

router.get('/stats', protect, admin, getPaymentStats);
router.get('/my-payments', protect, getMyPayments);
router.get('/', protect, admin, getPayments);
router.post('/', protect, makePayment);

module.exports = router;