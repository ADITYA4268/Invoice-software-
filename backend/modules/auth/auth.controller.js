"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRouter = void 0;
const express_1 = require("express");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const auth_service_1 = require("./auth.service");
const auth_schemas_1 = require("./auth.schemas");
const validation_middleware_1 = require("../../middleware/validation.middleware");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const database_1 = require("../../config/database");
const email_service_1 = require("../emails/email.service");
const passwordResetOtps = new Map();
const router = (0, express_1.Router)();
router.post('/login', (0, validation_middleware_1.validateBody)(auth_schemas_1.loginSchema), async (req, res, next) => {
    try {
        const { email, password } = req.body;
        const result = await auth_service_1.AuthService.login(email, password);
        res.json({ success: true, data: result });
    }
    catch (err) {
        next(err);
    }
});
router.get('/me', auth_middleware_1.authenticate, async (req, res, next) => {
    try {
        const user = await auth_service_1.AuthService.getMe(req.user.id);
        res.json({ success: true, data: user });
    }
    catch (err) {
        next(err);
    }
});
router.post('/change-password', auth_middleware_1.authenticate, (0, validation_middleware_1.validateBody)(auth_schemas_1.changePasswordSchema), async (req, res, next) => {
    try {
        const { currentPassword, newPassword } = req.body;
        const result = await auth_service_1.AuthService.changePassword(req.user.id, currentPassword, newPassword);
        res.json({ success: true, data: result });
    }
    catch (err) {
        next(err);
    }
});
router.post('/forgot-password', async (req, res, next) => {
    try {
        const email = String(req.body?.email || '').trim().toLowerCase();
        if (!email || !email.includes('@')) {
            return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
        }
        const users = await (0, database_1.query)('SELECT id, name, email FROM users WHERE LOWER(email) = ? AND is_active = TRUE LIMIT 1', [email]);
        if (users.length > 0) {
            const otp = String(Math.floor(100000 + Math.random() * 900000));
            passwordResetOtps.set(email, { otp, expiresAt: Date.now() + 10 * 60 * 1000 });
            const fromEmail = process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER || 'no-reply@sednainfosystems.com';
            await email_service_1.EmailService.deliverViaSmtp({
                from: `Sedna Technologies <${fromEmail}>`,
                to: [users[0].email],
                subject: 'Password Reset OTP - Sedna Technologies',
                html: `<div style="font-family: Arial, sans-serif; font-size: 14px; color: #1e293b;">
          <p>Dear ${users[0].name || 'User'},</p>
          <p>Your OTP for resetting your password is:</p>
          <h2 style="letter-spacing: 4px; color: #1d4ed8;">${otp}</h2>
          <p>This OTP is valid for 10 minutes. If you did not request this, please ignore this email.</p>
        </div>`,
            });
        }
        res.json({
            success: true,
            message: 'If an account exists with this email, a 6-digit OTP has been sent.',
        });
    }
    catch (err) {
        next(err);
    }
});
router.post('/reset-password', async (req, res, next) => {
    try {
        const email = String(req.body?.email || '').trim().toLowerCase();
        const otp = String(req.body?.otp || '').trim();
        const newPassword = String(req.body?.newPassword || '');
        if (!email || !otp || newPassword.length < 6) {
            return res.status(400).json({
                success: false,
                message: 'Email, 6-digit OTP, and a new password (min 6 characters) are required.',
            });
        }
        const record = passwordResetOtps.get(email);
        if (!record || record.otp !== otp || Date.now() > record.expiresAt) {
            return res.status(400).json({
                success: false,
                message: 'Invalid or expired OTP. Please request a new one.',
            });
        }
        const hash = await bcryptjs_1.default.hash(newPassword, 10);
        await (0, database_1.query)('UPDATE users SET password_hash = ? WHERE LOWER(email) = ?', [hash, email]);
        passwordResetOtps.delete(email);
        res.json({ success: true, message: 'Password reset successfully. You can now log in.' });
    }
    catch (err) {
        next(err);
    }
});
exports.authRouter = router;
