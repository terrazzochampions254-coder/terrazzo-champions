const Loan = require('../models/Loan');
const Payment = require('../models/Payment');
const User = require('../models/User');

// @desc    Get all loans
// @route   GET /api/loans
const getLoans = async (req, res) => {
    try {
        const filters = {};
        
        if (req.query.status) filters.status = req.query.status;
        if (req.query.member_id) filters.member_id = req.query.member_id;
        if (req.query.loan_type) filters.loan_type = req.query.loan_type;
        
        const loans = await Loan.getAll(filters);
        
        res.json({
            success: true,
            data: loans
        });
    } catch (error) {
        console.error('Get loans error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Get single loan
// @route   GET /api/loans/:id
const getLoan = async (req, res) => {
    try {
        const loan = await Loan.getById(req.params.id);
        
        if (!loan) {
            return res.status(404).json({
                success: false,
                message: 'Loan not found'
            });
        }
        
        const payments = await Payment.getByLoan(loan.id);
        
        res.json({
            success: true,
            data: {
                ...loan,
                payments
            }
        });
    } catch (error) {
        console.error('Get loan error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Get member's loans (UPDATED - returns active count and balance)
// @route   GET /api/loans/my-loans
const getMyLoans = async (req, res) => {
    try {
        const loans = await Loan.getByMember(req.user.id);
        
        // Calculate active loans and total balance
        const activeLoans = loans.filter(loan => 
            loan.status === 'Active' || loan.status === 'Approved'
        );
        
        const activeCount = activeLoans.length;
        
        // Calculate total balance (amount remaining)
        const totalBalance = activeLoans.reduce((sum, loan) => {
            // If loan has balance field, use it, otherwise use full amount
            const balance = loan.balance || loan.amount;
            return sum + parseFloat(balance);
        }, 0);
        
        console.log('Loans for member:', req.user.id);
        console.log('Total loans:', loans.length);
        console.log('Active loans:', activeCount);
        console.log('Total balance:', totalBalance);
        
        res.json({
            success: true,
            data: {
                loans: loans,
                active_count: activeCount,
                total_balance: totalBalance
            }
        });
    } catch (error) {
        console.error('Get my loans error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Apply for loan
// @route   POST /api/loans
const applyLoan = async (req, res) => {
    try {
        const { loan_type, amount, repayment_period, purpose, additional_info } = req.body;
        
        console.log('========== LOAN APPLICATION ==========');
        console.log('Member ID:', req.user.id);
        console.log('Loan Type:', loan_type);
        console.log('Amount:', amount);
        console.log('Repayment Period:', repayment_period);
        console.log('Purpose:', purpose);
        console.log('======================================');
        
        if (!loan_type || !amount || !repayment_period || !purpose) {
            return res.status(400).json({
                success: false,
                message: 'Please provide all required fields'
            });
        }
        
        // Validate loan type
        if (!Loan.LOAN_RATES[loan_type]) {
            return res.status(400).json({
                success: false,
                message: 'Invalid loan type'
            });
        }
        
        // Validate amount - removed limits, only check minimum
        if (amount < 100) {
            return res.status(400).json({
                success: false,
                message: 'Minimum loan amount is KES 100'
            });
        }
        
        // Validate repayment period
        if (repayment_period < 1 || repayment_period > 24) {
            return res.status(400).json({
                success: false,
                message: 'Repayment period must be between 1 and 24 months'
            });
        }
        
        // Check for existing active loan
        const activeLoan = await Loan.getActiveLoan(req.user.id);
        if (activeLoan) {
            return res.status(400).json({
                success: false,
                message: 'You already have an active loan. Please clear it first.'
            });
        }
        
        // Get member details
        const member = await User.getById(req.user.id);
        
        if (!member) {
            return res.status(404).json({
                success: false,
                message: 'Member not found'
            });
        }
        
        // Create loan
        const loan = await Loan.create({
            member_id: req.user.id,
            full_name: member.full_name,
            phone: member.phone,
            email: member.email,
            location: member.location || 'Eldoret',
            loan_type,
            amount,
            interest_rate: Loan.LOAN_RATES[loan_type],
            repayment_period,
            purpose,
            additional_info
        });
        
        console.log('Loan created successfully:', loan);
        
        res.status(201).json({
            success: true,
            message: 'Loan application submitted successfully',
            data: loan
        });
    } catch (error) {
        console.error('Apply loan error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message
        });
    }
};

// @desc    Approve loan (Admin only)
// @route   PUT /api/loans/:id/approve
const approveLoan = async (req, res) => {
    try {
        const { notes } = req.body;
        const loan = await Loan.getById(req.params.id);
        
        if (!loan) {
            return res.status(404).json({
                success: false,
                message: 'Loan not found'
            });
        }
        
        if (loan.status !== 'Pending') {
            return res.status(400).json({
                success: false,
                message: `Cannot approve loan with status: ${loan.status}`
            });
        }
        
        const updated = await Loan.updateStatus(req.params.id, 'Approved', notes);
        
        if (!updated) {
            return res.status(400).json({
                success: false,
                message: 'Failed to approve loan'
            });
        }
        
        // TODO: Send notification email/SMS
        
        res.json({
            success: true,
            message: 'Loan approved successfully'
        });
    } catch (error) {
        console.error('Approve loan error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Reject loan (Admin only)
// @route   PUT /api/loans/:id/reject
const rejectLoan = async (req, res) => {
    try {
        const { reason } = req.body;
        
        if (!reason) {
            return res.status(400).json({
                success: false,
                message: 'Rejection reason is required'
            });
        }
        
        const loan = await Loan.getById(req.params.id);
        
        if (!loan) {
            return res.status(404).json({
                success: false,
                message: 'Loan not found'
            });
        }
        
        if (loan.status !== 'Pending') {
            return res.status(400).json({
                success: false,
                message: `Cannot reject loan with status: ${loan.status}`
            });
        }
        
        const updated = await Loan.updateStatus(req.params.id, 'Rejected', reason);
        
        if (!updated) {
            return res.status(400).json({
                success: false,
                message: 'Failed to reject loan'
            });
        }
        
        res.json({
            success: true,
            message: 'Loan rejected successfully'
        });
    } catch (error) {
        console.error('Reject loan error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Disburse loan (Admin only)
// @route   PUT /api/loans/:id/disburse
const disburseLoan = async (req, res) => {
    try {
        const loan = await Loan.getById(req.params.id);
        
        if (!loan) {
            return res.status(404).json({
                success: false,
                message: 'Loan not found'
            });
        }
        
        if (loan.status !== 'Approved') {
            return res.status(400).json({
                success: false,
                message: `Cannot disburse loan with status: ${loan.status}`
            });
        }
        
        const updated = await Loan.updateStatus(req.params.id, 'Active');
        
        if (!updated) {
            return res.status(400).json({
                success: false,
                message: 'Failed to disburse loan'
            });
        }
        
        res.json({
            success: true,
            message: 'Loan disbursed successfully'
        });
    } catch (error) {
        console.error('Disburse loan error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Get loan statistics (Admin only)
// @route   GET /api/loans/stats
const getLoanStats = async (req, res) => {
    try {
        const stats = await Loan.getStats();
        res.json({
            success: true,
            data: stats
        });
    } catch (error) {
        console.error('Get loan stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

module.exports = {
    getLoans,
    getLoan,
    getMyLoans,
    applyLoan,
    approveLoan,
    rejectLoan,
    disburseLoan,
    getLoanStats
};