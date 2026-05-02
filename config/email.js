const nodemailer = require('nodemailer');

// Configure email transporter
const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: process.env.EMAIL_PORT || 587,
    secure: false,
    auth: {
        user: process.env.EMAIL_USER || 'your-email@gmail.com',
        pass: process.env.EMAIL_PASS || 'your-app-password'
    }
});

// Send email to admin about pending verification
async function sendPendingVerificationAlert(adminEmail, pendingCount, transactions) {
    const mailOptions = {
        from: `"Terrazzo Champions" <${process.env.EMAIL_USER}>`,
        to: adminEmail,
        subject: `🔔 ${pendingCount} Payment(s) Pending Verification`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background: linear-gradient(135deg, #2c3e50, #e67e22); padding: 20px; text-align: center; color: white; border-radius: 10px 10px 0 0;">
                    <h2>Terrazzo Champions</h2>
                    <p>Payment Verification Required</p>
                </div>
                <div style="padding: 20px; border: 1px solid #ddd; border-top: none;">
                    <p>Dear Admin,</p>
                    <p><strong>${pendingCount}</strong> payment(s) are waiting for your verification.</p>
                    
                    <table style="width: 100%; border-collapse: collapse; margin: 15px 0;">
                        <thead>
                            <tr style="background: #f9f9f9;">
                                <th style="padding: 10px; text-align: left;">Member</th>
                                <th style="padding: 10px; text-align: left;">Amount</th>
                                <th style="padding: 10px; text-align: left;">M-Pesa Code</th>
                                <th style="padding: 10px; text-align: left;">Date</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${transactions.map(t => `
                                <tr style="border-bottom: 1px solid #eee;">
                                    <td style="padding: 10px;">${t.full_name}</td>
                                    <td style="padding: 10px;">KES ${parseFloat(t.amount).toLocaleString()}</td>
                                    <td style="padding: 10px;"><code>${t.transaction_code || 'N/A'}</code></td>
                                    <td style="padding: 10px;">${new Date(t.created_at).toLocaleString()}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                    
                    <div style="background: #fff3cd; padding: 15px; border-radius: 5px; margin: 15px 0;">
                        <strong>⚠️ Action Required:</strong>
                        <p style="margin: 10px 0 0;">Please login to verify these payments against your M-Pesa statement.</p>
                    </div>
                    
                    <a href="http://localhost:5000/admin.html" style="display: inline-block; background: #e67e22; color: white; padding: 12px 25px; text-decoration: none; border-radius: 5px; margin-top: 15px;">
                        Go to Admin Dashboard
                    </a>
                    
                    <hr style="margin: 20px 0;">
                    <p style="color: #666; font-size: 12px; text-align: center;">
                        Terrazzo Champions - Financial Growth Together<br>
                        Eldoret, Kenya | Phone: 0707 338 698
                    </p>
                </div>
            </div>
        `
    };
    
    try {
        await transporter.sendMail(mailOptions);
        console.log('✅ Verification alert email sent to admin');
    } catch (error) {
        console.error('❌ Email error:', error);
    }
}

// Send confirmation to member when their payment is verified
async function sendMemberVerificationEmail(memberEmail, memberName, amount, transactionCode) {
    const mailOptions = {
        from: `"Terrazzo Champions" <${process.env.EMAIL_USER}>`,
        to: memberEmail,
        subject: '✅ Your Payment Has Been Verified!',
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background: linear-gradient(135deg, #27ae60, #2ecc71); padding: 20px; text-align: center; color: white; border-radius: 10px 10px 0 0;">
                    <h2>Terrazzo Champions</h2>
                    <p>Payment Verified ✓</p>
                </div>
                <div style="padding: 20px; border: 1px solid #ddd; border-top: none;">
                    <p>Dear ${memberName},</p>
                    <p>Your payment has been <strong style="color: #27ae60;">successfully verified</strong> and added to your account.</p>
                    
                    <div style="background: #f9f9f9; padding: 15px; border-radius: 5px; margin: 15px 0;">
                        <p><strong>Payment Details:</strong></p>
                        <p>💰 Amount: <strong>KES ${parseFloat(amount).toLocaleString()}</strong></p>
                        <p>🔑 M-Pesa Code: <strong>${transactionCode}</strong></p>
                        <p>📅 Date: <strong>${new Date().toLocaleString()}</strong></p>
                    </div>
                    
                    <p>Your total savings have been updated. Thank you for being a valued member!</p>
                    
                    <a href="http://localhost:5000/dashboard.html" style="display: inline-block; background: #27ae60; color: white; padding: 12px 25px; text-decoration: none; border-radius: 5px; margin-top: 15px;">
                        View Your Dashboard
                    </a>
                    
                    <hr style="margin: 20px 0;">
                    <p style="color: #666; font-size: 12px; text-align: center;">
                        Terrazzo Champions - Together we save, together we grow!
                    </p>
                </div>
            </div>
        `
    };
    
    try {
        await transporter.sendMail(mailOptions);
        console.log(`✅ Verification email sent to ${memberEmail}`);
    } catch (error) {
        console.error('❌ Email error:', error);
    }
}

// Send notification when payment is rejected
async function sendMemberRejectionEmail(memberEmail, memberName, amount, reason) {
    const mailOptions = {
        from: `"Terrazzo Champions" <${process.env.EMAIL_USER}>`,
        to: memberEmail,
        subject: '⚠️ Payment Verification Failed',
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background: linear-gradient(135deg, #c0392b, #e74c3c); padding: 20px; text-align: center; color: white; border-radius: 10px 10px 0 0;">
                    <h2>Terrazzo Champions</h2>
                    <p>Payment Verification Failed</p>
                </div>
                <div style="padding: 20px; border: 1px solid #ddd; border-top: none;">
                    <p>Dear ${memberName},</p>
                    <p>Your payment of <strong>KES ${parseFloat(amount).toLocaleString()}</strong> could not be verified.</p>
                    
                    <div style="background: #f8d7da; padding: 15px; border-radius: 5px; margin: 15px 0; color: #721c24;">
                        <strong>❌ Reason:</strong>
                        <p>${reason || 'The M-Pesa transaction code could not be found in our records.'}</p>
                    </div>
                    
                    <p><strong>What to do:</strong></p>
                    <ul>
                        <li>Check your M-Pesa message for the correct confirmation code</li>
                        <li>Ensure you entered the code correctly</li>
                        <li>Contact admin if you believe this is an error</li>
                    </ul>
                    
                    <a href="http://localhost:5000/dashboard.html" style="display: inline-block; background: #e67e22; color: white; padding: 12px 25px; text-decoration: none; border-radius: 5px; margin-top: 15px;">
                        Try Again
                    </a>
                    
                    <hr style="margin: 20px 0;">
                    <p style="color: #666; font-size: 12px; text-align: center;">
                        Need help? Call us: 0707 338 698
                    </p>
                </div>
            </div>
        `
    };
    
    try {
        await transporter.sendMail(mailOptions);
        console.log(`✅ Rejection email sent to ${memberEmail}`);
    } catch (error) {
        console.error('❌ Email error:', error);
    }
}

// Send daily summary to admin
async function sendDailySummary(adminEmail, summary) {
    const mailOptions = {
        from: `"Terrazzo Champions" <${process.env.EMAIL_USER}>`,
        to: adminEmail,
        subject: '📊 Daily Summary Report',
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background: linear-gradient(135deg, #2c3e50, #3498db); padding: 20px; text-align: center; color: white; border-radius: 10px 10px 0 0;">
                    <h2>Terrazzo Champions</h2>
                    <p>Daily Summary Report</p>
                </div>
                <div style="padding: 20px; border: 1px solid #ddd; border-top: none;">
                    <p>Hello Admin,</p>
                    <p>Here is your daily summary for <strong>${new Date().toLocaleDateString()}</strong>:</p>
                    
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 15px 0;">
                        <div style="background: #f9f9f9; padding: 15px; text-align: center; border-radius: 5px;">
                            <h3 style="margin: 0; color: #e67e22;">${summary.newMembers}</h3>
                            <p style="margin: 5px 0 0;">New Members</p>
                        </div>
                        <div style="background: #f9f9f9; padding: 15px; text-align: center; border-radius: 5px;">
                            <h3 style="margin: 0; color: #27ae60;">KES ${summary.totalContributions.toLocaleString()}</h3>
                            <p style="margin: 5px 0 0;">Total Contributions</p>
                        </div>
                        <div style="background: #f9f9f9; padding: 15px; text-align: center; border-radius: 5px;">
                            <h3 style="margin: 0; color: #f39c12;">${summary.pendingVerifications}</h3>
                            <p style="margin: 5px 0 0;">Pending Verifications</p>
                        </div>
                        <div style="background: #f9f9f9; padding: 15px; text-align: center; border-radius: 5px;">
                            <h3 style="margin: 0; color: #3498db;">KES ${summary.loansDisbursed.toLocaleString()}</h3>
                            <p style="margin: 5px 0 0;">Loans Disbursed</p>
                        </div>
                    </div>
                    
                    <a href="http://localhost:5000/admin.html" style="display: inline-block; background: #e67e22; color: white; padding: 12px 25px; text-decoration: none; border-radius: 5px;">
                        Go to Admin Dashboard
                    </a>
                </div>
            </div>
        `
    };
    
    try {
        await transporter.sendMail(mailOptions);
        console.log('✅ Daily summary sent to admin');
    } catch (error) {
        console.error('❌ Email error:', error);
    }
}

module.exports = {
    sendPendingVerificationAlert,
    sendMemberVerificationEmail,
    sendMemberRejectionEmail,
    sendDailySummary
};