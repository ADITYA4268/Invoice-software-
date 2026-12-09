"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserService = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const database_1 = require("../../config/database");
class UserService {
    static async list() {
        return (0, database_1.query)('SELECT id, email, name, role, is_active, created_at, updated_at FROM users ORDER BY id ASC');
    }
    static async getById(id) {
        const rows = await (0, database_1.query)('SELECT id, email, name, role, is_active, created_at, updated_at FROM users WHERE id = ?', [id]);
        if (rows.length === 0) {
            throw { statusCode: 404, isOperational: true, message: 'User not found.' };
        }
        return rows[0];
    }
    static async create(data) {
        const existing = await (0, database_1.query)('SELECT id FROM users WHERE email = ?', [data.email.toLowerCase().trim()]);
        if (existing.length > 0) {
            throw { statusCode: 400, isOperational: true, message: 'Email already registered.' };
        }
        const hash = await bcryptjs_1.default.hash(data.password, 10);
        const res = await (0, database_1.query)('INSERT INTO users (email, password_hash, name, role, is_active) VALUES (?, ?, ?, ?, TRUE)', [data.email.toLowerCase().trim(), hash, data.name.trim(), data.role]);
        return this.getById(res.insertId);
    }
    static async update(id, data) {
        await this.getById(id);
        const updates = [];
        const values = [];
        if (data.name) {
            updates.push('name = ?');
            values.push(data.name.trim());
        }
        if (data.role) {
            updates.push('role = ?');
            values.push(data.role);
        }
        if (data.password && data.password.trim()) {
            const hash = await bcryptjs_1.default.hash(data.password.trim(), 10);
            updates.push('password_hash = ?');
            values.push(hash);
        }
        if (data.is_active !== undefined) {
            updates.push('is_active = ?');
            values.push(data.is_active);
        }
        if (updates.length > 0) {
            values.push(id);
            await (0, database_1.query)(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, values);
        }
        return this.getById(id);
    }
}
exports.UserService = UserService;
