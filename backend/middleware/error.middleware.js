"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorHandler = errorHandler;
const logger_1 = require("../utils/logger");
function errorHandler(err, req, res, next) {
    logger_1.logger.error(`${req.method} ${req.url} - Error: ${err.message}`, err.stack);
    const statusCode = err.statusCode || 500;
    const message = err.isOperational ? err.message : 'An unexpected error occurred. Please try again.';
    res.status(statusCode).json({
        success: false,
        error: message,
        ...(process.env.NODE_ENV === 'development' && { devDetails: err.message }),
    });
}
