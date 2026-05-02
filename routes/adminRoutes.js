const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');
const { sendMemberVerificationEmail, sendMemberRejectionEmail } = require('../config/email');

// Get dashboard statistics
router.get('/stats', async (req, res) => {
    try {
        // Total members
        const [members] = await pool.query('SELECT COUNT(*) as total FROM members WHERE status = "Active"');
        
        // Total savings (contributions) - Only count APPROVED contributions
        const [savings] = await pool.query('SELECT SUM(amount) as total FROM contributions WHERE status = "Approved"');
        
        // Total loans disbursed
        const [loans] = await pool.query('SELECT SUM(amount) as total FROM loans WHERE status IN ("Approved", "Active", "Completed")');
        
        // Total interest earned
        const [interest] = await pool.query('SELECT SUM(total_interest) as total FROM loans WHERE status IN ("Active", "Completed")');
        
        // Pending loans
        const [pending] = await pool.query('SELECT COUNT(*) as count FROM loans WHERE status = "Pending"');
        
        // Active loans
        const [active] = await pool.query('SELECT COUNT(*) as count FROM loans WHERE status = "Active"');
        
        // Overdue loans (simplified - loans past due date)
        const [overdue] = await pool.query(`SELECT COUNT(*) as count FROM loans WHERE status = "Active" AND disbursement_date < DATE_SUB(NOW(), INTERVAL repayment_period MONTH)`);
        
        // Completed loans
        const [completed] = await pool.query('SELECT COUNT(*) as count FROM loans WHERE status = "Completed"');
        
        // Pending contributions count
        const [pendingContributions] = await pool.query('SELECT COUNT(*) as count FROM contributions WHERE status = "Pending"');
        
        // Pending payments count
        const [pendingPayments] = await pool.query('SELECT COUNT(*) as count FROM loan_payments WHERE status = "Pending"');
        
        // Loan distribution by type
        const [loanTypes] = await pool.query('SELECT loan_type, COUNT(*) as count, SUM(amount) as total FROM loans GROUP BY loan_type');
        
        // Monthly contributions for chart (last 6 months) - Only APPROVED
        const [monthlyContributions] = await pool.query(`
            SELECT DATE_FORMAT(contribution_month, '%b %Y') as month, 
                   SUM(amount) as total 
            FROM contributions 
            WHERE contribution_month >= DATE_SUB(NOW(), INTERVAL 6 MONTH)
            AND status = 'Approved'
            GROUP BY DATE_FORMAT(contribution_month, '%Y-%m')
            ORDER BY contribution_month ASC
        `);
        
        res.json({
            success: true,
            data: {
                total_members: members[0].total,
                total_savings: savings[0].total || 0,
                total_loans: loans[0].total || 0,
                total_interest: interest[0].total || 0,
                pending_loans: pending[0].count,
                active_loans: active[0].count,
                overdue_loans: overdue[0].count,
                completed_loans: completed[0].count,
                pending_contributions: pendingContributions[0].count || 0,
                pending_payments: pendingPayments[0].count || 0,
                loan_distribution: loanTypes,
                monthly_contributions: monthlyContributions
            }
        });
    } catch (error) {
        console.error('Stats error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// ========== LOAN ROUTES ==========

// Get all loans (for admin)
router.get('/loans', async (req, res) => {
    try {
        const { status, type } = req.query;
        let query = `
            SELECT l.*, m.full_name as member_name, m.phone as member_phone 
            FROM loans l 
            JOIN members m ON l.member_id = m.id 
            WHERE 1=1
        `;
        const values = [];
        
        if (status) {
            query += ' AND l.status = ?';
            values.push(status);
        }
        if (type && type !== 'all') {
            query += ' AND l.loan_type = ?';
            values.push(type);
        }
        
        query += ' ORDER BY l.application_date DESC';
        
        const [loans] = await pool.query(query, values);
        res.json({ success: true, data: loans });
    } catch (error) {
        console.error('Get loans error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// Approve loan
router.put('/loans/:id/approve', async (req, res) => {
    try {
        const { id } = req.params;
        const { notes } = req.body;
        
        const [result] = await pool.query(
            'UPDATE loans SET status = "Approved", approval_date = NOW(), notes = ? WHERE id = ? AND status = "Pending"',
            [notes || 'Approved by admin', id]
        );
        
        if (result.affectedRows > 0) {
            res.json({ success: true, message: 'Loan approved successfully' });
        } else {
            res.status(404).json({ success: false, message: 'Loan not found or already processed' });
        }
    } catch (error) {
        console.error('Approve loan error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// Reject loan
router.put('/loans/:id/reject', async (req, res) => {
    try {
        const { id } = req.params;
        const { reason } = req.body;
        
        const [result] = await pool.query(
            'UPDATE loans SET status = "Rejected", notes = ? WHERE id = ? AND status = "Pending"',
            [reason || 'Rejected by admin', id]
        );
        
        if (result.affectedRows > 0) {
            res.json({ success: true, message: 'Loan rejected successfully' });
        } else {
            res.status(404).json({ success: false, message: 'Loan not found or already processed' });
        }
    } catch (error) {
        console.error('Reject loan error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// ========== CONTRIBUTION APPROVAL ROUTES ==========

// Get pending contributions (for admin approval)
router.get('/contributions/pending', async (req, res) => {
    try {
        const [contributions] = await pool.query(
            `SELECT c.*, m.full_name, m.phone, m.member_id, m.email 
             FROM contributions c 
             JOIN members m ON c.member_id = m.id 
             WHERE c.status = 'Pending' OR c.status IS NULL
             ORDER BY c.created_at DESC`
        );
        res.json({ success: true, data: contributions });
    } catch (error) {
        console.error('Get pending contributions error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// Get all contributions (for admin)
router.get('/contributions', async (req, res) => {
    try {
        const { month, status } = req.query;
        let query = `
            SELECT c.*, m.full_name, m.phone 
            FROM contributions c 
            JOIN members m ON c.member_id = m.id 
            WHERE 1=1
        `;
        const values = [];
        
        if (month) {
            query += ' AND DATE_FORMAT(c.contribution_month, "%Y-%m") = ?';
            values.push(month);
        }
        if (status && status !== 'all') {
            query += ' AND c.status = ?';
            values.push(status);
        }
        
        query += ' ORDER BY c.created_at DESC';
        
        const [contributions] = await pool.query(query, values);
        res.json({ success: true, data: contributions });
    } catch (error) {
        console.error('Get contributions error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// Approve contribution - ADDS money to member's total AND sends email notification
router.put('/contributions/:id/approve', async (req, res) => {
    try {
        const { id } = req.params;
        const { notes } = req.body;
        
        // Get contribution details with member email
        const [contribution] = await pool.query(
            `SELECT c.*, m.full_name, m.email, m.member_id 
             FROM contributions c 
             JOIN members m ON c.member_id = m.id 
             WHERE c.id = ?`,
            [id]
        );
        
        if (contribution.length === 0) {
            return res.status(404).json({ success: false, message: 'Contribution not found' });
        }
        
        const [result] = await pool.query(
            `UPDATE contributions 
             SET status = 'Approved', 
                 approved_by = 1, 
                 approved_at = NOW(),
                 notes = ?,
                 rejection_reason = NULL
             WHERE id = ? AND (status = 'Pending' OR status IS NULL)`,
            [notes || 'Approved by admin', id]
        );
        
        if (result.affectedRows > 0) {
            // Update member's total contributions - ADD this amount
            await pool.query(
                `UPDATE members SET total_contributions = (
                    SELECT COALESCE(SUM(amount), 0) FROM contributions 
                    WHERE member_id = ? AND status = 'Approved'
                ) WHERE id = ?`,
                [contribution[0].member_id, contribution[0].member_id]
            );
            
            // Send email notification to member
            try {
                await sendMemberVerificationEmail(
                    contribution[0].email,
                    contribution[0].full_name,
                    contribution[0].amount,
                    contribution[0].transaction_code || 'N/A'
                );
                console.log(`✅ Verification email sent to ${contribution[0].email}`);
            } catch (emailError) {
                console.error('Email error:', emailError);
                // Don't fail the request if email fails
            }
            
            res.json({ success: true, message: 'Contribution approved successfully! Member total updated.' });
        } else {
            res.status(404).json({ success: false, message: 'Contribution not found or already processed' });
        }
    } catch (error) {
        console.error('Approve contribution error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// Reject contribution - REMOVES money from member's total AND sends email notification
router.put('/contributions/:id/reject', async (req, res) => {
    try {
        const { id } = req.params;
        const { reason } = req.body;
        
        // Get contribution details with member email
        const [contribution] = await pool.query(
            `SELECT c.*, m.full_name, m.email 
             FROM contributions c 
             JOIN members m ON c.member_id = m.id 
             WHERE c.id = ?`,
            [id]
        );
        
        if (contribution.length === 0) {
            return res.status(404).json({ success: false, message: 'Contribution not found' });
        }
        
        const [result] = await pool.query(
            `UPDATE contributions 
             SET status = 'Rejected', 
                 rejection_reason = ?,
                 approved_at = NULL,
                 approved_by = NULL
             WHERE id = ? AND (status = 'Pending' OR status IS NULL)`,
            [reason || 'Rejected by admin', id]
        );
        
        if (result.affectedRows > 0) {
            // Update member's total contributions - RECALCULATE (this will exclude rejected)
            await pool.query(
                `UPDATE members SET total_contributions = (
                    SELECT COALESCE(SUM(amount), 0) FROM contributions 
                    WHERE member_id = ? AND status = 'Approved'
                ) WHERE id = ?`,
                [contribution[0].member_id, contribution[0].member_id]
            );
            
            // Send rejection email notification to member
            try {
                await sendMemberRejectionEmail(
                    contribution[0].email,
                    contribution[0].full_name,
                    contribution[0].amount,
                    reason || 'M-Pesa transaction code could not be verified against our records'
                );
                console.log(`✅ Rejection email sent to ${contribution[0].email}`);
            } catch (emailError) {
                console.error('Email error:', emailError);
                // Don't fail the request if email fails
            }
            
            res.json({ success: true, message: 'Contribution rejected. Member total updated.' });
        } else {
            res.status(404).json({ success: false, message: 'Contribution not found or already processed' });
        }
    } catch (error) {
        console.error('Reject contribution error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// Add contribution (Admin) - sets status to Approved immediately
router.post('/contributions', async (req, res) => {
    try {
        const { member_id, amount, contribution_month, payment_method, transaction_code } = req.body;
        
        // Generate contribution ID
        const [lastContribution] = await pool.query('SELECT contribution_id FROM contributions ORDER BY id DESC LIMIT 1');
        let contributionId = 'CONT001';
        if (lastContribution.length > 0) {
            const lastNum = parseInt(lastContribution[0].contribution_id.substring(4));
            contributionId = 'CONT' + String(lastNum + 1).padStart(3, '0');
        }
        
        const [result] = await pool.query(
            `INSERT INTO contributions 
             (contribution_id, member_id, amount, contribution_month, payment_method, transaction_code, status, approved_by, approved_at) 
             VALUES (?, ?, ?, ?, ?, ?, 'Approved', ?, NOW())`,
            [contributionId, member_id, amount, contribution_month + '-01', payment_method, transaction_code || null, 1]
        );
        
        // Update member's total contributions
        await pool.query(
            `UPDATE members SET total_contributions = (
                SELECT COALESCE(SUM(amount), 0) FROM contributions WHERE member_id = ? AND status = 'Approved'
            ) WHERE id = ?`,
            [member_id, member_id]
        );
        
        res.json({ success: true, message: 'Contribution recorded successfully', data: { id: result.insertId, contribution_id: contributionId } });
    } catch (error) {
        console.error('Add contribution error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// ========== PAYMENT APPROVAL ROUTES ==========

// Get pending payments (for admin approval)
router.get('/payments/pending', async (req, res) => {
    try {
        const [payments] = await pool.query(
            `SELECT p.*, l.loan_id, m.full_name as member_name, m.phone, m.member_id
             FROM loan_payments p 
             JOIN loans l ON p.loan_id = l.id 
             JOIN members m ON l.member_id = m.id 
             WHERE p.status = 'Pending' OR p.status IS NULL
             ORDER BY p.payment_date DESC`
        );
        res.json({ success: true, data: payments });
    } catch (error) {
        console.error('Get pending payments error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// Get all payments (for admin)
router.get('/payments', async (req, res) => {
    try {
        const { date, status } = req.query;
        let query = `
            SELECT p.*, l.loan_id, m.full_name as member_name 
            FROM loan_payments p 
            JOIN loans l ON p.loan_id = l.id 
            JOIN members m ON l.member_id = m.id 
            WHERE 1=1
        `;
        const values = [];
        
        if (date) {
            query += ' AND DATE(p.payment_date) = ?';
            values.push(date);
        }
        if (status && status !== 'all') {
            query += ' AND p.status = ?';
            values.push(status);
        }
        
        query += ' ORDER BY p.payment_date DESC';
        
        const [payments] = await pool.query(query, values);
        res.json({ success: true, data: payments });
    } catch (error) {
        console.error('Get payments error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// Approve payment
router.put('/payments/:id/approve', async (req, res) => {
    try {
        const { id } = req.params;
        const { notes } = req.body;
        
        // Get payment details first
        const [payment] = await pool.query(
            'SELECT loan_id, amount FROM loan_payments WHERE id = ?',
            [id]
        );
        
        if (payment.length === 0) {
            return res.status(404).json({ success: false, message: 'Payment not found' });
        }
        
        const [result] = await pool.query(
            `UPDATE loan_payments 
             SET status = 'Approved', 
                 approved_by = 1, 
                 approved_at = NOW(),
                 notes = ?
             WHERE id = ? AND (status = 'Pending' OR status IS NULL)`,
            [notes || 'Approved by admin', id]
        );
        
        if (result.affectedRows > 0) {
            // Update loan balance
            await pool.query(
                `UPDATE loans SET 
                    balance = COALESCE(balance, amount) - ?,
                    status = CASE 
                        WHEN COALESCE(balance, amount) - ? <= 0 THEN 'Completed'
                        ELSE status 
                    END
                 WHERE id = ?`,
                [payment[0].amount, payment[0].amount, payment[0].loan_id]
            );
            
            res.json({ success: true, message: 'Payment approved successfully' });
        } else {
            res.status(404).json({ success: false, message: 'Payment not found or already processed' });
        }
    } catch (error) {
        console.error('Approve payment error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// Reject payment
router.put('/payments/:id/reject', async (req, res) => {
    try {
        const { id } = req.params;
        const { reason } = req.body;
        
        const [result] = await pool.query(
            `UPDATE loan_payments 
             SET status = 'Rejected', 
                 rejection_reason = ?
             WHERE id = ? AND (status = 'Pending' OR status IS NULL)`,
            [reason || 'Rejected by admin', id]
        );
        
        if (result.affectedRows > 0) {
            res.json({ success: true, message: 'Payment rejected' });
        } else {
            res.status(404).json({ success: false, message: 'Payment not found or already processed' });
        }
    } catch (error) {
        console.error('Reject payment error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// ========== MEMBER ROUTES ==========

// Get all members
router.get('/members', async (req, res) => {
    try {
        const [members] = await pool.query(
            'SELECT id, member_id, full_name, phone, email, location, member_type, status, total_contributions, join_date FROM members ORDER BY join_date DESC'
        );
        res.json({ success: true, data: members });
    } catch (error) {
        console.error('Get members error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// Add new member
router.post('/members', async (req, res) => {
    try {
        const { full_name, phone, email, location, member_type, password } = req.body;
        
        // Generate member ID
        const [lastMember] = await pool.query('SELECT member_id FROM members ORDER BY id DESC LIMIT 1');
        let memberId = 'TC001';
        if (lastMember.length > 0) {
            const lastNum = parseInt(lastMember[0].member_id.substring(2));
            memberId = 'TC' + String(lastNum + 1).padStart(3, '0');
        }
        
        const [result] = await pool.query(
            'INSERT INTO members (member_id, full_name, phone, email, location, member_type, password) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [memberId, full_name, phone, email || null, location || 'Eldoret', member_type || 'Regular', password]
        );
        
        res.json({ success: true, message: 'Member added successfully', data: { id: result.insertId, member_id: memberId } });
    } catch (error) {
        console.error('Add member error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// Update member
router.put('/members/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const updates = [];
        const values = [];
        
        if (req.body.full_name) {
            updates.push('full_name = ?');
            values.push(req.body.full_name);
        }
        if (req.body.phone) {
            updates.push('phone = ?');
            values.push(req.body.phone);
        }
        if (req.body.email !== undefined) {
            updates.push('email = ?');
            values.push(req.body.email);
        }
        if (req.body.location) {
            updates.push('location = ?');
            values.push(req.body.location);
        }
        if (req.body.member_type) {
            updates.push('member_type = ?');
            values.push(req.body.member_type);
        }
        if (req.body.status) {
            updates.push('status = ?');
            values.push(req.body.status);
        }
        
        if (updates.length === 0) {
            return res.status(400).json({ success: false, message: 'No fields to update' });
        }
        
        values.push(id);
        const [result] = await pool.query(`UPDATE members SET ${updates.join(', ')} WHERE id = ?`, values);
        
        if (result.affectedRows > 0) {
            res.json({ success: true, message: 'Member updated successfully' });
        } else {
            res.status(404).json({ success: false, message: 'Member not found' });
        }
    } catch (error) {
        console.error('Update member error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// Delete member
router.delete('/members/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const [result] = await pool.query('DELETE FROM members WHERE id = ?', [id]);
        
        if (result.affectedRows > 0) {
            res.json({ success: true, message: 'Member deleted successfully' });
        } else {
            res.status(404).json({ success: false, message: 'Member not found' });
        }
    } catch (error) {
        console.error('Delete member error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// ========== ID VERIFICATION ROUTES ==========

// Get pending ID verifications
router.get('/pending-verifications', async (req, res) => {
    try {
        const [pending] = await pool.query(
            `SELECT id, member_id, full_name, phone, email, 
                    id_document, id_document_type, id_verified, id_submitted_at
             FROM members 
             WHERE id_verified = 'Pending' AND id_document IS NOT NULL
             ORDER BY id_submitted_at ASC`
        );
        
        res.json({ success: true, data: pending });
    } catch (error) {
        console.error('Get pending verifications error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// Verify ID (Approve or Reject)
router.put('/verify-id/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { status, notes } = req.body;
        
        if (!['Verified', 'Rejected'].includes(status)) {
            return res.status(400).json({ success: false, message: 'Invalid status' });
        }
        
        await pool.query(
            `UPDATE members SET 
                id_verified = ?,
                id_verified_at = NOW(),
                id_verification_notes = ?
             WHERE id = ?`,
            [status, notes || null, id]
        );
        
        res.json({ success: true, message: `ID ${status.toLowerCase()} successfully` });
    } catch (error) {
        console.error('Verify ID error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

module.exports = router;