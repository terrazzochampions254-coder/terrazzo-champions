const Payment = require('../models/Payment');
const Loan = require('../models/Loan');

// @desc    Get all payments (Admin only)
// @route   GET /api/payments
const getPayments = async (req, res) => {
    try {
        const filters = {};
        
        if (req.query.loan_id) filters.loan_id = req.query.loan_id;
        if (req.query.member_id) filters.member_id = req.query.member_id;
        if (req.query.date) filters.date = req.query.date;
        if (req.query.status) filters.status = req.query.status;
        
        const payments = await Payment.getAll(filters);
        
        res.json({
            success: true,
            data: payments
        });
    } catch (error) {
        console.error('Get payments error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Get my payments
// @route   GET /api/payments/my-payments
const getMyPayments = async (req, res) => {
    try {
        const payments = await Payment.getByMember(req.user.id);
        res.json({
            success: true,
            data: payments
        });
    } catch (error) {
        console.error('Get my payments error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Make payment
// @route   POST /api/payments
const makePayment = async (req, res) => {
    try {
        const { loan_id, amount, payment_method, transaction_code, notes } = req.body;
        
        if (!loan_id || !amount || !payment_method) {
            return res.status(400).json({
                success: false,
                message: 'Please provide all required fields'
            });
        }
        
        if (amount < 100) {
            return res.status(400).json({
                success: false,
                message: 'Minimum payment amount is KES 100'
            });
        }
        
        // Verify loan exists and belongs to user
        const loan = await Loan.getById(loan_id);
        
        if (!loan) {
            return res.status(404).json({
                success: false,
                message: 'Loan not found'
            });
        }
        
        if (loan.member_id !== req.user.id && req.user.member_type !== 'Premium') {
            return res.status(403).json({
                success: false,
                message: 'You can only make payments on your own loans'
            });
        }
        
        if (loan.status !== 'Active') {
            return res.status(400).json({
                success: false,
                message: 'Payments can only be made on active loans'
            });
        }
        
        // Check if amount exceeds remaining balance
        const [payments] = await Payment.getByLoan(loan_id);
        const totalPaid = payments.reduce((sum, p) => sum + parseFloat(p.amount), 0);
        const remaining = loan.total_payment - totalPaid;
        
        if (amount > remaining) {
            return res.status(400).json({
                success: false,
                message: `Amount exceeds remaining balance of KES ${remaining.toLocaleString()}`
            });
        }
        
        const payment = await Payment.create({
            loan_id,
            amount,
            payment_method,
            transaction_code,
            notes
        });
        
        res.status(201).json({
            success: true,
            message: 'Payment recorded successfully',
            data: payment
        });
    } catch (error) {
        console.error('Make payment error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Get payment statistics
// @route   GET /api/payments/stats
const getPaymentStats = async (req, res) => {
    try {
        const stats = await Payment.getStats();
        res.json({
            success: true,
            data: stats
        });
    } catch (error) {
        console.error('Get payment stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

module.exports = {
    getPayments,
    getMyPayments,
    makePayment,
    getPaymentStats
};