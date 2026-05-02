const { pool } = require('../config/database');
const { generateId, generateTransactionId, generateReceiptNumber } = require('../utils/helpers');

class Payment {
    // Get all payments
    static async getAll(filters = {}) {
        let query = `
            SELECT p.*, l.loan_id, l.full_name as member_name, l.member_id
            FROM loan_payments p
            JOIN loans l ON p.loan_id = l.id
            WHERE 1=1
        `;
        const values = [];

        if (filters.loan_id) {
            query += ' AND p.loan_id = ?';
            values.push(filters.loan_id);
        }
        if (filters.member_id) {
            query += ' AND l.member_id = ?';
            values.push(filters.member_id);
        }
        if (filters.date) {
            query += ' AND DATE(p.payment_date) = ?';
            values.push(filters.date);
        }
        if (filters.status) {
            query += ' AND p.status = ?';
            values.push(filters.status);
        }

        query += ' ORDER BY p.payment_date DESC';

        const [rows] = await pool.query(query, values);
        return rows;
    }

    // Get payments by member
    static async getByMember(memberId) {
        const [rows] = await pool.query(
            `SELECT p.*, l.loan_id 
             FROM loan_payments p
             JOIN loans l ON p.loan_id = l.id
             WHERE l.member_id = ?
             ORDER BY p.payment_date DESC`,
            [memberId]
        );
        return rows;
    }

    // Get payments by loan
    static async getByLoan(loanId) {
        const [rows] = await pool.query(
            'SELECT * FROM loan_payments WHERE loan_id = ? ORDER BY payment_date DESC',
            [loanId]
        );
        return rows;
    }

    // Create payment
    static async create(data) {
        const [lastPayment] = await pool.query(
            'SELECT payment_id FROM loan_payments ORDER BY id DESC LIMIT 1'
        );
        const lastId = lastPayment[0]?.payment_id;
        const paymentId = generateId('PAY', lastId);
        const transactionCode = data.transaction_code || generateTransactionId();
        const receiptNumber = generateReceiptNumber();

        const connection = await pool.getConnection();
        await connection.beginTransaction();

        try {
            // Insert payment
            const [result] = await connection.query(
                `INSERT INTO loan_payments (
                    payment_id, loan_id, amount, payment_method, 
                    transaction_code, receipt_number, notes, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Completed')`,
                [
                    paymentId, data.loan_id, data.amount,
                    data.payment_method, transactionCode, receiptNumber,
                    data.notes || null
                ]
            );

            // Check if loan is fully paid
            const [loan] = await connection.query(
                'SELECT total_payment, status FROM loans WHERE id = ?',
                [data.loan_id]
            );

            const [payments] = await connection.query(
                'SELECT SUM(amount) as total FROM loan_payments WHERE loan_id = ?',
                [data.loan_id]
            );

            if (payments[0].total >= loan[0].total_payment) {
                await connection.query(
                    'UPDATE loans SET status = "Completed", completion_date = NOW() WHERE id = ?',
                    [data.loan_id]
                );
            }

            await connection.commit();

            return {
                id: result.insertId,
                payment_id: paymentId,
                receipt_number: receiptNumber,
                transaction_code: transactionCode
            };
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    // Get payment statistics
    static async getStats() {
        const [totalPayments] = await pool.query(
            'SELECT SUM(amount) as total FROM loan_payments'
        );
        
        const [todayPayments] = await pool.query(
            'SELECT SUM(amount) as total FROM loan_payments WHERE DATE(payment_date) = CURDATE()'
        );
        
        const [thisWeekPayments] = await pool.query(
            'SELECT SUM(amount) as total FROM loan_payments WHERE YEARWEEK(payment_date) = YEARWEEK(NOW())'
        );
        
        const [thisMonthPayments] = await pool.query(
            `SELECT SUM(amount) as total FROM loan_payments 
             WHERE MONTH(payment_date) = MONTH(NOW()) 
             AND YEAR(payment_date) = YEAR(NOW())`
        );
        
        const [byMethod] = await pool.query(
            'SELECT payment_method, COUNT(*) as count, SUM(amount) as total FROM loan_payments GROUP BY payment_method'
        );

        // Daily payments for chart (last 30 days)
        const [dailyPayments] = await pool.query(
            `SELECT DATE(payment_date) as date, SUM(amount) as total 
             FROM loan_payments 
             WHERE payment_date >= DATE_SUB(NOW(), INTERVAL 30 DAY)
             GROUP BY DATE(payment_date)
             ORDER BY date DESC`
        );

        return {
            total_payments: totalPayments[0].total || 0,
            today_payments: todayPayments[0].total || 0,
            this_week_payments: thisWeekPayments[0].total || 0,
            this_month_payments: thisMonthPayments[0].total || 0,
            by_method: byMethod,
            daily_payments: dailyPayments
        };
    }
}

module.exports = Payment;