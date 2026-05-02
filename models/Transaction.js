const { pool } = require('../config/database');
const { generateId } = require('../utils/helpers');

class Transaction {
    // Create transaction record
    static async create(data) {
        const [lastTransaction] = await pool.query(
            'SELECT transaction_id FROM transactions ORDER BY id DESC LIMIT 1'
        );
        const lastId = lastTransaction[0]?.transaction_id;
        const transactionId = generateId('TXN', lastId);

        const [result] = await pool.query(
            `INSERT INTO transactions (
                transaction_id, member_id, type, amount, payment_method,
                transaction_code, receipt_number, status, notes, reference
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                transactionId, data.member_id, data.type, data.amount,
                data.payment_method, data.transaction_code, data.receipt_number,
                data.status || 'Completed', data.notes || null, data.reference || null
            ]
        );

        return {
            id: result.insertId,
            transaction_id: transactionId
        };
    }

    // Get transactions by member
    static async getByMember(memberId, limit = 50) {
        const [rows] = await pool.query(
            `SELECT * FROM transactions 
             WHERE member_id = ? 
             ORDER BY created_at DESC 
             LIMIT ?`,
            [memberId, limit]
        );
        return rows;
    }

    // Get all transactions with filters
    static async getAll(filters = {}) {
        let query = `
            SELECT t.*, m.full_name, m.member_id
            FROM transactions t
            JOIN members m ON t.member_id = m.id
            WHERE 1=1
        `;
        const values = [];

        if (filters.type) {
            query += ' AND t.type = ?';
            values.push(filters.type);
        }
        if (filters.member_id) {
            query += ' AND t.member_id = ?';
            values.push(filters.member_id);
        }
        if (filters.start_date) {
            query += ' AND DATE(t.created_at) >= ?';
            values.push(filters.start_date);
        }
        if (filters.end_date) {
            query += ' AND DATE(t.created_at) <= ?';
            values.push(filters.end_date);
        }

        query += ' ORDER BY t.created_at DESC';

        const [rows] = await pool.query(query, values);
        return rows;
    }

    // Get transaction by ID
    static async getById(id) {
        const [rows] = await pool.query(
            `SELECT t.*, m.full_name, m.member_id
             FROM transactions t
             JOIN members m ON t.member_id = m.id
             WHERE t.id = ? OR t.transaction_id = ?`,
            [id, id]
        );
        return rows[0];
    }
}

module.exports = Transaction;