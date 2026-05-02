const Contribution = require('../models/Contribution');
const User = require('../models/User');

// @desc    Get all contributions (Admin only)
// @route   GET /api/contributions
const getContributions = async (req, res) => {
    try {
        const filters = {};
        
        if (req.query.member_id) filters.member_id = req.query.member_id;
        if (req.query.month) filters.month = req.query.month;
        if (req.query.year) filters.year = req.query.year;
        
        const contributions = await Contribution.getAll(filters);
        
        res.json({
            success: true,
            data: contributions
        });
    } catch (error) {
        console.error('Get contributions error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Get my contributions (Any logged-in member)
// @route   GET /api/contributions/my-contributions
const getMyContributions = async (req, res) => {
    try {
        const contributions = await Contribution.getByMember(req.user.id);
        res.json({
            success: true,
            data: contributions
        });
    } catch (error) {
        console.error('Get my contributions error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Add contribution (Any logged-in member)
// @route   POST /api/contributions
const addContribution = async (req, res) => {
    try {
        // Get member_id from the logged-in user (from token)
        const member_id = req.user.id;
        const { amount, contribution_month, payment_method, transaction_code, notes } = req.body;
        
        console.log('========== CONTRIBUTION DEBUG ==========');
        console.log('Member ID from token:', member_id);
        console.log('Received amount:', amount);
        console.log('Received contribution_month:', contribution_month);
        console.log('Received payment_method:', payment_method);
        console.log('=========================================');
        
        // Validate required fields
        if (!amount) {
            return res.status(400).json({
                success: false,
                message: 'Amount is required'
            });
        }
        
        if (!contribution_month) {
            return res.status(400).json({
                success: false,
                message: 'Contribution month is required'
            });
        }
        
        if (!payment_method) {
            return res.status(400).json({
                success: false,
                message: 'Payment method is required'
            });
        }
        
        // Validate amount
        if (amount < 100) {
            return res.status(400).json({
                success: false,
                message: 'Minimum contribution amount is KES 100'
            });
        }
        
        // Verify member exists
        const member = await User.getById(member_id);
        if (!member) {
            return res.status(404).json({
                success: false,
                message: 'Member not found. Please login again.'
            });
        }
        
        // Format the date (add -01 for first day of month if not present)
        let formattedDate = contribution_month;
        if (formattedDate && !formattedDate.includes('-01') && formattedDate.length === 7) {
            formattedDate = contribution_month + '-01';
        }
        
        console.log('Formatted date for database:', formattedDate);
        
        // Create contribution
        const contribution = await Contribution.create({
            member_id: member_id,
            amount: amount,
            contribution_month: formattedDate,
            payment_method: payment_method,
            transaction_code: transaction_code || null,
            notes: notes || null
        });
        
        console.log('Contribution created successfully:', contribution);
        
        res.status(201).json({
            success: true,
            message: 'Contribution recorded successfully',
            data: contribution
        });
        
    } catch (error) {
        console.error('Add contribution error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message
        });
    }
};

// @desc    Get contribution statistics (Admin only)
// @route   GET /api/contributions/stats
const getContributionStats = async (req, res) => {
    try {
        const stats = await Contribution.getStats();
        res.json({
            success: true,
            data: stats
        });
    } catch (error) {
        console.error('Get contribution stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

module.exports = {
    getContributions,
    getMyContributions,
    addContribution,
    getContributionStats
};