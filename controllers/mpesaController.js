const Payment = require('../models/Payment');
const Contribution = require('../models/Contribution');
const Transaction = require('../models/Transaction');
const User = require('../models/User');
const Loan = require('../models/Loan');
const { generateTransactionId, generateReceiptNumber } = require('../utils/helpers');

// Simulate M-Pesa STK Push
const simulateStkPush = async (req, res) => {
    try {
        const { phone, amount, account, payment_type, reference } = req.body;
        
        if (!phone || !amount || !account || !payment_type) {
            return res.status(400).json({
                success: false,
                message: 'Please provide all required fields'
            });
        }
        
        if (!phone.match(/^(07|01)\d{8}$/)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid phone number format'
            });
        }
        
        if (amount < 10) {
            return res.status(400).json({
                success: false,
                message: 'Minimum amount is KES 10'
            });
        }
        
        // Find member by account (member_id)
        const member = await User.getById(account);
        if (!member) {
            return res.status(404).json({
                success: false,
                message: 'Member not found'
            });
        }
        
        // Generate transaction details
        const transactionId = generateTransactionId();
        const receiptNumber = generateReceiptNumber();
        
        // Save transaction
        await Transaction.create({
            member_id: member.id,
            type: payment_type,
            amount: amount,
            payment_method: 'M-Pesa',
            transaction_code: transactionId,
            receipt_number: receiptNumber,
            notes: reference || `${payment_type} payment`,
            reference: account
        });
        
        // Record based on payment type
        if (payment_type === 'contribution') {
            await Contribution.create({
                member_id: member.id,
                amount: amount,
                contribution_month: new Date().toISOString().slice(0, 7),
                payment_method: 'M-Pesa',
                transaction_code: transactionId,
                notes: reference
            });
        } else if (payment_type === 'loan') {
            // Find active loan
            const activeLoan = await Loan.getActiveLoan(member.id);
            if (activeLoan) {
                await Payment.create({
                    loan_id: activeLoan.id,
                    amount: amount,
                    payment_method: 'M-Pesa',
                    transaction_code: transactionId,
                    notes: reference
                });
            }
        }
        
        res.json({
            success: true,
            message: 'Payment processed successfully',
            data: {
                transaction_id: transactionId,
                receipt_number: receiptNumber,
                amount: amount,
                payment_type: payment_type,
                phone: phone,
                account: account,
                reference: reference,
                date: new Date().toISOString()
            }
        });
    } catch (error) {
        console.error('M-Pesa payment error:', error);
        res.status(500).json({
            success: false,
            message: 'Payment processing failed'
        });
    }
};

// Get transaction history
const getTransactions = async (req, res) => {
    try {
        const filters = {};
        
        if (req.query.member_id) filters.member_id = req.query.member_id;
        if (req.query.type) filters.type = req.query.type;
        if (req.query.start_date) filters.start_date = req.query.start_date;
        if (req.query.end_date) filters.end_date = req.query.end_date;
        
        const transactions = await Transaction.getAll(filters);
        
        res.json({
            success: true,
            data: transactions
        });
    } catch (error) {
        console.error('Get transactions error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// Get my transactions
const getMyTransactions = async (req, res) => {
    try {
        const transactions = await Transaction.getByMember(req.user.id);
        res.json({
            success: true,
            data: transactions
        });
    } catch (error) {
        console.error('Get my transactions error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

module.exports = {
    simulateStkPush,
    getTransactions,
    getMyTransactions
};