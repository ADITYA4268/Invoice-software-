"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PaymentService = exports.PRIVATE_ATTACHMENT_DIR = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const database_1 = require("../../config/database");
const numbering_1 = require("../../utils/numbering");
const company_service_1 = require("../company/company.service");
const email_service_1 = require("../emails/email.service");
exports.PRIVATE_ATTACHMENT_DIR = path_1.default.resolve(__dirname, '../../../private_uploads/payment_attachments');
const ALLOWED_PAYMENT_METHODS = ['BANK_TRANSFER', 'UPI', 'CASH', 'CHEQUE', 'CARD', 'OTHER'];
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
function parseSnapshot(raw) {
    if (!raw)
        return null;
    if (typeof raw === 'object')
        return raw;
    if (typeof raw === 'string') {
        try {
            const parsed = JSON.parse(raw);
            return parsed && typeof parsed === 'object' ? parsed : null;
        }
        catch {
            return null;
        }
    }
    return null;
}
class PaymentService {
    static async list(params, organizationId = 1) {
        const page = Math.max(1, Number(params.page) || 1);
        const limit = Math.max(1, Math.min(100, Number(params.limit) || 20));
        const offset = (page - 1) * limit;
        const conditions = ['p.organization_id = ?'];
        const values = [organizationId];
        if (params.invoiceId) {
            conditions.push('p.invoice_id = ?');
            values.push(params.invoiceId);
        }
        if (params.search) {
            conditions.push('(p.payment_number LIKE ? OR p.reference_number LIKE ? OR i.invoice_number LIKE ? OR c.name LIKE ?)');
            const pat = `%${params.search}%`;
            values.push(pat, pat, pat, pat);
        }
        const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
        const countRows = await (0, database_1.query)(`SELECT COUNT(*) as total
       FROM payments p
       JOIN invoices i ON p.invoice_id = i.id
       JOIN customers c ON i.customer_id = c.id
       ${where}`, values);
        const total = Number(countRows[0]?.total || 0);
        const rows = await (0, database_1.query)(`SELECT p.*, p.reference_number AS transaction_reference,
              i.invoice_number, i.customer_id, i.payment_status AS invoice_payment_status,
              c.name AS customer_name,
              u.name AS recorded_by_name,
              ru.name AS reversed_by_name
       FROM payments p
       JOIN invoices i ON p.invoice_id = i.id
       JOIN customers c ON i.customer_id = c.id
       LEFT JOIN users u ON p.recorded_by_id = u.id
       LEFT JOIN users ru ON p.reversed_by_id = ru.id
       ${where}
       ORDER BY p.payment_date DESC, p.id DESC
       LIMIT ? OFFSET ?`, [...values, limit, offset]);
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
    static async getById(paymentId, organizationId = 1) {
        if (!Number.isInteger(paymentId) || paymentId <= 0) {
            throw { statusCode: 400, isOperational: true, message: 'Valid payment ID is required.' };
        }
        const rows = await (0, database_1.query)(`SELECT p.*, p.reference_number AS transaction_reference,
              i.invoice_number, i.invoice_type, i.issue_date AS invoice_issue_date,
              i.due_date AS invoice_due_date, i.currency AS invoice_currency,
              i.grand_total AS invoice_grand_total, i.paid_amount AS invoice_paid_amount,
              i.balance_due AS invoice_balance_due, i.payment_status AS invoice_payment_status,
              i.status AS invoice_status, i.customer_id,
              c.name AS customer_name, c.contact_person AS customer_contact_person,
              c.billing_address AS customer_address, c.city AS customer_city,
              c.state AS customer_state, c.pincode AS customer_pincode, c.country AS customer_country,
              c.phone AS customer_phone, c.email AS customer_email, c.gstin AS customer_gstin,
              u.name AS recorded_by_name,
              ru.name AS reversed_by_name
       FROM payments p
       JOIN invoices i ON p.invoice_id = i.id
       JOIN customers c ON i.customer_id = c.id
       LEFT JOIN users u ON p.recorded_by_id = u.id
       LEFT JOIN users ru ON p.reversed_by_id = ru.id
       WHERE p.id = ? AND p.organization_id = ?`, [paymentId, organizationId]);
        if (rows.length === 0) {
            throw { statusCode: 404, isOperational: true, message: 'Payment record not found.' };
        }
        const attachments = await (0, database_1.query)('SELECT id, original_name, mime_type, file_size, created_at FROM payment_attachments WHERE payment_id = ? AND organization_id = ?', [paymentId, organizationId]);
        return { ...rows[0], attachments };
    }
    static async getReceiptData(paymentId, organizationId = 1) {
        if (!Number.isInteger(paymentId) || paymentId <= 0) {
            throw { statusCode: 400, isOperational: true, message: 'Valid payment ID is required.' };
        }
        const rows = await (0, database_1.query)(`SELECT p.*, p.reference_number AS transaction_reference,
              i.id AS inv_id, i.invoice_number, i.invoice_type, i.issue_date AS invoice_issue_date,
              i.due_date AS invoice_due_date, i.currency AS invoice_currency,
              i.grand_total AS invoice_grand_total, i.paid_amount AS invoice_paid_amount,
              i.balance_due AS invoice_balance_due, i.payment_status AS invoice_payment_status,
              i.status AS invoice_status, i.customer_id,
              i.customer_snapshot, i.company_snapshot,
              c.name AS cust_name, c.contact_person AS cust_contact_person,
              c.billing_address AS cust_billing_address, c.city AS cust_city,
              c.state AS cust_state, c.pincode AS cust_pincode, c.country AS cust_country,
              c.phone AS cust_phone, c.email AS cust_email, c.gstin AS cust_gstin,
              u.name AS recorded_by_name,
              ru.name AS reversed_by_name
       FROM payments p
       JOIN invoices i ON p.invoice_id = i.id
       JOIN customers c ON i.customer_id = c.id
       LEFT JOIN users u ON p.recorded_by_id = u.id
       LEFT JOIN users ru ON p.reversed_by_id = ru.id
       WHERE p.id = ? AND p.organization_id = ?`, [paymentId, organizationId]);
        if (rows.length === 0) {
            throw { statusCode: 404, isOperational: true, message: 'Payment record not found.' };
        }
        const row = rows[0];
        const companySnapshot = parseSnapshot(row.company_snapshot);
        const customerSnapshot = parseSnapshot(row.customer_snapshot);
        const company = companySnapshot || (await company_service_1.CompanyService.getProfile(organizationId));
        const customer = customerSnapshot || {
            id: row.customer_id,
            name: row.cust_name,
            contact_person: row.cust_contact_person,
            billing_address: row.cust_billing_address,
            city: row.cust_city,
            state: row.cust_state,
            pincode: row.cust_pincode,
            country: row.cust_country,
            phone: row.cust_phone,
            email: row.cust_email,
            gstin: row.cust_gstin,
        };
        const payment = {
            id: row.id,
            invoice_id: row.invoice_id,
            payment_number: row.payment_number,
            payment_date: row.payment_date,
            amount: Number(row.amount),
            payment_method: row.payment_method,
            reference_number: row.reference_number,
            transaction_reference: row.reference_number,
            notes: row.notes,
            invoice_total_snapshot: row.invoice_total_snapshot !== null && row.invoice_total_snapshot !== undefined
                ? Number(row.invoice_total_snapshot)
                : null,
            paid_before_snapshot: row.paid_before_snapshot !== null && row.paid_before_snapshot !== undefined
                ? Number(row.paid_before_snapshot)
                : null,
            paid_after_snapshot: row.paid_after_snapshot !== null && row.paid_after_snapshot !== undefined
                ? Number(row.paid_after_snapshot)
                : null,
            balance_before_snapshot: row.balance_before_snapshot !== null && row.balance_before_snapshot !== undefined
                ? Number(row.balance_before_snapshot)
                : null,
            balance_after_snapshot: row.balance_after_snapshot !== null && row.balance_after_snapshot !== undefined
                ? Number(row.balance_after_snapshot)
                : null,
            status: row.status,
            recorded_by_id: row.recorded_by_id,
            recorded_by_name: row.recorded_by_name,
            reversed_by_id: row.reversed_by_id,
            reversed_by_name: row.reversed_by_name,
            reversed_at: row.reversed_at,
            reversal_reason: row.reversal_reason,
            created_at: row.created_at,
        };
        const invoice = {
            id: row.inv_id,
            invoice_number: row.invoice_number,
            invoice_type: row.invoice_type,
            issue_date: row.invoice_issue_date,
            due_date: row.invoice_due_date,
            currency: row.invoice_currency || 'INR',
            grand_total: Number(row.invoice_grand_total),
            paid_amount: Number(row.invoice_paid_amount),
            balance_due: Number(row.invoice_balance_due),
            payment_status: row.invoice_payment_status,
            status: row.invoice_status,
        };
        return { payment, invoice, customer, company };
    }
    static async recordPayment(data, organizationId = 1) {
        const invoiceId = Number(data.invoice_id);
        if (!Number.isInteger(invoiceId) || invoiceId <= 0) {
            throw { statusCode: 400, isOperational: true, message: 'Valid invoice ID is required.' };
        }
        const amount = round2(Number(data.amount));
        if (!Number.isFinite(amount) || amount <= 0) {
            throw { statusCode: 400, isOperational: true, message: 'Payment amount must be greater than 0.' };
        }
        const bankCharges = round2(Math.max(0, Number(data.bank_charges || 0)));
        const tdsDeducted = Boolean(data.tds_deducted);
        const tdsAmount = tdsDeducted ? round2(Math.max(0, Number(data.tds_amount || 0))) : 0;
        const tdsDetails = tdsDeducted && data.tds_details ? String(data.tds_details).trim() : null;
        const rawMethod = (data.payment_method || 'BANK_TRANSFER').toString().trim().toUpperCase();
        if (!ALLOWED_PAYMENT_METHODS.includes(rawMethod)) {
            throw { statusCode: 400, isOperational: true, message: 'Unsupported payment method.' };
        }
        const paymentMethod = rawMethod;
        const paymentDateObj = data.payment_date ? new Date(data.payment_date) : new Date();
        if (isNaN(paymentDateObj.getTime())) {
            throw { statusCode: 400, isOperational: true, message: 'Invalid payment date.' };
        }
        const pDate = paymentDateObj.toISOString().split('T')[0];
        const refNumber = (data.reference_number ?? data.transaction_reference ?? '').toString().trim() || null;
        const notesText = data.notes !== undefined && data.notes !== null ? String(data.notes).trim() || null : null;
        const committedPayment = await (0, database_1.withTransaction)(async (conn) => {
            // 1. Lock invoice row FOR UPDATE scoped to organization
            const [invRows] = await conn.execute('SELECT * FROM invoices WHERE id = ? AND organization_id = ? FOR UPDATE', [invoiceId, organizationId]);
            if (invRows.length === 0) {
                throw { statusCode: 404, isOperational: true, message: 'Invoice not found.' };
            }
            const invoice = invRows[0];
            if (invoice.status === 'CANCELLED') {
                throw { statusCode: 400, isOperational: true, message: 'Cannot record payment for a cancelled invoice.' };
            }
            const invoiceTotalSnapshot = round2(Number(invoice.grand_total));
            const paidBeforeSnapshot = round2(Number(invoice.paid_amount));
            const currentBalance = Math.max(0, round2(Number(invoice.balance_due)));
            if (currentBalance <= 0) {
                throw {
                    statusCode: 400,
                    isOperational: true,
                    message: 'This invoice is already fully paid.',
                };
            }
            if (amount > currentBalance + 0.01) {
                throw {
                    statusCode: 400,
                    isOperational: true,
                    message: `Payment amount (₹${amount.toFixed(2)}) exceeds outstanding balance (₹${currentBalance.toFixed(2)}).`,
                };
            }
            // 2. Generate atomic sequential payment/receipt number with row lock (org-scoped)
            const payNumber = await (0, numbering_1.generateNextDocumentNumber)(conn, 'PAYMENT', paymentDateObj, organizationId);
            // 3. Calculate immutable backend financial snapshots for this transaction
            const balanceBeforeSnapshot = currentBalance;
            const paidAfterSnapshot = Math.min(invoiceTotalSnapshot, round2(paidBeforeSnapshot + amount));
            const balanceAfterSnapshot = Math.max(0, round2(invoiceTotalSnapshot - paidAfterSnapshot));
            const newPaymentStatus = balanceAfterSnapshot <= 0 ? 'PAID' : 'PARTIALLY_PAID';
            // 4. Insert payment ledger entry with financial snapshots & TDS/bank charges
            const [payRes] = await conn.execute(`INSERT INTO payments (
          organization_id, invoice_id, payment_number, payment_date, amount,
          bank_charges, tds_deducted, tds_amount, tds_details,
          payment_method, reference_number, notes,
          invoice_total_snapshot, paid_before_snapshot, paid_after_snapshot,
          balance_before_snapshot, balance_after_snapshot,
          status, recorded_by_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'RECORDED', ?)`, [
                organizationId,
                invoiceId,
                payNumber,
                pDate,
                amount,
                bankCharges,
                tdsDeducted ? 1 : 0,
                tdsAmount,
                tdsDetails,
                paymentMethod,
                refNumber,
                notesText,
                invoiceTotalSnapshot,
                paidBeforeSnapshot,
                paidAfterSnapshot,
                balanceBeforeSnapshot,
                balanceAfterSnapshot,
                data.userId,
            ]);
            // 5. Update invoice paid_amount and balance_due
            await conn.execute('UPDATE invoices SET paid_amount = ?, balance_due = ?, payment_status = ? WHERE id = ? AND organization_id = ?', [paidAfterSnapshot, balanceAfterSnapshot, newPaymentStatus, invoiceId, organizationId]);
            // If converting a payment draft, link attachments and mark draft converted
            if (data.draft_id) {
                await conn.execute("UPDATE payment_drafts SET status = 'CONVERTED', converted_payment_id = ? WHERE id = ? AND organization_id = ?", [payRes.insertId, data.draft_id, organizationId]);
                await conn.execute('UPDATE payment_attachments SET payment_id = ? WHERE payment_draft_id = ? AND organization_id = ?', [payRes.insertId, data.draft_id, organizationId]);
            }
            // If invoice is now PAID, disable future automatic reminders inside transaction
            if (balanceAfterSnapshot <= 0) {
                await conn.execute('UPDATE invoice_reminder_schedules SET is_enabled = FALSE, next_reminder_at = NULL WHERE invoice_id = ? AND organization_id = ?', [invoiceId, organizationId]);
            }
            // 6. Audit log
            await conn.execute(`INSERT INTO audit_logs (organization_id, user_id, action, entity_type, entity_id, new_values)
         VALUES (?, ?, 'RECORD_PAYMENT', 'INVOICE', ?, ?)`, [
                organizationId,
                data.userId,
                invoiceId,
                JSON.stringify({
                    payment_id: payRes.insertId,
                    payment_number: payNumber,
                    amount,
                    bank_charges: bankCharges,
                    tds_deducted: tdsDeducted,
                    tds_amount: tdsAmount,
                    newBalance: balanceAfterSnapshot,
                }),
            ]);
            return {
                id: payRes.insertId,
                paymentId: payRes.insertId,
                paymentNumber: payNumber,
                invoiceId,
                invoice_id: invoiceId,
                invoice_number: invoice.invoice_number,
                payment_number: payNumber,
                payment_date: pDate,
                amount,
                bank_charges: bankCharges,
                tds_deducted: tdsDeducted,
                tds_amount: tdsAmount,
                tds_details: tdsDetails,
                payment_method: paymentMethod,
                reference_number: refNumber,
                transaction_reference: refNumber,
                notes: notesText,
                invoice_total_snapshot: invoiceTotalSnapshot,
                paid_before_snapshot: paidBeforeSnapshot,
                paid_after_snapshot: paidAfterSnapshot,
                balance_before_snapshot: balanceBeforeSnapshot,
                balance_after_snapshot: balanceAfterSnapshot,
                invoice_payment_status: newPaymentStatus,
                status: 'RECORDED',
            };
        });
        // 7. Trigger thank-you email asynchronously AFTER payment transaction commits so saving is instant
        if (data.send_thank_you !== false) {
            email_service_1.EmailService.sendPaymentThankYouEmail({
                payment: committedPayment,
                organizationId,
                userId: data.userId,
                recipientEmails: data.recipient_emails,
            }).catch((err) => {
                console.error('[PaymentService] Background thank-you email error:', err?.message || err);
            });
        }
        return committedPayment;
    }
    // ==================== PAYMENT DRAFTS ====================
    static async listDraftsForInvoice(invoiceId, organizationId = 1) {
        const drafts = await (0, database_1.query)(`SELECT * FROM payment_drafts WHERE invoice_id = ? AND organization_id = ? AND status = 'DRAFT' ORDER BY id DESC`, [invoiceId, organizationId]);
        for (const d of drafts) {
            d.attachments = await (0, database_1.query)('SELECT id, original_name, mime_type, file_size, created_at FROM payment_attachments WHERE payment_draft_id = ? AND organization_id = ?', [d.id, organizationId]);
        }
        return drafts;
    }
    static async saveDraft(data, organizationId = 1) {
        const invRows = await (0, database_1.query)('SELECT id FROM invoices WHERE id = ? AND organization_id = ? LIMIT 1', [data.invoice_id, organizationId]);
        if (invRows.length === 0) {
            throw { statusCode: 404, isOperational: true, message: 'Invoice not found.' };
        }
        const pDate = (data.payment_date || new Date().toISOString().split('T')[0]).substring(0, 10);
        const ref = (data.reference_number ?? data.transaction_reference ?? '').trim() || null;
        const rawMethod = (data.payment_method || 'BANK_TRANSFER').toString().trim().toUpperCase();
        const method = ALLOWED_PAYMENT_METHODS.includes(rawMethod) ? rawMethod : 'BANK_TRANSFER';
        if (data.id) {
            await (0, database_1.query)(`UPDATE payment_drafts
         SET amount = ?, payment_date = ?, payment_method = ?, reference_number = ?,
             bank_charges = ?, tds_deducted = ?, tds_amount = ?, tds_details = ?,
             notes = ?, send_thank_you = ?, recipient_emails_json = ?
         WHERE id = ? AND organization_id = ? AND status = 'DRAFT'`, [
                round2(Number(data.amount || 0)),
                pDate,
                method,
                ref,
                round2(Number(data.bank_charges || 0)),
                data.tds_deducted ? 1 : 0,
                data.tds_deducted ? round2(Number(data.tds_amount || 0)) : 0,
                data.tds_details || null,
                data.notes || null,
                data.send_thank_you !== false ? 1 : 0,
                JSON.stringify(data.recipient_emails || []),
                data.id,
                organizationId,
            ]);
            const rows = await (0, database_1.query)('SELECT * FROM payment_drafts WHERE id = ?', [data.id]);
            return rows[0];
        }
        const res = await (0, database_1.query)(`INSERT INTO payment_drafts
       (organization_id, invoice_id, amount, payment_date, payment_method, reference_number,
        bank_charges, tds_deducted, tds_amount, tds_details, notes, send_thank_you, recipient_emails_json, created_by_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
            organizationId,
            data.invoice_id,
            round2(Number(data.amount || 0)),
            pDate,
            method,
            ref,
            round2(Number(data.bank_charges || 0)),
            data.tds_deducted ? 1 : 0,
            data.tds_deducted ? round2(Number(data.tds_amount || 0)) : 0,
            data.tds_details || null,
            data.notes || null,
            data.send_thank_you !== false ? 1 : 0,
            JSON.stringify(data.recipient_emails || []),
            data.userId,
        ]);
        const rows = await (0, database_1.query)('SELECT * FROM payment_drafts WHERE id = ?', [res.insertId]);
        return rows[0];
    }
    // ==================== SECURE PAYMENT ATTACHMENTS ====================
    static async saveAttachments(params) {
        if (!params.paymentId && !params.paymentDraftId) {
            throw { statusCode: 400, isOperational: true, message: 'paymentId or paymentDraftId is required.' };
        }
        if (!params.files || params.files.length === 0)
            return [];
        // Enforce max 3 attachments per payment/draft
        const existingRows = await (0, database_1.query)(params.paymentId
            ? 'SELECT COUNT(*) as cnt FROM payment_attachments WHERE payment_id = ? AND organization_id = ?'
            : 'SELECT COUNT(*) as cnt FROM payment_attachments WHERE payment_draft_id = ? AND organization_id = ?', [params.paymentId || params.paymentDraftId, params.organizationId]);
        const existingCount = Number(existingRows[0]?.cnt || 0);
        if (existingCount + params.files.length > 3) {
            for (const f of params.files) {
                if (f.path && fs_1.default.existsSync(f.path))
                    fs_1.default.unlinkSync(f.path);
            }
            throw { statusCode: 400, isOperational: true, message: 'Maximum 3 attachments allowed per payment.' };
        }
        const saved = [];
        for (const f of params.files) {
            const res = await (0, database_1.query)(`INSERT INTO payment_attachments
         (organization_id, payment_id, payment_draft_id, original_name, stored_name, mime_type, file_size, storage_path, uploaded_by_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
                params.organizationId,
                params.paymentId || null,
                params.paymentDraftId || null,
                f.originalname,
                f.filename,
                f.mimetype,
                f.size,
                f.path,
                params.userId,
            ]);
            saved.push({
                id: res.insertId,
                original_name: f.originalname,
                mime_type: f.mimetype,
                file_size: f.size,
            });
        }
        return saved;
    }
    static async getAttachmentForDownload(attachmentId, organizationId) {
        const rows = await (0, database_1.query)('SELECT * FROM payment_attachments WHERE id = ? AND organization_id = ? LIMIT 1', [attachmentId, organizationId]);
        if (rows.length === 0) {
            throw { statusCode: 404, isOperational: true, message: 'Attachment not found.' };
        }
        return rows[0];
    }
    static async reversePayment(paymentId, reason, userId, organizationId = 1) {
        return (0, database_1.withTransaction)(async (conn) => {
            const [payRows] = await conn.execute('SELECT * FROM payments WHERE id = ? AND organization_id = ? FOR UPDATE', [paymentId, organizationId]);
            if (payRows.length === 0) {
                throw { statusCode: 404, isOperational: true, message: 'Payment record not found.' };
            }
            const payment = payRows[0];
            if (payment.status === 'REVERSED') {
                throw { statusCode: 400, isOperational: true, message: 'This payment has already been reversed.' };
            }
            const [invRows] = await conn.execute('SELECT * FROM invoices WHERE id = ? AND organization_id = ? FOR UPDATE', [payment.invoice_id, organizationId]);
            const invoice = invRows[0];
            // Mark payment reversed
            await conn.execute("UPDATE payments SET status = 'REVERSED', reversed_by_id = ?, reversed_at = NOW(), reversal_reason = ? WHERE id = ? AND organization_id = ?", [userId, reason || 'Payment reversed', paymentId, organizationId]);
            // Restore invoice balance
            const reversedAmount = Number(payment.amount);
            const newPaid = Math.max(0, round2(Number(invoice.paid_amount) - reversedAmount));
            const newBalance = Math.min(Number(invoice.grand_total), round2(Number(invoice.grand_total) - newPaid));
            const newPaymentStatus = newPaid === 0 ? 'UNPAID' : newBalance <= 0 ? 'PAID' : 'PARTIALLY_PAID';
            await conn.execute('UPDATE invoices SET paid_amount = ?, balance_due = ?, payment_status = ? WHERE id = ? AND organization_id = ?', [newPaid, newBalance, newPaymentStatus, invoice.id, organizationId]);
            await conn.execute(`INSERT INTO audit_logs (organization_id, user_id, action, entity_type, entity_id, new_values)
         VALUES (?, ?, 'REVERSE_PAYMENT', 'PAYMENT', ?, ?)`, [organizationId, userId, paymentId, JSON.stringify({ reason, reversedAmount, newBalance })]);
            return { success: true, paymentId, newBalance, newPaymentStatus };
        });
    }
}
exports.PaymentService = PaymentService;
