const express = require('express');
const router = express.Router();
const {
    simulateStkPush,
    getTransactions,
    getMyTransactions
} = require('../controllers/mpesaController');
const { protect, admin } = require('../middleware/auth');

router.post('/pay', protect, simulateStkPush);
router.get('/transactions', protect, admin, getTransactions);
router.get('/my-transactions', protect, getMyTransactions);

module.exports = router;