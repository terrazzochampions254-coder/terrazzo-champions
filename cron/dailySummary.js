const cron = require('node-cron');
const { pool } = require('../config/database');
const { sendDailySummary } = require('../config/email');

// Run every day at 8:00 AM
cron.schedule('0 8 * * *', async () => {
    console.log('📊 Running daily summary...');
    
    try {
        // Get today's statistics
        const today = new Date().toISOString().split('T')[0];
        
        const [newMembers] = await pool.query(
            'SELECT COUNT(*) as count FROM members WHERE DATE(join_date) = ?',
            [today]
        );
        
        const [contributions] = await pool.query(
            'SELECT SUM(amount) as total FROM contributions WHERE DATE(created_at) = ? AND status = "Approved"',
            [today]
        );
        
        const [pending] = await pool.query(
            'SELECT COUNT(*) as count FROM contributions WHERE status = "Pending"'
        );
        
        const [loans] = await pool.query(
            'SELECT SUM(amount) as total FROM loans WHERE DATE(disbursement_date) = ?',
            [today]
        );
        
        const summary = {
            newMembers: newMembers[0].count || 0,
            totalContributions: contributions[0].total || 0,
            pendingVerifications: pending[0].count || 0,
            loansDisbursed: loans[0].total || 0
        };
        
        await sendDailySummary(process.env.ADMIN_EMAIL, summary);
        
    } catch (error) {
        console.error('Daily summary error:', error);
    }
});