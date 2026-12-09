"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ExpenseService = void 0;
const database_1 = require("../../config/database");
class ExpenseService {
    static async list(params, organizationId = 1) {
        const page = Math.max(1, Number(params.page) || 1);
        const limit = Math.max(1, Math.min(200, Number(params.limit) || 50));
        const offset = (page - 1) * limit;
        const conditions = ['e.organization_id = ?'];
        const values = [organizationId];
        if (params.search) {
            conditions.push('(e.description LIKE ? OR e.vendor_name LIKE ? OR e.category LIKE ? OR e.reference_number LIKE ?)');
            const p = `%${params.search}%`;
            values.push(p, p, p, p);
        }
        if (params.category) {
            conditions.push('e.category = ?');
            values.push(params.category);
        }
        if (params.startDate) {
            conditions.push('e.expense_date >= ?');
            values.push(params.startDate);
        }
        if (params.endDate) {
            conditions.push('e.expense_date <= ?');
            values.push(params.endDate);
        }
        const where = `WHERE ${conditions.join(' AND ')}`;
        const countRows = await (0, database_1.query)(`SELECT COUNT(*) as total FROM expenses e ${where}`, values);
        const total = Number(countRows[0]?.total || 0);
        const rows = await (0, database_1.query)(`SELECT e.*, u.name as created_by_name
       FROM expenses e
       LEFT JOIN users u ON e.created_by_id = u.id
       ${where}
       ORDER BY e.expense_date DESC, e.id DESC
       LIMIT ? OFFSET ?`, [...values, limit, offset]);
        return {
            data: rows,
            pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
        };
    }
    static async getById(id, organizationId = 1) {
        const rows = await (0, database_1.query)('SELECT * FROM expenses WHERE id = ? AND organization_id = ? LIMIT 1', [id, organizationId]);
        if (rows.length === 0) {
            throw { statusCode: 404, isOperational: true, message: 'Expense not found.' };
        }
        return rows[0];
    }
    static async create(data, userId, organizationId = 1) {
        const amount = Number(data.amount);
        if (!Number.isFinite(amount) || amount <= 0) {
            throw { statusCode: 400, isOperational: true, message: 'Expense amount must be greater than 0.' };
        }
        if (!data.description || !String(data.description).trim()) {
            throw { statusCode: 400, isOperational: true, message: 'Expense description is required.' };
        }
        const expDate = (data.expense_date || new Date().toISOString().split('T')[0]).substring(0, 10);
        const id = await (0, database_1.withTransaction)(async (conn) => {
            const [res] = await conn.execute(`INSERT INTO expenses
         (organization_id, expense_date, category, vendor_name, description, amount, payment_method, reference_number, notes, created_by_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
                organizationId,
                expDate,
                data.category || 'General',
                data.vendor_name || null,
                String(data.description).trim(),
                amount,
                data.payment_method || 'BANK_TRANSFER',
                data.reference_number || null,
                data.notes || null,
                userId,
            ]);
            await conn.execute(`INSERT INTO audit_logs (organization_id, user_id, action, entity_type, entity_id, new_values)
         VALUES (?, ?, 'CREATE_EXPENSE', 'EXPENSE', ?, ?)`, [organizationId, userId, res.insertId, JSON.stringify({ amount, description: data.description, expense_date: expDate })]);
            return res.insertId;
        });
        return this.getById(id, organizationId);
    }
    static async update(id, data, userId, organizationId = 1) {
        const existing = await this.getById(id, organizationId);
        const amount = data.amount !== undefined ? Number(data.amount) : Number(existing.amount);
        if (!Number.isFinite(amount) || amount <= 0) {
            throw { statusCode: 400, isOperational: true, message: 'Expense amount must be greater than 0.' };
        }
        await (0, database_1.query)(`UPDATE expenses SET
        expense_date = ?, category = ?, vendor_name = ?, description = ?,
        amount = ?, payment_method = ?, reference_number = ?, notes = ?
       WHERE id = ? AND organization_id = ?`, [
            data.expense_date ? String(data.expense_date).substring(0, 10) : existing.expense_date,
            data.category ?? existing.category,
            data.vendor_name !== undefined ? data.vendor_name : existing.vendor_name,
            data.description ? String(data.description).trim() : existing.description,
            amount,
            data.payment_method ?? existing.payment_method,
            data.reference_number !== undefined ? data.reference_number : existing.reference_number,
            data.notes !== undefined ? data.notes : existing.notes,
            id,
            organizationId,
        ]);
        await (0, database_1.query)(`INSERT INTO audit_logs (organization_id, user_id, action, entity_type, entity_id, new_values)
       VALUES (?, ?, 'UPDATE_EXPENSE', 'EXPENSE', ?, ?)`, [organizationId, userId, id, JSON.stringify({ amount })]);
        return this.getById(id, organizationId);
    }
    static async delete(id, userId, organizationId = 1) {
        const existing = await this.getById(id, organizationId);
        await (0, database_1.withTransaction)(async (conn) => {
            await conn.execute('DELETE FROM expenses WHERE id = ? AND organization_id = ?', [id, organizationId]);
            await conn.execute(`INSERT INTO audit_logs (organization_id, user_id, action, entity_type, entity_id, old_values)
         VALUES (?, ?, 'DELETE_EXPENSE', 'EXPENSE', ?, ?)`, [organizationId, userId, id, JSON.stringify(existing)]);
        });
        return { deleted: true, id };
    }
}
exports.ExpenseService = ExpenseService;
