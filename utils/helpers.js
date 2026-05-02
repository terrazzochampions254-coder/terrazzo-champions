const crypto = require('crypto');

// Generate unique ID
const generateId = (prefix, lastId = null) => {
    if (lastId) {
        const lastNum = parseInt(lastId.substring(prefix.length));
        const newNum = lastNum + 1;
        return `${prefix}${String(newNum).padStart(3, '0')}`;
    }
    return `${prefix}001`;
};

// Validate Kenyan phone number
const validatePhone = (phone) => {
    return /^(07|01)\d{8}$/.test(phone);
};

// Validate email
const validateEmail = (email) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

// Format currency
const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-KE', {
        style: 'currency',
        currency: 'KES',
        minimumFractionDigits: 0
    }).format(amount);
};

// Calculate loan payment
const calculateLoanPayment = (amount, rate, period) => {
    const monthlyInterest = (amount * rate) / 100;
    const totalInterest = monthlyInterest * period;
    const totalPayment = amount + totalInterest;
    const monthlyPayment = totalPayment / period;
    
    return {
        monthlyInterest: Math.round(monthlyInterest * 100) / 100,
        totalInterest: Math.round(totalInterest * 100) / 100,
        totalPayment: Math.round(totalPayment * 100) / 100,
        monthlyPayment: Math.round(monthlyPayment * 100) / 100
    };
};

// Format date
const formatDate = (date) => {
    return new Date(date).toISOString().split('T')[0];
};

// Get current date
const getCurrentDate = () => {
    return new Date().toISOString().slice(0, 19).replace('T', ' ');
};

// Generate random transaction ID
const generateTransactionId = () => {
    return 'TXN' + Date.now() + crypto.randomBytes(4).toString('hex').toUpperCase();
};

// Generate receipt number
const generateReceiptNumber = () => {
    return 'RCT' + Date.now().toString().slice(-8) + crypto.randomBytes(2).toString('hex').toUpperCase();
};

// Calculate days between dates
const daysBetween = (date1, date2) => {
    const diffTime = Math.abs(new Date(date2) - new Date(date1));
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

// Calculate months between dates
const monthsBetween = (date1, date2) => {
    const start = new Date(date1);
    const end = new Date(date2);
    return (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
};

module.exports = {
    generateId,
    validatePhone,
    validateEmail,
    formatCurrency,
    calculateLoanPayment,
    formatDate,
    getCurrentDate,
    generateTransactionId,
    generateReceiptNumber,
    daysBetween,
    monthsBetween
};