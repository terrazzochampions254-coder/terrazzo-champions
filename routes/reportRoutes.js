const express = require('express');
const router = express.Router();
const {
    generateMembersReport,
    generateLoansReport,
    generateContributionsReport,
    generatePaymentsReport,
    getFinancialSummary
} = require('../controllers/reportController');
const { protect, admin } = require('../middleware/auth');

router.get('/members', protect, admin, generateMembersReport);
router.get('/loans', protect, admin, generateLoansReport);
router.get('/contributions', protect, admin, generateContributionsReport);
router.get('/payments', protect, admin, generatePaymentsReport);
router.get('/financial-summary', protect, admin, getFinancialSummary);

module.exports = router;