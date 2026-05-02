const { pool } = require('../config/database');
const { generateId, calculateLoanPayment } = require('../utils/helpers');

class Loan {
    static LOAN_RATES = {
        Emergency: 5,
        Business: 8,
        Development: 10
    };

    // Get all loans
    static async getAll(filters = {}) {
        let query = `
            SELECT l.*, m.full_name as member_name, m.phone as member_phone, m.email as member_email
            FROM loans l
            JOIN members m ON l.member_id = m.id
            WHERE 1=1
        `;
        const values = [];

        if (filters.status) {
            query += ' AND l.status = ?';
            values.push(filters.status);
        }
        if (filters.member_id) {
            query += ' AND l.member_id = ?';
            values.push(filters.member_id);
        }
        if (filters.loan_type) {
            query += ' AND l.loan_type = ?';
            values.push(filters.loan_type);
        }

        query += ' ORDER BY l.application_date DESC';

        const [rows] = await pool.query(query, values);
        return rows;
    }

    // Get loan by ID
    static async getById(id) {
        const [rows] = await pool.query(
            `SELECT l.*, m.full_name as member_name, m.phone as member_phone, m.email as member_email
             FROM loans l
             JOIN members m ON l.member_id = m.id
             WHERE l.id = ? OR l.loan_id = ?`,
            [id, id]
        );
        return rows[0];
    }

    // Get loans by member
    static async getByMember(memberId) {
        const [rows] = await pool.query(
            'SELECT * FROM loans WHERE member_id = ? ORDER BY application_date DESC',
            [memberId]
        );
        return rows;
    }

    // Get active loan for member
    static async getActiveLoan(memberId) {
        const [rows] = await pool.query(
            'SELECT * FROM loans WHERE member_id = ? AND status = "Active" ORDER BY application_date DESC LIMIT 1',
            [memberId]
        );
        return rows[0];
    }

    // Create loan application
    static async create(data) {
        const [lastLoan] = await pool.query(
            'SELECT loan_id FROM loans ORDER BY id DESC LIMIT 1'
        );
        const lastId = lastLoan[0]?.loan_id;
        const loanId = generateId('LN', lastId);

        const calculations = calculateLoanPayment(
            data.amount,
            data.interest_rate,
            data.repayment_period
        );

        const [result] = await pool.query(
            `INSERT INTO loans (
                loan_id, member_id, full_name, phone, email, location,
                loan_type, amount, interest_rate, repayment_period, purpose,
                additional_info, monthly_payment, total_interest, total_payment, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`,
            [
                loanId, data.member_id, data.full_name, data.phone,
                data.email, data.location, data.loan_type, data.amount,
                data.interest_rate, data.repayment_period, data.purpose,
                data.additional_info || null,
                calculations.monthlyPayment,
                calculations.totalInterest,
                calculations.totalPayment
            ]
        );

        return {
            id: result.insertId,
            loan_id: loanId,
            ...calculations
        };
    }

    // Update loan status
    static async updateStatus(id, status, notes = null) {
        let query = 'UPDATE loans SET status = ?';
        const values = [status];

        if (status === 'Approved') {
            query += ', approval_date = NOW()';
        } else if (status === 'Active') {
            query += ', disbursement_date = NOW()';
        } else if (status === 'Completed') {
            query += ', completion_date = NOW()';
        }

        if (notes) {
            query += ', notes = ?';
            values.push(notes);
        }

        query += ' WHERE id = ?';
        values.push(id);

        const [result] = await pool.query(query, values);
        return result.affectedRows > 0;
    }

    // Get loan statistics
    static async getStats() {
        const [totalLoans] = await pool.query(
            'SELECT SUM(amount) as total FROM loans WHERE status IN ("Approved", "Active", "Completed")'
        );
        
        const [pendingLoans] = await pool.query(
            'SELECT COUNT(*) as count FROM loans WHERE status = "Pending"'
        );
        
        const [activeLoans] = await pool.query(
            'SELECT COUNT(*) as count FROM loans WHERE status = "Active"'
        );
        
        const [completedLoans] = await pool.query(
            'SELECT COUNT(*) as count FROM loans WHERE status = "Completed"'
        );
        
        const [totalInterest] = await pool.query(
            'SELECT SUM(total_interest) as total FROM loans WHERE status IN ("Active", "Completed")'
        );

        // Loans by type
        const [byType] = await pool.query(
            'SELECT loan_type, COUNT(*) as count, SUM(amount) as total FROM loans GROUP BY loan_type'
        );

        return {
            total_loans: totalLoans[0].total || 0,
            pending_loans: pendingLoans[0].count,
            active_loans: activeLoans[0].count,
            completed_loans: completedLoans[0].count,
            total_interest: totalInterest[0].total || 0,
            by_type: byType
        };
    }
}

module.exports = Loan;