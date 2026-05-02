const User = require('../models/User');
const Loan = require('../models/Loan');
const Contribution = require('../models/Contribution');
const Payment = require('../models/Payment');
const { validatePhone, validateEmail } = require('../utils/helpers');

// @desc    Get all members
// @route   GET /api/members
const getMembers = async (req, res) => {
    try {
        const members = await User.getAll();
        res.json({
            success: true,
            data: members
        });
    } catch (error) {
        console.error('Get members error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Get single member
// @route   GET /api/members/:id
const getMember = async (req, res) => {
    try {
        const member = await User.getById(req.params.id);
        
        if (!member) {
            return res.status(404).json({
                success: false,
                message: 'Member not found'
            });
        }

        const loans = await Loan.getByMember(member.id);
        const contributions = await Contribution.getByMember(member.id);
        const payments = await Payment.getByMember(member.id);
        
        delete member.password;
        
        res.json({
            success: true,
            data: {
                ...member,
                loans,
                contributions,
                payments
            }
        });
    } catch (error) {
        console.error('Get member error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Create member (Admin only)
// @route   POST /api/members
const createMember = async (req, res) => {
    try {
        const { full_name, phone, email, password, location, member_type } = req.body;

        if (!full_name || !phone || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please provide all required fields'
            });
        }

        if (!validatePhone(phone)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid phone number format'
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                success: false,
                message: 'Password must be at least 6 characters'
            });
        }

        const existing = await User.getByPhone(phone);
        if (existing) {
            return res.status(400).json({
                success: false,
                message: 'Phone number already registered'
            });
        }

        if (email) {
            if (!validateEmail(email)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid email format'
                });
            }
            
            const existingEmail = await User.getByEmail(email);
            if (existingEmail) {
                return res.status(400).json({
                    success: false,
                    message: 'Email already registered'
                });
            }
        }

        const member = await User.create({
            full_name,
            phone,
            email,
            password,
            location: location || 'Eldoret',
            member_type: member_type || 'Regular'
        });

        const newMember = await User.getById(member.id);
        delete newMember.password;

        res.status(201).json({
            success: true,
            message: 'Member created successfully',
            data: newMember
        });
    } catch (error) {
        console.error('Create member error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Update member
// @route   PUT /api/members/:id
const updateMember = async (req, res) => {
    try {
        const member = await User.getById(req.params.id);
        
        if (!member) {
            return res.status(404).json({
                success: false,
                message: 'Member not found'
            });
        }

        const updated = await User.update(req.params.id, req.body);
        
        if (!updated) {
            return res.status(400).json({
                success: false,
                message: 'No changes made'
            });
        }

        const updatedMember = await User.getById(req.params.id);
        delete updatedMember.password;

        res.json({
            success: true,
            message: 'Member updated successfully',
            data: updatedMember
        });
    } catch (error) {
        console.error('Update member error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Delete member
// @route   DELETE /api/members/:id
const deleteMember = async (req, res) => {
    try {
        const member = await User.getById(req.params.id);
        
        if (!member) {
            return res.status(404).json({
                success: false,
                message: 'Member not found'
            });
        }

        // Check for active loans
        const activeLoan = await Loan.getActiveLoan(member.id);
        if (activeLoan) {
            return res.status(400).json({
                success: false,
                message: 'Cannot delete member with active loans'
            });
        }

        await User.delete(req.params.id);

        res.json({
            success: true,
            message: 'Member deleted successfully'
        });
    } catch (error) {
        console.error('Delete member error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Get member stats
// @route   GET /api/members/stats
const getMemberStats = async (req, res) => {
    try {
        const stats = await User.getStats();
        res.json({
            success: true,
            data: stats
        });
    } catch (error) {
        console.error('Get stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

module.exports = {
    getMembers,
    getMember,
    createMember,
    updateMember,
    deleteMember,
    getMemberStats
};