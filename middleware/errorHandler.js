const errorHandler = (err, req, res, next) => {
    let statusCode = res.statusCode === 200 ? 500 : res.statusCode;
    let message = err.message;

    // MySQL duplicate entry error
    if (err.code === 'ER_DUP_ENTRY') {
        statusCode = 400;
        message = 'Duplicate entry found';
    }

    // MySQL foreign key error
    if (err.code === 'ER_ROW_IS_REFERENCED') {
        statusCode = 400;
        message = 'Cannot delete because related records exist';
    }

    res.status(statusCode).json({
        success: false,
        message: message,
        stack: process.env.NODE_ENV === 'development' ? err.stack : null
    });
};

module.exports = { errorHandler };