"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CustomerService = void 0;
const database_1 = require("../../config/database");
const numbering_1 = require("../../utils/numbering");
class CustomerService {
    static async list(params = {}, organizationId = 1) {
        const page = Math.max(1, Number(params.page) || 1);
        const limit = Math.max(1, Math.min(1000, Number(params.limit) || 20));
        const offset = (page - 1) * limit;
        const conditions = ['organization_id = ?'];
        const values = [organizationId];
        if (params.search) {
            conditions.push('(name LIKE ? OR customer_code LIKE ? OR email LIKE ? OR phone LIKE ? OR gstin LIKE ?)');
            const searchPattern = `%${params.search}%`;
            values.push(searchPattern, searchPattern, searchPattern, searchPattern, searchPattern);
        }
        if (params.status === 'active') {
            conditions.push('is_active = TRUE');
        }
        else if (params.status === 'inactive') {
            conditions.push('is_active = FALSE');
        }
        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
        const allowedSort = ['name', 'customer_code', 'created_at', 'city', 'is_active'];
        const sortBy = allowedSort.includes(params.sortBy || '') ? params.sortBy : 'created_at';
        const sortOrder = params.sortOrder === 'ASC' ? 'ASC' : 'DESC';
        const countRows = await (0, database_1.query)(`SELECT COUNT(*) as total FROM customers ${whereClause}`, values);
        const total = Number(countRows[0]?.total || 0);
        const rows = await (0, database_1.query)(`SELECT *, name AS customer_name, phone AS mobile FROM customers ${whereClause} ORDER BY ${sortBy} ${sortOrder} LIMIT ? OFFSET ?`, [...values, limit, offset]);
        return {
            data: rows,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }
    static async getById(id, organizationId = 1) {
        const rows = await (0, database_1.query)('SELECT *, name AS customer_name, phone AS mobile FROM customers WHERE id = ? AND organization_id = ?', [id, organizationId]);
        if (rows.length === 0) {
            throw { statusCode: 404, isOperational: true, message: 'Customer not found.' };
        }
        const customer = rows[0];
        // Fetch related quotations and invoices within the same organization
        const quotations = await (0, database_1.query)('SELECT id, quotation_number, document_date, quotation_title, grand_total, status FROM quotations WHERE customer_id = ? AND organization_id = ? ORDER BY id DESC LIMIT 10', [id, organizationId]);
        const invoices = await (0, database_1.query)('SELECT id, invoice_number, issue_date, grand_total, paid_amount, balance_due, payment_status, status FROM invoices WHERE customer_id = ? AND organization_id = ? ORDER BY id DESC LIMIT 10', [id, organizationId]);
        const additionalEmails = await (0, database_1.query)('SELECT id, email, label, is_primary FROM customer_emails WHERE customer_id = ? AND organization_id = ? ORDER BY is_primary DESC, id ASC', [id, organizationId]);
        return {
            ...customer,
            quotations,
            invoices,
            additional_emails: additionalEmails,
        };
    }
    static async addEmail(customerId, email, label = null, organizationId = 1) {
        await this.getById(customerId, organizationId);
        const trimmed = email.trim().toLowerCase();
        await (0, database_1.query)(`INSERT IGNORE INTO customer_emails (organization_id, customer_id, email, label, is_primary)
       VALUES (?, ?, ?, ?, FALSE)`, [organizationId, customerId, trimmed, label]);
        return (0, database_1.query)('SELECT id, email, label, is_primary FROM customer_emails WHERE customer_id = ? AND organization_id = ? ORDER BY is_primary DESC, id ASC', [customerId, organizationId]);
    }
    static async checkDuplicates(name, phone, email, organizationId = 1) {
        const conditions = ['phone = ? OR name = ?'];
        const values = [phone, name];
        if (email && email.trim()) {
            conditions.push('email = ?');
            values.push(email.trim());
        }
        const duplicates = await (0, database_1.query)(`SELECT id, customer_code, customer_number, name, phone, email FROM customers WHERE organization_id = ? AND (${conditions.join(' OR ')})`, [organizationId, ...values]);
        return duplicates;
    }
    static async create(data, organizationId = 1) {
        const customerId = await (0, database_1.withTransaction)(async (conn) => {
            const customerNumber = await (0, numbering_1.allocateNextCustomerNumber)(conn, organizationId);
            // Generate customer code if not provided
            let code = data.customer_code?.trim();
            if (!code) {
                const [maxCode] = await conn.execute('SELECT COUNT(*) as cnt, COALESCE(MAX(id), 0) as maxId FROM customers WHERE organization_id = ?', [organizationId]);
                const nextNum = Math.max(Number(maxCode[0]?.cnt || 0), 0) + 1;
                code = `CUST-${String(nextNum).padStart(3, '0')}`;
                // Ensure uniqueness within organization
                let suffix = nextNum;
                while (true) {
                    const [dup] = await conn.execute('SELECT id FROM customers WHERE organization_id = ? AND customer_code = ? LIMIT 1', [organizationId, code]);
                    if (!dup || dup.length === 0)
                        break;
                    suffix += 1;
                    code = `CUST-${String(suffix).padStart(3, '0')}`;
                }
            }
            const [res] = await conn.execute(`INSERT INTO customers (
          organization_id, customer_code, customer_number, customer_type, name, contact_person, email, phone, alternate_phone,
          billing_address, delivery_address, city, state, state_code, country, pincode,
          gstin, pan, notes, is_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
                organizationId,
                code,
                customerNumber,
                data.customer_type || 'BUSINESS',
                data.name.trim(),
                data.contact_person || null,
                data.email?.trim() || null,
                data.phone.trim(),
                data.alternate_phone || null,
                data.billing_address.trim(),
                data.delivery_address || null,
                data.city || 'Dombivli',
                data.state || 'Maharashtra',
                data.state_code || '27',
                data.country || 'India',
                data.pincode || null,
                data.gstin || null,
                data.pan || null,
                data.notes || null,
                data.is_active !== undefined ? data.is_active : true,
            ]);
            return res.insertId;
        });
        return this.getById(customerId, organizationId);
    }
    static async update(id, data, organizationId = 1) {
        await this.getById(id, organizationId);
        const fields = [
            'customer_type',
            'name',
            'contact_person',
            'email',
            'phone',
            'alternate_phone',
            'billing_address',
            'delivery_address',
            'city',
            'state',
            'state_code',
            'country',
            'pincode',
            'gstin',
            'pan',
            'notes',
            'is_active',
        ];
        const updates = [];
        const values = [];
        for (const f of fields) {
            if (data[f] !== undefined) {
                updates.push(`${f} = ?`);
                values.push(data[f]);
            }
        }
        if (updates.length > 0) {
            values.push(id, organizationId);
            await (0, database_1.query)(`UPDATE customers SET ${updates.join(', ')} WHERE id = ? AND organization_id = ?`, values);
        }
        return this.getById(id, organizationId);
    }
    static async toggleStatus(id, isActive, organizationId = 1) {
        await this.getById(id, organizationId);
        await (0, database_1.query)('UPDATE customers SET is_active = ? WHERE id = ? AND organization_id = ?', [
            isActive,
            id,
            organizationId,
        ]);
        return { id, is_active: isActive };
    }
    static async getProfile(id, organizationId = 1, role = 'ADMIN', options = {}) {
        const customers = await (0, database_1.query)('SELECT * FROM customers WHERE id = ? AND organization_id = ?', [id, organizationId]);
        if (customers.length === 0) {
            throw { statusCode: 404, isOperational: true, message: 'Customer not found' };
        }
        const customer = customers[0];
        const emails = await (0, database_1.query)('SELECT * FROM customer_emails WHERE customer_id = ? AND organization_id = ? ORDER BY id ASC', [id, organizationId]);
        const canViewFinancials = role === 'ADMIN' || role === 'ACCOUNTS';
        const qPage = Math.max(1, options.qPage || 1);
        const qLimit = Math.min(100, Math.max(1, options.qLimit || 20));
        const qOffset = (qPage - 1) * qLimit;
        const qStatsRows = await (0, database_1.query)(`SELECT
        COUNT(*) AS total_quotations,
        COALESCE(SUM(CASE WHEN status != 'CANCELLED' THEN grand_total ELSE 0 END), 0) AS total_quotation_value,
        SUM(CASE WHEN status = 'CONVERTED' THEN 1 ELSE 0 END) AS converted_quotations_count
       FROM quotations
       WHERE customer_id = ? AND organization_id = ?`, [id, organizationId]);
        const qStats = qStatsRows[0] || {
            total_quotations: 0,
            total_quotation_value: 0,
            converted_quotations_count: 0,
        };
        const totalQuotations = Number(qStats.total_quotations || 0);
        const convertedCount = Number(qStats.converted_quotations_count || 0);
        const conversionRate = totalQuotations > 0 ? Math.round((convertedCount / totalQuotations) * 1000) / 10 : 0;
        const quotationsRows = await (0, database_1.query)(`SELECT
        q.id, q.quotation_number, q.created_at AS quotation_date, q.mode, q.status, q.grand_total,
        ${canViewFinancials ? 'inv.id AS linked_invoice_id, inv.invoice_number AS linked_invoice_number' : 'NULL AS linked_invoice_id, NULL AS linked_invoice_number'}
       FROM quotations q
       ${canViewFinancials ? 'LEFT JOIN invoices inv ON inv.quotation_id = q.id AND inv.organization_id = q.organization_id' : ''}
       WHERE q.customer_id = ? AND q.organization_id = ?
       ORDER BY q.created_at DESC, q.id DESC
       LIMIT ? OFFSET ?`, [id, organizationId, qLimit, qOffset]);
        const result = {
            customer: { ...customer, emails },
            canViewFinancials,
            summary: {
                total_quotations: totalQuotations,
                total_quotation_value: Number(qStats.total_quotation_value || 0),
                converted_quotations_count: convertedCount,
                conversion_rate: conversionRate,
            },
            quotations: {
                items: quotationsRows,
                total: totalQuotations,
                page: qPage,
                limit: qLimit,
            },
            invoices: null,
            payments: null,
        };
        if (canViewFinancials) {
            const iPage = Math.max(1, options.iPage || 1);
            const iLimit = Math.min(100, Math.max(1, options.iLimit || 20));
            const iOffset = (iPage - 1) * iLimit;
            const pPage = Math.max(1, options.pPage || 1);
            const pLimit = Math.min(100, Math.max(1, options.pLimit || 20));
            const pOffset = (pPage - 1) * pLimit;
            const iStatsRows = await (0, database_1.query)(`SELECT
          COUNT(*) AS total_invoices,
          COALESCE(SUM(CASE WHEN status != 'CANCELLED' THEN grand_total ELSE 0 END), 0) AS total_invoiced_value,
          COALESCE(SUM(CASE WHEN status != 'CANCELLED' THEN paid_amount ELSE 0 END), 0) AS total_amount_received,
          COALESCE(SUM(CASE WHEN status != 'CANCELLED' THEN balance_due ELSE 0 END), 0) AS total_outstanding_balance,
          COALESCE(SUM(CASE WHEN status != 'CANCELLED' AND payment_status != 'PAID' AND due_date IS NOT NULL AND due_date < CURDATE() THEN balance_due ELSE 0 END), 0) AS overdue_receivables,
          SUM(CASE WHEN status != 'CANCELLED' AND payment_status = 'PAID' THEN 1 ELSE 0 END) AS paid_invoices_count,
          SUM(CASE WHEN status != 'CANCELLED' AND payment_status = 'PARTIALLY_PAID' THEN 1 ELSE 0 END) AS partially_paid_invoices_count,
          SUM(CASE WHEN status != 'CANCELLED' AND payment_status = 'UNPAID' THEN 1 ELSE 0 END) AS unpaid_invoices_count,
          SUM(CASE WHEN status != 'CANCELLED' AND payment_status != 'PAID' AND due_date IS NOT NULL AND due_date < CURDATE() THEN 1 ELSE 0 END) AS overdue_invoices_count
         FROM invoices
         WHERE customer_id = ? AND organization_id = ?`, [id, organizationId]);
            const iStats = iStatsRows[0] || {};
            const invoicesRows = await (0, database_1.query)(`SELECT
          i.id, i.invoice_number, i.issue_date, i.due_date, i.status, i.payment_status,
          i.grand_total, i.paid_amount, i.balance_due,
          q.quotation_number AS source_quotation_number
         FROM invoices i
         LEFT JOIN quotations q ON q.id = i.quotation_id AND q.organization_id = i.organization_id
         WHERE i.customer_id = ? AND i.organization_id = ?
         ORDER BY i.issue_date DESC, i.id DESC
         LIMIT ? OFFSET ?`, [id, organizationId, iLimit, iOffset]);
            const pCountRows = await (0, database_1.query)(`SELECT COUNT(*) AS total_payments
         FROM payments p
         INNER JOIN invoices i ON i.id = p.invoice_id AND i.organization_id = p.organization_id
         WHERE i.customer_id = ? AND p.organization_id = ?`, [id, organizationId]);
            const totalPayments = Number(pCountRows[0]?.total_payments || 0);
            const paymentsRows = await (0, database_1.query)(`SELECT
          p.id, p.payment_number, p.payment_date, p.amount, p.payment_method AS payment_mode, p.reference_number,
          p.status, i.id AS invoice_id, i.invoice_number, NULL AS recorded_by_name
         FROM payments p
         INNER JOIN invoices i ON i.id = p.invoice_id AND i.organization_id = p.organization_id
         WHERE i.customer_id = ? AND p.organization_id = ?
         ORDER BY p.payment_date DESC, p.id DESC
         LIMIT ? OFFSET ?`, [id, organizationId, pLimit, pOffset]);
            const totalInvoices = Number(iStats.total_invoices || 0);
            const unpaidCount = Number(iStats.unpaid_invoices_count || 0);
            const partialCount = Number(iStats.partially_paid_invoices_count || 0);
            result.summary = {
                ...result.summary,
                total_invoices: totalInvoices,
                total_invoiced_value: Number(iStats.total_invoiced_value || 0),
                total_amount_received: Number(iStats.total_amount_received || 0),
                total_outstanding_balance: Number(iStats.total_outstanding_balance || 0),
                overdue_receivables: Number(iStats.overdue_receivables || 0),
                pending_payments_count: unpaidCount + partialCount,
                paid_invoices_count: Number(iStats.paid_invoices_count || 0),
                partially_paid_invoices_count: partialCount,
                unpaid_invoices_count: unpaidCount,
                overdue_invoices_count: Number(iStats.overdue_invoices_count || 0),
            };
            result.invoices = {
                items: invoicesRows,
                total: totalInvoices,
                page: iPage,
                limit: iLimit,
            };
            result.payments = {
                items: paymentsRows,
                total: totalPayments,
                page: pPage,
                limit: pLimit,
            };
        }
        return result;
    }
}
exports.CustomerService = CustomerService;
