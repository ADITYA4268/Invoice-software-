"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportService = void 0;
const database_1 = require("../../config/database");
const date_filter_1 = require("../../utils/date-filter");
const round2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
class ReportService {
    static async getQuotationRegister(startDate, endDate, organizationId = 1) {
        const conditions = ['q.organization_id = ?'];
        const values = [organizationId];
        if (startDate) {
            conditions.push('q.document_date >= ?');
            values.push(startDate);
        }
        if (endDate) {
            conditions.push('q.document_date <= ?');
            values.push(endDate);
        }
        const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
        return (0, database_1.query)(`SELECT q.id, q.quotation_number, q.document_date, q.quotation_title, q.subject,
              q.subtotal, q.discount_amount, q.tax_amount, q.grand_total, q.status,
              c.name as customer_name, c.customer_code
       FROM quotations q
       JOIN customers c ON q.customer_id = c.id
       ${where}
       ORDER BY q.document_date DESC, q.id DESC`, values);
    }
    static async getInvoiceRegister(startDate, endDate, organizationId = 1) {
        const conditions = ['i.organization_id = ?'];
        const values = [organizationId];
        if (startDate) {
            conditions.push('i.issue_date >= ?');
            values.push(startDate);
        }
        if (endDate) {
            conditions.push('i.issue_date <= ?');
            values.push(endDate);
        }
        const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
        return (0, database_1.query)(`SELECT i.id, i.invoice_number, i.invoice_type, i.issue_date, i.due_date,
              i.subtotal, i.discount_amount, i.taxable_amount, i.cgst_amount, i.sgst_amount, i.igst_amount,
              i.total_tax_amount, i.additional_charges, i.round_off, i.grand_total,
              i.paid_amount, i.balance_due, i.payment_status, i.status,
              c.name as customer_name, c.customer_code, c.gstin as customer_gstin
       FROM invoices i
       JOIN customers c ON i.customer_id = c.id
       ${where}
       ORDER BY i.issue_date DESC, i.id DESC`, values);
    }
    static async getCustomerWiseSummary(organizationId = 1) {
        return (0, database_1.query)(`SELECT c.id, c.customer_code, c.name as customer_name, c.phone, c.city,
              COUNT(DISTINCT q.id) as total_quotations,
              COUNT(DISTINCT i.id) as total_invoices,
              IFNULL(SUM(i.grand_total), 0) as total_invoiced,
              IFNULL(SUM(i.paid_amount), 0) as total_paid,
              IFNULL(SUM(i.balance_due), 0) as total_balance_due
       FROM customers c
       LEFT JOIN quotations q ON c.id = q.customer_id AND q.organization_id = c.organization_id
       LEFT JOIN invoices i ON c.id = i.customer_id AND i.organization_id = c.organization_id
       WHERE c.organization_id = ?
       GROUP BY c.id
       ORDER BY total_invoiced DESC`, [organizationId]);
    }
    static async getPaymentRegister(startDate, endDate, organizationId = 1) {
        const conditions = ['p.organization_id = ?'];
        const values = [organizationId];
        if (startDate) {
            conditions.push('p.payment_date >= ?');
            values.push(startDate);
        }
        if (endDate) {
            conditions.push('p.payment_date <= ?');
            values.push(endDate);
        }
        const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
        return (0, database_1.query)(`SELECT p.id, p.payment_number, p.payment_date, p.amount, p.payment_method,
              p.reference_number, p.status,
              i.invoice_number, c.name as customer_name, u.name as recorded_by_name
       FROM payments p
       JOIN invoices i ON p.invoice_id = i.id
       JOIN customers c ON i.customer_id = c.id
       LEFT JOIN users u ON p.recorded_by_id = u.id
       ${where}
       ORDER BY p.payment_date DESC, p.id DESC`, values);
    }
    static async getOutstandingReport(organizationId = 1) {
        return (0, database_1.query)(`SELECT i.id, i.invoice_number, i.issue_date, i.due_date, i.grand_total,
              i.paid_amount, i.balance_due, i.payment_status,
              DATEDIFF(CURDATE(), i.due_date) as days_overdue,
              c.name as customer_name, c.phone as customer_phone
       FROM invoices i
       JOIN customers c ON i.customer_id = c.id
       WHERE i.organization_id = ? AND i.balance_due > 0 AND i.status != 'CANCELLED'
       ORDER BY i.due_date ASC`, [organizationId]);
    }
    static async getCustomerStatement(params) {
        const organizationId = params.organizationId || 1;
        const customerId = Number(params.customerId);
        if (!Number.isInteger(customerId) || customerId <= 0) {
            throw { statusCode: 400, isOperational: true, message: 'Please select a valid customer.' };
        }
        const custRows = await (0, database_1.query)(`SELECT id, customer_code, customer_type, name, contact_person, email, phone,
              alternate_phone, billing_address, city, state, state_code, country,
              pincode, gstin, pan, is_active
       FROM customers
       WHERE id = ? AND organization_id = ?`, [customerId, organizationId]);
        if (custRows.length === 0) {
            throw { statusCode: 404, isOperational: true, message: 'Customer not found.' };
        }
        const customer = custRows[0];
        const period = (0, date_filter_1.resolveDateFilter)({
            dateMode: params.dateMode,
            exactDate: params.exactDate,
            month: params.month,
            year: params.year,
            startDate: params.startDate,
            endDate: params.endDate,
        });
        const quoteConditions = ['q.customer_id = ?'];
        const quoteValues = [customerId];
        if (period.startDate) {
            quoteConditions.push('q.document_date >= ?');
            quoteValues.push(period.startDate);
        }
        if (period.endDate) {
            quoteConditions.push('q.document_date <= ?');
            quoteValues.push(period.endDate);
        }
        const quotations = await (0, database_1.query)(`SELECT q.id, q.quotation_number, q.document_date, q.valid_until, q.quotation_title,
              q.subject, q.mode, q.subtotal, q.discount_amount, q.taxable_amount,
              q.tax_amount, q.grand_total, q.currency, q.status,
              c.name AS customer_name
       FROM quotations q
       JOIN customers c ON q.customer_id = c.id
       WHERE ${quoteConditions.join(' AND ')}
       ORDER BY q.document_date DESC, q.id DESC`, quoteValues);
        const invConditions = ['i.customer_id = ?'];
        const invValues = [customerId];
        if (period.startDate) {
            invConditions.push('i.issue_date >= ?');
            invValues.push(period.startDate);
        }
        if (period.endDate) {
            invConditions.push('i.issue_date <= ?');
            invValues.push(period.endDate);
        }
        const invoices = await (0, database_1.query)(`SELECT i.id, i.invoice_number, i.invoice_type, i.issue_date, i.due_date, i.po_number,
              i.quotation_id, q.quotation_number AS source_quotation_number,
              i.subtotal, i.discount_amount, i.taxable_amount,
              i.cgst_amount, i.sgst_amount, i.igst_amount, i.total_tax_amount,
              i.additional_charges, i.round_off, i.grand_total,
              i.paid_amount, i.balance_due, i.currency, i.payment_status, i.status,
              c.name AS customer_name
       FROM invoices i
       JOIN customers c ON i.customer_id = c.id
       LEFT JOIN quotations q ON i.quotation_id = q.id
       WHERE ${invConditions.join(' AND ')}
       ORDER BY i.issue_date DESC, i.id DESC`, invValues);
        const summary = {
            totalQuotations: quotations.length,
            totalQuotationSubtotal: round2(quotations.reduce((s, r) => s + Number(r.subtotal || 0), 0)),
            totalQuotationTax: round2(quotations.reduce((s, r) => s + Number(r.tax_amount || 0), 0)),
            totalQuotationAmount: round2(quotations.reduce((s, r) => s + Number(r.grand_total || 0), 0)),
            totalInvoices: invoices.length,
            totalInvoiceTaxable: round2(invoices.reduce((s, r) => s + Number(r.taxable_amount || 0), 0)),
            totalInvoiceTax: round2(invoices.reduce((s, r) => s + Number(r.total_tax_amount || 0), 0)),
            totalInvoiceAmount: round2(invoices.reduce((s, r) => s + Number(r.grand_total || 0), 0)),
            totalInvoicePaid: round2(invoices.reduce((s, r) => s + Number(r.paid_amount || 0), 0)),
            totalInvoiceBalance: round2(invoices.reduce((s, r) => s + Number(r.balance_due || 0), 0)),
        };
        return {
            customer,
            period,
            quotations,
            invoices,
            summary,
        };
    }
}
exports.ReportService = ReportService;
