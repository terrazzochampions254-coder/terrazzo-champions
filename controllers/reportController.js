const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const User = require('../models/User');
const Loan = require('../models/Loan');
const Contribution = require('../models/Contribution');
const Payment = require('../models/Payment');
const { formatCurrency, formatDate } = require('../utils/helpers');

// Generate members report
const generateMembersReport = async (req, res) => {
    try {
        const members = await User.getAll();
        const format = req.query.format || 'json';
        
        if (format === 'excel') {
            const workbook = new ExcelJS.Workbook();
            const worksheet = workbook.addWorksheet('Members Report');
            
            worksheet.columns = [
                { header: 'Member ID', key: 'member_id', width: 15 },
                { header: 'Full Name', key: 'full_name', width: 25 },
                { header: 'Phone', key: 'phone', width: 15 },
                { header: 'Email', key: 'email', width: 25 },
                { header: 'Location', key: 'location', width: 20 },
                { header: 'Member Type', key: 'member_type', width: 15 },
                { header: 'Status', key: 'status', width: 10 },
                { header: 'Total Contributions', key: 'total_contributions', width: 20 },
                { header: 'Join Date', key: 'join_date', width: 15 }
            ];
            
            members.forEach(member => {
                worksheet.addRow({
                    member_id: member.member_id,
                    full_name: member.full_name,
                    phone: member.phone,
                    email: member.email || '-',
                    location: member.location,
                    member_type: member.member_type,
                    status: member.status,
                    total_contributions: formatCurrency(member.total_contributions || 0),
                    join_date: formatDate(member.join_date)
                });
            });
            
            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            res.setHeader('Content-Disposition', `attachment; filename=members_report_${Date.now()}.xlsx`);
            
            await workbook.xlsx.write(res);
            res.end();
        } else {
            res.json({
                success: true,
                data: members
            });
        }
    } catch (error) {
        console.error('Generate members report error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// Generate loans report
const generateLoansReport = async (req, res) => {
    try {
        const loans = await Loan.getAll();
        const format = req.query.format || 'json';
        
        if (format === 'excel') {
            const workbook = new ExcelJS.Workbook();
            const worksheet = workbook.addWorksheet('Loans Report');
            
            worksheet.columns = [
                { header: 'Loan ID', key: 'loan_id', width: 15 },
                { header: 'Member', key: 'member_name', width: 25 },
                { header: 'Phone', key: 'member_phone', width: 15 },
                { header: 'Loan Type', key: 'loan_type', width: 15 },
                { header: 'Amount', key: 'amount', width: 15 },
                { header: 'Interest Rate', key: 'interest_rate', width: 12 },
                { header: 'Period', key: 'repayment_period', width: 10 },
                { header: 'Monthly Payment', key: 'monthly_payment', width: 15 },
                { header: 'Total Interest', key: 'total_interest', width: 15 },
                { header: 'Total Payment', key: 'total_payment', width: 15 },
                { header: 'Status', key: 'status', width: 12 },
                { header: 'Application Date', key: 'application_date', width: 15 }
            ];
            
            loans.forEach(loan => {
                worksheet.addRow({
                    loan_id: loan.loan_id,
                    member_name: loan.member_name,
                    member_phone: loan.member_phone,
                    loan_type: loan.loan_type,
                    amount: formatCurrency(loan.amount),
                    interest_rate: `${loan.interest_rate}%`,
                    repayment_period: `${loan.repayment_period} months`,
                    monthly_payment: formatCurrency(loan.monthly_payment || 0),
                    total_interest: formatCurrency(loan.total_interest || 0),
                    total_payment: formatCurrency(loan.total_payment || 0),
                    status: loan.status,
                    application_date: formatDate(loan.application_date)
                });
            });
            
            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            res.setHeader('Content-Disposition', `attachment; filename=loans_report_${Date.now()}.xlsx`);
            
            await workbook.xlsx.write(res);
            res.end();
        } else {
            res.json({
                success: true,
                data: loans
            });
        }
    } catch (error) {
        console.error('Generate loans report error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// Generate contributions report
const generateContributionsReport = async (req, res) => {
    try {
        const contributions = await Contribution.getAll();
        const format = req.query.format || 'json';
        
        if (format === 'excel') {
            const workbook = new ExcelJS.Workbook();
            const worksheet = workbook.addWorksheet('Contributions Report');
            
            worksheet.columns = [
                { header: 'Contribution ID', key: 'contribution_id', width: 15 },
                { header: 'Member', key: 'full_name', width: 25 },
                { header: 'Phone', key: 'phone', width: 15 },
                { header: 'Month', key: 'contribution_month', width: 12 },
                { header: 'Amount', key: 'amount', width: 15 },
                { header: 'Payment Method', key: 'payment_method', width: 15 },
                { header: 'Transaction Code', key: 'transaction_code', width: 15 },
                { header: 'Date', key: 'created_at', width: 15 }
            ];
            
            contributions.forEach(contribution => {
                worksheet.addRow({
                    contribution_id: contribution.contribution_id,
                    full_name: contribution.full_name,
                    phone: contribution.phone,
                    contribution_month: formatDate(contribution.contribution_month),
                    amount: formatCurrency(contribution.amount),
                    payment_method: contribution.payment_method,
                    transaction_code: contribution.transaction_code || '-',
                    created_at: formatDate(contribution.created_at)
                });
            });
            
            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            res.setHeader('Content-Disposition', `attachment; filename=contributions_report_${Date.now()}.xlsx`);
            
            await workbook.xlsx.write(res);
            res.end();
        } else {
            res.json({
                success: true,
                data: contributions
            });
        }
    } catch (error) {
        console.error('Generate contributions report error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// Generate payments report
const generatePaymentsReport = async (req, res) => {
    try {
        const payments = await Payment.getAll();
        const format = req.query.format || 'json';
        
        if (format === 'excel') {
            const workbook = new ExcelJS.Workbook();
            const worksheet = workbook.addWorksheet('Payments Report');
            
            worksheet.columns = [
                { header: 'Payment ID', key: 'payment_id', width: 15 },
                { header: 'Loan ID', key: 'loan_id', width: 15 },
                { header: 'Member', key: 'member_name', width: 25 },
                { header: 'Amount', key: 'amount', width: 15 },
                { header: 'Payment Method', key: 'payment_method', width: 15 },
                { header: 'Transaction Code', key: 'transaction_code', width: 15 },
                { header: 'Receipt Number', key: 'receipt_number', width: 15 },
                { header: 'Date', key: 'payment_date', width: 15 }
            ];
            
            payments.forEach(payment => {
                worksheet.addRow({
                    payment_id: payment.payment_id,
                    loan_id: payment.loan_id,
                    member_name: payment.member_name,
                    amount: formatCurrency(payment.amount),
                    payment_method: payment.payment_method,
                    transaction_code: payment.transaction_code || '-',
                    receipt_number: payment.receipt_number || '-',
                    payment_date: formatDate(payment.payment_date)
                });
            });
            
            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            res.setHeader('Content-Disposition', `attachment; filename=payments_report_${Date.now()}.xlsx`);
            
            await workbook.xlsx.write(res);
            res.end();
        } else {
            res.json({
                success: true,
                data: payments
            });
        }
    } catch (error) {
        console.error('Generate payments report error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// Generate financial summary
const getFinancialSummary = async (req, res) => {
    try {
        const memberStats = await User.getStats();
        const loanStats = await Loan.getStats();
        const contributionStats = await Contribution.getStats();
        const paymentStats = await Payment.getStats();
        
        res.json({
            success: true,
            data: {
                members: memberStats,
                loans: loanStats,
                contributions: contributionStats,
                payments: paymentStats,
                summary: {
                    total_members: memberStats.total_members,
                    total_savings: contributionStats.total_contributions,
                    total_loans: loanStats.total_loans,
                    total_payments: paymentStats.total_payments,
                    total_interest_earned: loanStats.total_interest,
                    pending_loans: loanStats.pending_loans,
                    active_loans: loanStats.active_loans,
                    completed_loans: loanStats.completed_loans
                }
            }
        });
    } catch (error) {
        console.error('Get financial summary error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

module.exports = {
    generateMembersReport,
    generateLoansReport,
    generateContributionsReport,
    generatePaymentsReport,
    getFinancialSummary
};