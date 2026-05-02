const { pool } = require('../config/database');
const { generateId } = require('../utils/helpers');

class Contribution {
    // Get all contributions
    static async getAll(filters = {}) {
        let query = `
            SELECT c.*, m.full_name, m.phone
            FROM contributions c
            JOIN members m ON c.member_id = m.id
            WHERE 1=1
        `;
        const values = [];

        if (filters.member_id) {
            query += ' AND c.member_id = ?';
            values.push(filters.member_id);
        }
        if (filters.month) {
            query += ' AND DATE_FORMAT(c.contribution_month, "%Y-%m") = ?';
            values.push(filters.month);
        }
        if (filters.year) {
            query += ' AND YEAR(c.contribution_month) = ?';
            values.push(filters.year);
        }

        query += ' ORDER BY c.contribution_month DESC, c.created_at DESC';

        const [rows] = await pool.query(query, values);
        return rows;
    }

    // Get contributions by member
    static async getByMember(memberId) {
        const [rows] = await pool.query(
            'SELECT * FROM contributions WHERE member_id = ? ORDER BY contribution_month DESC',
            [memberId]
        );
        return rows;
    }

    // Get contributions by month
    static async getByMonth(month) {
        const [rows] = await pool.query(
            `SELECT c.*, m.full_name, m.phone 
             FROM contributions c 
             JOIN members m ON c.member_id = m.id 
             WHERE DATE_FORMAT(c.contribution_month, "%Y-%m") = ? 
             ORDER BY c.created_at DESC`,
            [month]
        );
        return rows;
    }

    // Create contribution
    static async create(data) {
        const [lastContribution] = await pool.query(
            'SELECT contribution_id FROM contributions ORDER BY id DESC LIMIT 1'
        );
        const lastId = lastContribution[0]?.contribution_id;
        const contributionId = generateId('CONT', lastId);

        const [result] = await pool.query(
            `INSERT INTO contributions (
                contribution_id, member_id, amount, contribution_month, 
                payment_method, transaction_code, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                contributionId, data.member_id, data.amount,
                data.contribution_month, data.payment_method,
                data.transaction_code || null, data.notes || null
            ]
        );

        // Update member's total contributions
        await pool.query(
            `UPDATE members SET total_contributions = (
                SELECT SUM(amount) FROM contributions WHERE member_id = ?
            ) WHERE id = ?`,
            [data.member_id, data.member_id]
        );

        return {
            id: result.insertId,
            contribution_id: contributionId
        };
    }

    // Get contribution statistics
    static async getStats() {
        const [totalContributions] = await pool.query(
            'SELECT SUM(amount) as total FROM contributions'
        );
        
        const [monthlyTotal] = await pool.query(
            `SELECT SUM(amount) as total FROM contributions 
             WHERE MONTH(contribution_month) = MONTH(NOW()) 
             AND YEAR(contribution_month) = YEAR(NOW())`
        );
        
        const [monthlyData] = await pool.query(
            `SELECT DATE_FORMAT(contribution_month, "%Y-%m") as month, 
                    SUM(amount) as total 
             FROM contributions 
             WHERE contribution_month >= DATE_SUB(NOW(), INTERVAL 12 MONTH)
             GROUP BY DATE_FORMAT(contribution_month, "%Y-%m")
             ORDER BY month DESC`
        );

        const [topContributors] = await pool.query(
            `SELECT m.full_name, m.member_id, SUM(c.amount) as total 
             FROM contributions c 
             JOIN members m ON c.member_id = m.id 
             GROUP BY c.member_id 
             ORDER BY total DESC 
             LIMIT 10`
        );

        return {
            total_contributions: totalContributions[0].total || 0,
            monthly_total: monthlyTotal[0].total || 0,
            monthly_data: monthlyData,
            top_contributors: topContributors
        };
    }
}

module.exports = Contribution;