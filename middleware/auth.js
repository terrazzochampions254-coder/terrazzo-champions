const jwt = require('jsonwebtoken');
const { pool } = require('../config/database');

const protect = async (req, res, next) => {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        try {
            token = req.headers.authorization.split(' ')[1];
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            
            const [users] = await pool.query(
                'SELECT id, member_id, full_name, phone, email, location, member_type, status FROM members WHERE id = ?',
                [decoded.id]
            );
            
            if (!users.length) {
                return res.status(401).json({
                    success: false,
                    message: 'User not found'
                });
            }
            
            if (users[0].status !== 'Active') {
                return res.status(403).json({
                    success: false,
                    message: 'Account is not active'
                });
            }
            
            req.user = users[0];
            next();
        } catch (error) {
            return res.status(401).json({
                success: false,
                message: 'Not authorized, token failed'
            });
        }
    }

    if (!token) {
        return res.status(401).json({
            success: false,
            message: 'Not authorized, no token'
        });
    }
};

const admin = (req, res, next) => {
    if (req.user && req.user.member_type === 'Premium') {
        next();
    } else {
        return res.status(403).json({
            success: false,
            message: 'Admin access required'
        });
    }
};

module.exports = { protect, admin };