"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const database_1 = require("../../config/database");
const environment_1 = require("../../config/environment");
const organization_service_1 = require("../organizations/organization.service");
class AuthService {
    static async login(email, passwordPlain) {
        const rows = await (0, database_1.query)('SELECT id, email, password_hash, name, role, is_active FROM users WHERE email = ?', [email.toLowerCase().trim()]);
        if (rows.length === 0) {
            throw { statusCode: 401, isOperational: true, message: 'Invalid email or password.' };
        }
        const user = rows[0];
        if (!user.is_active) {
            throw { statusCode: 403, isOperational: true, message: 'Your account is deactivated.' };
        }
        const isMatch = await bcryptjs_1.default.compare(passwordPlain, user.password_hash);
        if (!isMatch) {
            throw { statusCode: 401, isOperational: true, message: 'Invalid email or password.' };
        }
        const defaultOrg = await organization_service_1.OrganizationService.getDefaultOrgForUser(user.id);
        const organizations = await organization_service_1.OrganizationService.listForUser(user.id);
        const payload = {
            id: user.id,
            email: user.email,
            name: user.name,
            role: defaultOrg.role || user.role,
            organizationId: defaultOrg.id,
        };
        const token = jsonwebtoken_1.default.sign(payload, environment_1.config.jwtSecret, {
            expiresIn: environment_1.config.jwtExpiresIn,
        });
        return {
            token,
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                role: payload.role,
                organizationId: defaultOrg.id,
            },
            organization: defaultOrg,
            organizations,
        };
    }
    static async getMe(userId) {
        const rows = await (0, database_1.query)('SELECT id, email, name, role, is_active, created_at FROM users WHERE id = ?', [userId]);
        if (rows.length === 0) {
            throw { statusCode: 404, isOperational: true, message: 'User not found.' };
        }
        return rows[0];
    }
    static async changePassword(userId, currentPass, newPass) {
        const rows = await (0, database_1.query)('SELECT password_hash FROM users WHERE id = ?', [userId]);
        if (rows.length === 0) {
            throw { statusCode: 404, isOperational: true, message: 'User not found.' };
        }
        const isMatch = await bcryptjs_1.default.compare(currentPass, rows[0].password_hash);
        if (!isMatch) {
            throw { statusCode: 400, isOperational: true, message: 'Incorrect current password.' };
        }
        const newHash = await bcryptjs_1.default.hash(newPass, 10);
        await (0, database_1.query)('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, userId]);
        return { message: 'Password changed successfully.' };
    }
}
exports.AuthService = AuthService;
