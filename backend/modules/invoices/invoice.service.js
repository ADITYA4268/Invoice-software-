"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.InvoiceService = void 0;
const database_1 = require("../../config/database");
const numbering_1 = require("../../utils/numbering");
const invoice_calculator_1 = require("./invoice.calculator");
const company_service_1 = require("../company/company.service");
const customer_service_1 = require("../customers/customer.service");
const quotation_service_1 = require("../quotations/quotation.service");
const organization_service_1 = require("../organizations/organization.service");
class InvoiceService {
    static async list(params, organizationId = 1) {
        const page = Math.max(1, Number(params.page) || 1);
        const limit = Math.max(1, Math.min(100, Number(params.limit) || 20));
        const offset = (page - 1) * limit;
        const conditions = ['i.organization_id = ?'];
        const values = [organizationId];
        if (params.search) {
            conditions.push('(i.invoice_number LIKE ? OR c.name LIKE ? OR i.po_number LIKE ? OR q.quotation_number LIKE ?)');
            const p = `%${params.search}%`;
            values.push(p, p, p, p);
        }
        if (params.status) {
            conditions.push('i.status = ?');
            values.push(params.status);
        }
        if (params.paymentStatus) {
            conditions.push('i.payment_status = ?');
            values.push(params.paymentStatus);
        }
        if (params.customerId) {
            conditions.push('i.customer_id = ?');
            values.push(params.customerId);
        }
        if (params.startDate) {
            conditions.push('i.issue_date >= ?');
            values.push(params.startDate);
        }
        if (params.endDate) {
            conditions.push('i.issue_date <= ?');
            values.push(params.endDate);
        }
        const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
        const allowedSort = ['issue_date', 'due_date', 'invoice_number', 'grand_total', 'balance_due', 'payment_status', 'status'];
        const hasCustomSort = allowedSort.includes(params.sortBy || '');
        const sortBy = hasCustomSort ? `i.${params.sortBy}` : 'i.id';
        const sortOrder = params.sortOrder === 'ASC' ? 'ASC' : 'DESC';
        const orderClause = hasCustomSort
            ? `${sortBy} ${sortOrder}`
            : `CASE WHEN i.payment_status = 'PAID' THEN 1 ELSE 0 END ASC, i.id DESC`;
        const countRows = await (0, database_1.query)(`SELECT COUNT(*) as total 
       FROM invoices i 
       JOIN customers c ON i.customer_id = c.id 
       LEFT JOIN quotations q ON i.quotation_id = q.id 
       ${where}`, values);
        const total = Number(countRows[0]?.total || 0);
        const rows = await (0, database_1.query)(`SELECT i.*, c.name as customer_name, c.customer_code, c.customer_number, c.phone as customer_phone, c.email as customer_email,
              u.name as created_by_name,
              q.quotation_number as source_quotation_number, q.id as source_quotation_id
       FROM invoices i
       JOIN customers c ON i.customer_id = c.id
       LEFT JOIN users u ON i.created_by_id = u.id
       LEFT JOIN quotations q ON i.quotation_id = q.id
       ${where}
       ORDER BY ${orderClause}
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
    static async getById(id, organizationId = 1) {
        const rows = await (0, database_1.query)(`SELECT i.*, c.name as customer_name, c.customer_code, c.customer_number, c.phone as customer_phone, c.email as customer_email,
              c.billing_address as customer_address, c.city as customer_city, c.state as customer_state,
              c.gstin as customer_gstin, c.pan as customer_pan,
              u.name as created_by_name,
              q.quotation_number as source_quotation_number, q.id as source_quotation_id
       FROM invoices i
       JOIN customers c ON i.customer_id = c.id
       LEFT JOIN users u ON i.created_by_id = u.id
       LEFT JOIN quotations q ON i.quotation_id = q.id
       WHERE i.id = ? AND i.organization_id = ?`, [id, organizationId]);
        if (rows.length === 0) {
            throw { statusCode: 404, isOperational: true, message: 'Invoice not found.' };
        }
        const invoice = rows[0];
        invoice.items = await (0, database_1.query)('SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY sort_order ASC, id ASC', [id]);
        invoice.payments = await (0, database_1.query)(`SELECT p.*, p.reference_number AS transaction_reference, u.name as recorded_by_name 
       FROM payments p 
       LEFT JOIN users u ON p.recorded_by_id = u.id 
       WHERE p.invoice_id = ? 
       ORDER BY p.payment_date DESC, p.id DESC`, [id]);
        return invoice;
    }
    static async create(data, userId, organizationId = 1) {
        // Check if quotation_id already has an invoice (duplicate protection)
        if (data.quotation_id) {
            const existing = await (0, database_1.query)('SELECT id, invoice_number FROM invoices WHERE quotation_id = ? AND organization_id = ?', [data.quotation_id, organizationId]);
            if (existing.length > 0) {
                throw {
                    statusCode: 400,
                    isOperational: true,
                    message: `This quotation has already been converted into Invoice ${existing[0].invoice_number}.`,
                    invoice_id: existing[0].id,
                    invoice_number: existing[0].invoice_number,
                };
            }
        }
        const org = await organization_service_1.OrganizationService.getById(organizationId);
        const company = await company_service_1.CompanyService.getProfile(organizationId);
        const customer = await customer_service_1.CustomerService.getById(data.customer_id, organizationId);
        const isGstRegistered = Boolean(org.is_gst_registered && company.is_gst_registered);
        const resolvedInvoiceType = isGstRegistered ? (data.invoice_type || 'TAX_INVOICE') : 'INVOICE';
        const issueDate = data.issue_date ? new Date(data.issue_date) : new Date();
        const formattedIssueDate = issueDate.toISOString().split('T')[0];
        const dueDate = data.due_date ? new Date(data.due_date) : new Date(Date.now() + 15 * 86400000);
        const formattedDueDate = dueDate.toISOString().split('T')[0];
        const calc = invoice_calculator_1.InvoiceCalculator.calculate({
            items: data.items,
            supplierStateCode: company.state_code || '27',
            placeOfSupplyStateCode: customer.state_code || '27',
            isGstRegistered,
            additionalCharges: data.additional_charges,
        });
        return (0, database_1.withTransaction)(async (conn) => {
            // Re-verify quotation_id with row lock inside transaction
            if (data.quotation_id) {
                const [existingLocked] = await conn.execute('SELECT id, invoice_number FROM invoices WHERE quotation_id = ? AND organization_id = ? FOR UPDATE', [data.quotation_id, organizationId]);
                if (existingLocked.length > 0) {
                    throw {
                        statusCode: 400,
                        isOperational: true,
                        message: `This quotation has already been converted into Invoice ${existingLocked[0].invoice_number}.`,
                        invoice_id: existingLocked[0].id,
                        invoice_number: existingLocked[0].invoice_number,
                    };
                }
            }
            // Generate customer-wise invoice number: INV-{YEAR}-{CUSTOMER_NUMBER}
            const { documentNumber: invoiceNumber, customerNumber } = await (0, numbering_1.generateCustomerDocumentNumber)(conn, data.customer_id, 'INVOICE', data.issue_date || issueDate, organizationId);
            if (!customer.customer_number) {
                customer.customer_number = customerNumber;
            }
            const [res] = await conn.execute(`INSERT INTO invoices (
          organization_id, invoice_number, invoice_type, issue_date, due_date, quotation_id, customer_id,
          po_number, place_of_supply, currency, payment_terms, reverse_charge, notes, terms,
          subtotal, discount_amount, taxable_amount, cgst_amount, sgst_amount, igst_amount, total_tax_amount,
          additional_charges, round_off, grand_total, grand_total_in_words, paid_amount, balance_due,
          payment_status, status, customer_snapshot, company_snapshot, created_by_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0.00, ?, 'UNPAID', 'DRAFT', ?, ?, ?)`, [
                organizationId,
                invoiceNumber,
                resolvedInvoiceType,
                formattedIssueDate,
                formattedDueDate,
                data.quotation_id || null,
                data.customer_id,
                data.po_number || null,
                data.place_of_supply || `${customer.state || 'Maharashtra'} (${customer.state_code || '27'})`,
                data.currency || 'INR',
                data.payment_terms || 'Due upon receipt',
                data.reverse_charge ? 1 : 0,
                data.notes || null,
                data.terms || company.default_payment_terms,
                calc.subtotal,
                calc.discount_amount,
                calc.taxable_amount,
                calc.cgst_amount,
                calc.sgst_amount,
                calc.igst_amount,
                calc.total_tax_amount,
                calc.additional_charges,
                calc.round_off,
                calc.grand_total,
                calc.grand_total_in_words,
                calc.grand_total, // initial balance due = grand_total
                JSON.stringify(customer),
                JSON.stringify(company),
                userId,
            ]);
            const invoiceId = res.insertId;
            for (const it of calc.items) {
                await conn.execute(`INSERT INTO invoice_items (
            invoice_id, product_id, item_source, source_quotation_item_id, item_name,
            item_code, description, hsn_sac, unit, quantity, unit_price,
            gross_amount, discount_type, discount_value, discount_amount, taxable_amount,
            tax_rate, cgst_rate, cgst_amount, sgst_rate, sgst_amount, igst_rate, igst_amount,
            line_total, sort_order
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
                    invoiceId,
                    it.product_id || null,
                    it.item_source || (data.quotation_id ? 'QUOTATION' : 'ADDITIONAL'),
                    it.source_quotation_item_id || null,
                    it.item_name || null,
                    it.item_code || null,
                    it.description,
                    it.hsn_sac || null,
                    it.unit || 'Nos',
                    it.quantity,
                    it.unit_price,
                    it.gross_amount,
                    it.discount_type || 'PERCENTAGE',
                    it.discount_value || 0,
                    it.discount_amount,
                    it.taxable_amount,
                    it.tax_rate,
                    it.cgst_rate,
                    it.cgst_amount,
                    it.sgst_rate,
                    it.sgst_amount,
                    it.igst_rate,
                    it.igst_amount,
                    it.line_total,
                    it.sort_order,
                ]);
            }
            // If created from quotation, mark quotation as CONVERTED
            if (data.quotation_id) {
                await conn.execute("UPDATE quotations SET status = 'CONVERTED', converted_at = NOW() WHERE id = ? AND organization_id = ?", [data.quotation_id, organizationId]);
                await conn.execute(`INSERT INTO audit_logs (organization_id, user_id, action, entity_type, entity_id, new_values)
           VALUES (?, ?, 'CONVERT_QUOTATION_TO_INVOICE', 'QUOTATION', ?, ?)`, [organizationId, userId, data.quotation_id, JSON.stringify({ invoice_id: invoiceId, invoice_number: invoiceNumber })]);
            }
            // Log invoice creation
            await conn.execute(`INSERT INTO audit_logs (organization_id, user_id, action, entity_type, entity_id, new_values)
         VALUES (?, ?, 'CREATE_INVOICE', 'INVOICE', ?, ?)`, [organizationId, userId, invoiceId, JSON.stringify({ invoice_number: invoiceNumber, grand_total: calc.grand_total })]);
            return invoiceId;
        }).then(async (id) => {
            const created = await this.getById(id, organizationId);
            if (created && created.status === 'ISSUED') {
                this.triggerAutoInvoiceEmail(created, userId, organizationId);
            }
            return created;
        });
    }
    static async update(id, data, userId, organizationId = 1) {
        const existing = await this.getById(id, organizationId);
        if (existing.status !== 'DRAFT') {
            throw {
                statusCode: 400,
                isOperational: true,
                message: 'Only DRAFT invoices can be edited directly. Issued or cancelled invoices cannot be modified.',
            };
        }
        const org = await organization_service_1.OrganizationService.getById(organizationId);
        const company = await company_service_1.CompanyService.getProfile(organizationId);
        const customerId = data.customer_id || existing.customer_id;
        const customer = await customer_service_1.CustomerService.getById(customerId, organizationId);
        const isGstRegistered = Boolean(org.is_gst_registered && company.is_gst_registered);
        const issueDate = data.issue_date ? new Date(data.issue_date) : new Date(existing.issue_date);
        const formattedIssueDate = issueDate.toISOString().split('T')[0];
        const dueDate = data.due_date ? new Date(data.due_date) : new Date(existing.due_date);
        const formattedDueDate = dueDate.toISOString().split('T')[0];
        const itemsToCalc = data.items || existing.items || [];
        const calc = invoice_calculator_1.InvoiceCalculator.calculate({
            items: itemsToCalc,
            supplierStateCode: company.state_code || '27',
            placeOfSupplyStateCode: customer.state_code || '27',
            isGstRegistered,
            additionalCharges: data.additional_charges !== undefined ? data.additional_charges : existing.additional_charges,
        });
        return (0, database_1.withTransaction)(async (conn) => {
            let updatedInvoiceNumber = existing.invoice_number;
            if (data.customer_id && Number(data.customer_id) !== Number(existing.customer_id)) {
                const { documentNumber } = await (0, numbering_1.generateCustomerDocumentNumber)(conn, customerId, 'INVOICE', data.issue_date || existing.issue_date, organizationId);
                updatedInvoiceNumber = documentNumber;
            }
            // 1. Update invoice core row - preserve invoice_number (unless customer reassigned) and quotation_id
            await conn.execute(`UPDATE invoices SET
          invoice_number = ?,
          customer_id = ?,
          invoice_type = ?,
          issue_date = ?,
          due_date = ?,
          po_number = ?,
          place_of_supply = ?,
          currency = ?,
          payment_terms = ?,
          reverse_charge = ?,
          notes = ?,
          terms = ?,
          subtotal = ?,
          discount_amount = ?,
          taxable_amount = ?,
          cgst_amount = ?,
          sgst_amount = ?,
          igst_amount = ?,
          total_tax_amount = ?,
          additional_charges = ?,
          round_off = ?,
          grand_total = ?,
          grand_total_in_words = ?,
          balance_due = ?,
          customer_snapshot = ?,
          company_snapshot = ?,
          updated_at = NOW()
        WHERE id = ?`, [
                updatedInvoiceNumber,
                customerId,
                data.invoice_type || existing.invoice_type,
                formattedIssueDate,
                formattedDueDate,
                data.po_number !== undefined ? data.po_number : existing.po_number,
                data.place_of_supply || existing.place_of_supply,
                data.currency || existing.currency,
                data.payment_terms || existing.payment_terms,
                data.reverse_charge !== undefined ? (data.reverse_charge ? 1 : 0) : existing.reverse_charge,
                data.notes !== undefined ? data.notes : existing.notes,
                data.terms !== undefined ? data.terms : existing.terms,
                calc.subtotal,
                calc.discount_amount,
                calc.taxable_amount,
                calc.cgst_amount,
                calc.sgst_amount,
                calc.igst_amount,
                calc.total_tax_amount,
                calc.additional_charges,
                calc.round_off,
                calc.grand_total,
                calc.grand_total_in_words,
                calc.grand_total - Number(existing.paid_amount || 0),
                JSON.stringify(customer),
                JSON.stringify(company),
                id,
            ]);
            // 2. Replace invoice_items
            await conn.execute('DELETE FROM invoice_items WHERE invoice_id = ?', [id]);
            for (const it of calc.items) {
                await conn.execute(`INSERT INTO invoice_items (
            invoice_id, product_id, item_source, source_quotation_item_id, item_name,
            item_code, description, hsn_sac, unit, quantity, unit_price,
            gross_amount, discount_type, discount_value, discount_amount, taxable_amount,
            tax_rate, cgst_rate, cgst_amount, sgst_rate, sgst_amount, igst_rate, igst_amount,
            line_total, sort_order
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
                    id,
                    it.product_id || null,
                    it.item_source || 'ADDITIONAL',
                    it.source_quotation_item_id || null,
                    it.item_name || null,
                    it.item_code || null,
                    it.description,
                    it.hsn_sac || null,
                    it.unit || 'Nos',
                    it.quantity,
                    it.unit_price,
                    it.gross_amount,
                    it.discount_type || 'PERCENTAGE',
                    it.discount_value || 0,
                    it.discount_amount,
                    it.taxable_amount,
                    it.tax_rate,
                    it.cgst_rate,
                    it.cgst_amount,
                    it.sgst_rate,
                    it.sgst_amount,
                    it.igst_rate,
                    it.igst_amount,
                    it.line_total,
                    it.sort_order,
                ]);
            }
            // 3. Log audit event
            await conn.execute(`INSERT INTO audit_logs (organization_id, user_id, action, entity_type, entity_id, new_values)
         VALUES (?, ?, 'UPDATE_INVOICE', 'INVOICE', ?, ?)`, [organizationId, userId, id, JSON.stringify({ invoice_number: updatedInvoiceNumber, grand_total: calc.grand_total })]);
            return id;
        }).then(() => this.getById(id, organizationId));
    }
    static async issue(id, userId, organizationId = 1) {
        const invoice = await this.getById(id, organizationId);
        return (0, database_1.withTransaction)(async (conn) => {
            let finalNumber = invoice.invoice_number;
            // If legacy draft starting with DRAFT-, generate customer-wise invoice number
            if (finalNumber.startsWith('DRAFT-')) {
                const generated = await (0, numbering_1.generateCustomerDocumentNumber)(conn, invoice.customer_id, 'INVOICE', invoice.issue_date, organizationId);
                finalNumber = generated.documentNumber;
            }
            const company = await company_service_1.CompanyService.getProfile(organizationId);
            const customer = await customer_service_1.CustomerService.getById(invoice.customer_id, organizationId);
            await conn.execute(`UPDATE invoices SET
          invoice_number = ?,
          status = 'ISSUED',
          company_snapshot = ?,
          customer_snapshot = ?
         WHERE id = ? AND organization_id = ?`, [finalNumber, JSON.stringify(company), JSON.stringify(customer), id, organizationId]);
            await conn.execute(`INSERT INTO audit_logs (organization_id, user_id, action, entity_type, entity_id, new_values)
         VALUES (?, ?, 'ISSUE_INVOICE', 'INVOICE', ?, ?)`, [organizationId, userId, id, JSON.stringify({ invoice_number: finalNumber })]);
            return id;
        }).then(async (i) => {
            const issued = await this.getById(i, organizationId);
            if (issued) {
                this.triggerAutoInvoiceEmail(issued, userId, organizationId);
            }
            return issued;
        });
    }
    static triggerAutoInvoiceEmail(invoice, userId, organizationId) {
        const customerEmail = invoice?.customer_email ||
            invoice?.customer_snapshot?.email ||
            null;
        if (!customerEmail || typeof customerEmail !== 'string' || !customerEmail.includes('@')) {
            return;
        }
        const companyName = invoice?.company_snapshot?.display_name ||
            invoice?.company_snapshot?.legal_name ||
            'Sedna Technologies';
        const subject = `Invoice ${invoice.invoice_number} from ${companyName}`;
        const body = `Dear ${invoice.customer_name},\n\nThank you for your business. Your invoice can be viewed, printed and downloaded as PDF from the link below. You can also choose to pay it online.\n\nRegards,\n${companyName}`;
        setImmediate(() => {
            Promise.resolve().then(() => __importStar(require('../emails/email.service'))).then(({ EmailService }) => EmailService.sendInvoiceEmail({
                invoiceId: invoice.id,
                organizationId,
                userId,
                to: [customerEmail],
                subject,
                body,
                enableReminders: true,
            }))
                .catch(() => {
                // Non-blocking: do not fail invoice creation/issuing if SMTP fails
            });
        });
    }
    static async convertFromQuotation(quotationId, userId, organizationId = 1) {
        const quotation = await quotation_service_1.QuotationService.getById(quotationId, organizationId);
        const org = await organization_service_1.OrganizationService.getById(organizationId);
        const company = await company_service_1.CompanyService.getProfile(organizationId);
        const isGstRegistered = Boolean(org.is_gst_registered && company.is_gst_registered);
        // Duplicate conversion check
        const existing = await (0, database_1.query)('SELECT id, invoice_number FROM invoices WHERE quotation_id = ? AND organization_id = ?', [quotationId, organizationId]);
        if (existing.length > 0) {
            throw {
                statusCode: 400,
                isOperational: true,
                message: `This quotation has already been converted into Invoice ${existing[0].invoice_number}.`,
                invoice_id: existing[0].id,
                invoice_number: existing[0].invoice_number,
            };
        }
        if (quotation.status === 'CONVERTED') {
            throw {
                statusCode: 400,
                isOperational: true,
                message: 'This quotation has already been marked as converted.',
            };
        }
        // Map quotation items/packages to invoice items with item_source: 'QUOTATION'
        const invoiceItems = [];
        if (quotation.mode === 'PACKAGE' && quotation.packages) {
            for (const pkg of quotation.packages) {
                const cleanHeading = String(pkg.heading || '').replace(/^\s*(?:\d+[.)]\s*)+/, '').trim() || pkg.heading;
                invoiceItems.push({
                    product_id: null,
                    item_source: 'QUOTATION',
                    source_quotation_item_id: pkg.id,
                    item_name: cleanHeading,
                    item_code: `PKG-${pkg.sequence_number || 1}`,
                    description: cleanHeading,
                    hsn_sac: '998313',
                    unit: pkg.duration_unit || 'Nos',
                    quantity: 1,
                    unit_price: Number(pkg.package_price),
                    discount_type: 'PERCENTAGE',
                    discount_value: 0,
                    tax_rate: 18,
                });
            }
        }
        else if (quotation.items) {
            for (const it of quotation.items) {
                invoiceItems.push({
                    product_id: it.product_id,
                    item_source: 'QUOTATION',
                    source_quotation_item_id: it.id,
                    item_name: it.description,
                    item_code: 'ITM',
                    description: it.description,
                    hsn_sac: it.hsn_sac || '998313',
                    unit: it.unit || 'Nos',
                    quantity: it.quantity,
                    unit_price: it.unit_price,
                    discount_type: it.discount_type || 'PERCENTAGE',
                    discount_value: it.discount_value || 0,
                    tax_rate: it.tax_rate || 18,
                });
            }
        }
        // Create invoice via standard create method using active organization's tax classification
        return this.create({
            customer_id: quotation.customer_id,
            quotation_id: quotation.id,
            invoice_type: isGstRegistered ? 'TAX_INVOICE' : 'INVOICE',
            issue_date: new Date().toISOString().split('T')[0],
            due_date: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
            po_number: '',
            notes: quotation.notes,
            terms: quotation.terms_and_conditions,
            items: invoiceItems,
        }, userId, organizationId);
    }
    static async clone(id, userId, organizationId = 1) {
        const source = await this.getById(id, organizationId);
        const items = (source.items || []).map((it) => ({
            product_id: it.product_id || null,
            item_source: 'ADDITIONAL',
            item_name: it.item_name || it.description,
            item_code: it.item_code || null,
            description: it.description,
            hsn_sac: it.hsn_sac || null,
            unit: it.unit || 'Nos',
            quantity: Number(it.quantity),
            unit_price: Number(it.unit_price),
            discount_type: it.discount_type || 'PERCENTAGE',
            discount_value: Number(it.discount_value || 0),
            tax_rate: Number(it.tax_rate || 0),
        }));
        return this.create({
            customer_id: source.customer_id,
            invoice_type: source.invoice_type,
            issue_date: new Date().toISOString().split('T')[0],
            due_date: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
            po_number: source.po_number || '',
            place_of_supply: source.place_of_supply,
            currency: source.currency || 'INR',
            payment_terms: source.payment_terms,
            reverse_charge: Boolean(source.reverse_charge),
            additional_charges: Number(source.additional_charges || 0),
            notes: source.notes,
            terms: source.terms,
            items,
        }, userId, organizationId);
    }
    static async deleteDraft(id, userId, organizationId = 1) {
        const invoice = await this.getById(id, organizationId);
        if (invoice.status !== 'DRAFT') {
            throw {
                statusCode: 400,
                isOperational: true,
                message: 'Only DRAFT invoices can be deleted. Issued invoices must be cancelled instead.',
            };
        }
        if (Number(invoice.paid_amount || 0) > 0 || (invoice.payments && invoice.payments.length > 0)) {
            throw {
                statusCode: 400,
                isOperational: true,
                message: 'Cannot delete an invoice with payment records.',
            };
        }
        await (0, database_1.withTransaction)(async (conn) => {
            await conn.execute('DELETE FROM invoices WHERE id = ? AND organization_id = ?', [id, organizationId]);
            await conn.execute(`INSERT INTO audit_logs (organization_id, user_id, action, entity_type, entity_id, old_values)
         VALUES (?, ?, 'DELETE_DRAFT_INVOICE', 'INVOICE', ?, ?)`, [organizationId, userId, id, JSON.stringify({ invoice_number: invoice.invoice_number })]);
        });
        return { deleted: true, id };
    }
    static async cancel(id, reason, userId, organizationId = 1) {
        const invoice = await this.getById(id, organizationId);
        if (invoice.paid_amount > 0) {
            throw {
                statusCode: 400,
                isOperational: true,
                message: 'Cannot cancel an invoice with recorded payments. Reverse payments first.',
            };
        }
        await (0, database_1.query)("UPDATE invoices SET status = 'CANCELLED', notes = CONCAT(IFNULL(notes, ''), '\nCancelled: ', ?) WHERE id = ? AND organization_id = ?", [reason || 'Cancelled by authorized user', id, organizationId]);
        // Automatically stop any active reminders on cancellation
        await (0, database_1.query)('UPDATE invoice_reminder_schedules SET is_enabled = FALSE WHERE invoice_id = ? AND organization_id = ?', [id, organizationId]);
        await (0, database_1.query)(`INSERT INTO audit_logs (organization_id, user_id, action, entity_type, entity_id, new_values)
       VALUES (?, ?, 'CANCEL_INVOICE', 'INVOICE', ?, ?)`, [organizationId, userId, id, JSON.stringify({ reason })]);
        return this.getById(id, organizationId);
    }
}
exports.InvoiceService = InvoiceService;
