const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

async function createAdmin() {
    try {
        console.log('🔄 Connecting to database...');
        
        const connection = await mysql.createConnection({
            host: 'localhost',
            user: 'root',
            password: '',
            database: 'terrazzo_champions'
        });
        
        console.log('✅ Connected to database');
        
        // Check if admin already exists
        console.log('🔍 Checking for existing admin...');
        const [existing] = await connection.query('SELECT id, member_id, phone, member_type FROM members WHERE phone = ? OR member_type = ?', ['0700000000', 'Premium']);
        
        if (existing.length > 0) {
            console.log('⚠️ Admin user already exists!');
            console.log('📋 Existing admin:', existing[0]);
            
            // Update existing admin to ensure correct credentials
            console.log('🔄 Updating existing admin...');
            const hashedPassword = await bcrypt.hash('Admin@123', 10);
            
            await connection.execute(
                `UPDATE members SET 
                    full_name = ?, 
                    email = ?, 
                    member_type = ?, 
                    password = ?, 
                    status = ? 
                WHERE phone = ?`,
                ['System Administrator', 'admin@terrazzochampions.co.ke', 'Premium', hashedPassword, 'Active', '0700000000']
            );
            
            console.log('✅ Admin user updated successfully!');
        } else {
            // Create new admin
            console.log('🔐 Creating new admin user...');
            
            // Get the next member_id
            const [lastMember] = await connection.query('SELECT member_id FROM members ORDER BY id DESC LIMIT 1');
            let memberId = 'TC001';
            if (lastMember.length > 0) {
                const lastNum = parseInt(lastMember[0].member_id.substring(2));
                memberId = 'TC' + String(lastNum + 1).padStart(3, '0');
            }
            
            const hashedPassword = await bcrypt.hash('Admin@123', 10);
            
            await connection.execute(
                `INSERT INTO members (member_id, full_name, phone, email, location, member_type, password, status) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [memberId, 'System Administrator', '0700000000', 'admin@terrazzochampions.co.ke', 'Eldoret', 'Premium', hashedPassword, 'Active']
            );
            
            console.log('✅ New admin user created successfully!');
        }
        
        // Verify the admin was created/updated
        const [rows] = await connection.query('SELECT phone, member_type, status, member_id FROM members WHERE phone = ?', ['0700000000']);
        
        console.log('\n=====================================');
        console.log('✅ Admin User Ready!');
        console.log('=====================================');
        console.log('📞 Phone: 0700000000');
        console.log('🔑 Password: Admin@123');
        console.log('👑 Member Type: Premium (Admin)');
        console.log('🆔 Member ID:', rows[0]?.member_id);
        console.log('✅ Status:', rows[0]?.status);
        console.log('=====================================\n');
        
        await connection.end();
        console.log('✅ Database connection closed');
        
    } catch (error) {
        console.error('❌ Error creating admin:', error.message);
        if (error.code === 'ER_BAD_DB_ERROR') {
            console.error('❌ Database "terrazzo_champions" does not exist. Please create it first.');
        }
    }
}

createAdmin();