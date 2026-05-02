const { pool } = require('../config/database');
const bcrypt = require('bcryptjs');
const { generateId, validatePhone, validateEmail } = require('../utils/helpers');

class User {
    // Get all members
    static async getAll() {
        const [rows] = await pool.query(
            'SELECT id, member_id, full_name, phone, email, location, member_type, status, total_contributions, join_date, last_login FROM members ORDER BY join_date DESC'
        );
        return rows;
    }

    // Get member by ID
    static async getById(id) {
        const [rows] = await pool.query(
            'SELECT * FROM members WHERE id = ? OR member_id = ?',
            [id, id]
        );
        return rows[0];
    }

    // Get member by phone
    static async getByPhone(phone) {
        const [rows] = await pool.query(
            'SELECT * FROM members WHERE phone = ?',
            [phone]
        );
        return rows[0];
    }

    // Get member by email
    static async getByEmail(email) {
        const [rows] = await pool.query(
            'SELECT * FROM members WHERE email = ?',
            [email]
        );
        return rows[0];
    }

    // Create new member
    static async create(data) {
        const [lastMember] = await pool.query(
            'SELECT member_id FROM members ORDER BY id DESC LIMIT 1'
        );
        const lastId = lastMember[0]?.member_id;
        const memberId = generateId('TC', lastId);

        const hashedPassword = await bcrypt.hash(data.password, 10);

        const [result] = await pool.query(
            `INSERT INTO members (member_id, full_name, phone, email, location, member_type, password) 
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [memberId, data.full_name, data.phone, data.email || null, data.location || 'Eldoret', data.member_type || 'Regular', hashedPassword]
        );

        return {
            id: result.insertId,
            member_id: memberId
        };
    }

    // Update member
    static async update(id, data) {
        const updates = [];
        const values = [];

        if (data.full_name) {
            updates.push('full_name = ?');
            values.push(data.full_name);
        }
        if (data.phone) {
            updates.push('phone = ?');
            values.push(data.phone);
        }
        if (data.email !== undefined) {
            updates.push('email = ?');
            values.push(data.email);
        }
        if (data.location) {
            updates.push('location = ?');
            values.push(data.location);
        }
        if (data.member_type) {
            updates.push('member_type = ?');
            values.push(data.member_type);
        }
        if (data.status) {
            updates.push('status = ?');
            values.push(data.status);
        }
        if (data.password) {
            const hashedPassword = await bcrypt.hash(data.password, 10);
            updates.push('password = ?');
            values.push(hashedPassword);
        }

        if (updates.length === 0) return false;

        values.push(id);
        const [result] = await pool.query(
            `UPDATE members SET ${updates.join(', ')} WHERE id = ?`,
            values
        );

        return result.affectedRows > 0;
    }

    // Update last login
    static async updateLastLogin(id) {
        const [result] = await pool.query(
            'UPDATE members SET last_login = NOW() WHERE id = ?',
            [id]
        );
        return result.affectedRows > 0;
    }

    // Delete member
    static async delete(id) {
        const [result] = await pool.query('DELETE FROM members WHERE id = ?', [id]);
        return result.affectedRows > 0;
    }

    // Get member stats
    static async getStats() {
        const [totalMembers] = await pool.query(
            'SELECT COUNT(*) as total FROM members WHERE status = "Active"'
        );
        const [newMembers] = await pool.query(
            'SELECT COUNT(*) as total FROM members WHERE MONTH(join_date) = MONTH(NOW()) AND YEAR(join_date) = YEAR(NOW())'
        );
        const [memberTypes] = await pool.query(
            'SELECT member_type, COUNT(*) as count FROM members GROUP BY member_type'
        );

        return {
            total_members: totalMembers[0].total,
            new_members: newMembers[0].total,
            member_types: memberTypes
        };
    }
}

module.exports = User;