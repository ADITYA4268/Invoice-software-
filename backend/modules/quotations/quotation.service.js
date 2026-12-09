"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QuotationService = void 0;
const database_1 = require("../../config/database");
const numbering_1 = require("../../utils/numbering");
const quotation_calculator_1 = require("./quotation.calculator");
const company_service_1 = require("../company/company.service");
const customer_service_1 = require("../customers/customer.service");
const quotation_version_service_1 = require("./quotation-version.service");
class QuotationService {
    static async list(params, organizationId = 1) {
        const page = Math.max(1, Number(params.page) || 1);
        const limit = Math.max(1, Math.min(100, Number(params.limit) || 20));
        const offset = (page - 1) * limit;
        const conditions = ['q.organization_id = ?'];
        const values = [organizationId];
        if (params.search) {
            conditions.push('(q.quotation_number LIKE ? OR q.quotation_title LIKE ? OR q.subject LIKE ? OR c.name LIKE ?)');
            const p = `%${params.search}%`;
            values.push(p, p, p, p);
        }
        if (params.status) {
            conditions.push('q.status = ?');
            values.push(params.status);
        }
        if (params.customerId) {
            conditions.push('q.customer_id = ?');
            values.push(params.customerId);
        }
        if (params.startDate) {
            conditions.push('q.document_date >= ?');
            values.push(params.startDate);
        }
        if (params.endDate) {
            conditions.push('q.document_date <= ?');
            values.push(params.endDate);
        }
        const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
        const allowedSort = ['document_date', 'quotation_number', 'grand_total', 'status', 'created_at'];
        const hasCustomSort = allowedSort.includes(params.sortBy || '');
        const sortBy = hasCustomSort ? `q.${params.sortBy}` : 'q.id';
        const sortOrder = params.sortOrder === 'ASC' ? 'ASC' : 'DESC';
        const orderClause = hasCustomSort
            ? `${sortBy} ${sortOrder}`
            : `CASE WHEN inv.payment_status = 'PAID' OR q.status = 'CONVERTED' THEN 1 ELSE 0 END ASC, q.id DESC`;
        const countRows = await (0, database_1.query)(`SELECT COUNT(*) as total FROM quotations q JOIN customers c ON q.customer_id = c.id ${where}`, values);
        const total = Number(countRows[0]?.total || 0);
        const rows = await (0, database_1.query)(`SELECT q.*, c.name as customer_name, c.customer_code, c.customer_number, c.phone as customer_phone, c.email as customer_email,
              u.name as created_by_name,
              inv.id as invoice_id, inv.invoice_number
       FROM quotations q
       JOIN customers c ON q.customer_id = c.id
       LEFT JOIN users u ON q.created_by_id = u.id
       LEFT JOIN invoices inv ON inv.quotation_id = q.id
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
        const rows = await (0, database_1.query)(`SELECT q.*, c.name as customer_name, c.customer_code, c.customer_number, c.phone as customer_phone, c.email as customer_email,
              c.billing_address as customer_address, c.city as customer_city, c.state as customer_state,
              u.name as created_by_name,
              inv.id as invoice_id, inv.invoice_number
       FROM quotations q
       JOIN customers c ON q.customer_id = c.id
       LEFT JOIN users u ON q.created_by_id = u.id
       LEFT JOIN invoices inv ON inv.quotation_id = q.id
       WHERE q.id = ? AND q.organization_id = ?`, [id, organizationId]);
        if (rows.length === 0) {
            throw { statusCode: 404, isOperational: true, message: 'Quotation not found.' };
        }
        const quotation = rows[0];
        // Packages and deliverables
        if (quotation.mode === 'PACKAGE') {
            const packages = await (0, database_1.query)('SELECT * FROM quotation_packages WHERE quotation_id = ? ORDER BY sort_order ASC, sequence_number ASC', [id]);
            for (const pkg of packages) {
                pkg.deliverables = await (0, database_1.query)('SELECT deliverable_text, sort_order FROM quotation_package_items WHERE quotation_package_id = ? ORDER BY sort_order ASC', [pkg.id]);
            }
            quotation.packages = packages;
        }
        else {
            quotation.items = await (0, database_1.query)('SELECT * FROM quotation_items WHERE quotation_id = ? ORDER BY sort_order ASC', [id]);
        }
        // Revisions (legacy audit trail)
        quotation.revisions = await (0, database_1.query)(`SELECT qr.*, u.name as created_by_name 
       FROM quotation_revisions qr 
       LEFT JOIN users u ON qr.created_by_id = u.id 
       WHERE qr.quotation_id = ? 
       ORDER BY qr.revision_number DESC`, [id]);
        // Immutable Version History (Original Quotation, Version 1, Version 2...)
        try {
            quotation.versions = await quotation_version_service_1.QuotationVersionService.listVersions(id);
        }
        catch {
            quotation.versions = [];
        }
        return quotation;
    }
    static async create(data, userId, organizationId = 1) {
        const company = await company_service_1.CompanyService.getProfile(organizationId);
        const customer = await customer_service_1.CustomerService.getById(data.customer_id, organizationId);
        const docDate = data.document_date ? new Date(data.document_date) : new Date();
        const formattedDocDate = docDate.toISOString().split('T')[0];
        // Customer facing date e.g. "23 October 2026"
        const months = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ];
        const customerFacingDate = data.customer_facing_date ||
            `${docDate.getDate()} ${months[docDate.getMonth()]} ${docDate.getFullYear()}`;
        // Calculate totals
        const calc = data.mode === 'ITEMIZED'
            ? quotation_calculator_1.QuotationCalculator.calculateItemizedMode({
                items: data.items || [],
                overallDiscountType: data.overall_discount_type,
                overallDiscountValue: data.overall_discount_value,
                shippingOrCharges: data.shipping_or_charges,
            })
            : quotation_calculator_1.QuotationCalculator.calculatePackageMode({
                packages: data.packages || [],
                overallDiscountType: data.overall_discount_type,
                overallDiscountValue: data.overall_discount_value,
                taxRate: data.tax_rate,
            });
        return (0, database_1.withTransaction)(async (conn) => {
            // Generate customer-wise quotation number: QUO-{YEAR}-{CUSTOMER_NUMBER}
            const { documentNumber: quotationNumber, customerNumber } = await (0, numbering_1.generateCustomerDocumentNumber)(conn, data.customer_id, 'QUOTATION', data.document_date || docDate, organizationId);
            if (!customer.customer_number) {
                customer.customer_number = customerNumber;
            }
            const [res] = await conn.execute(`INSERT INTO quotations (
          organization_id, quotation_number, revision_number, customer_id, document_date, customer_facing_date, valid_until,
          quotation_title, subject, salutation, greeting, introductory_text, mode,
          subtotal, discount_type, discount_value, discount_amount, taxable_amount, tax_amount, grand_total, amount_in_words,
          currency, terms_and_conditions, notes, closing_text,
          from_representative, from_mobile, signatory_name, signatory_company, signatory_phone,
          status, customer_snapshot, company_snapshot, created_by_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
                organizationId,
                quotationNumber,
                1,
                data.customer_id,
                formattedDocDate,
                customerFacingDate,
                data.valid_until || null,
                data.quotation_title || company.default_quotation_title,
                data.subject,
                data.salutation || 'Dear Sir,',
                data.greeting || 'Greetings from Sedna Technologies!',
                data.introductory_text || company.default_intro,
                data.mode || 'PACKAGE',
                calc.subtotal,
                calc.discount_type || 'PERCENTAGE',
                calc.discount_value || 0,
                calc.discount_amount,
                calc.taxable_amount,
                calc.tax_amount,
                calc.grand_total,
                calc.amount_in_words,
                data.currency || 'INR',
                data.terms_and_conditions || company.default_payment_terms,
                data.notes || company.default_note,
                data.closing_text || company.default_closing,
                data.from_representative || company.display_name,
                data.from_mobile || company.phone1,
                data.signatory_name || company.signatory_name,
                data.signatory_company || company.display_name,
                data.signatory_phone || company.phone1,
                'DRAFT',
                JSON.stringify(customer),
                JSON.stringify(company),
                userId,
            ]);
            const quotationId = res.insertId;
            if (data.mode === 'ITEMIZED' && calc.items) {
                for (const it of calc.items) {
                    await conn.execute(`INSERT INTO quotation_items (
              quotation_id, product_id, description, hsn_sac, unit, quantity, unit_price,
              gross_amount, discount_type, discount_value, discount_amount, taxable_amount,
              tax_rate, tax_amount, line_total, sort_order
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
                        quotationId,
                        it.product_id,
                        it.description,
                        it.hsn_sac,
                        it.unit,
                        it.quantity,
                        it.unit_price,
                        it.gross_amount,
                        it.discount_type,
                        it.discount_value,
                        it.discount_amount,
                        it.taxable_amount,
                        it.tax_rate,
                        it.tax_amount,
                        it.line_total,
                        it.sort_order,
                    ]);
                }
            }
            else if (calc.packages) {
                for (const pkg of calc.packages) {
                    const [pkgRes] = await conn.execute(`INSERT INTO quotation_packages (
              quotation_id, sequence_number, heading, description, duration, duration_unit,
              services_included_label, package_price, price_basis, tax_treatment, package_note, sort_order
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
                        quotationId,
                        pkg.sequence_number,
                        pkg.heading,
                        pkg.description || null,
                        pkg.duration || null,
                        pkg.duration_unit || null,
                        pkg.services_included_label || 'Services Included:',
                        pkg.package_price,
                        pkg.price_basis || 'per year',
                        pkg.tax_treatment || null,
                        pkg.package_note || null,
                        pkg.sort_order,
                    ]);
                    const pkgId = pkgRes.insertId;
                    for (let i = 0; i < pkg.deliverables.length; i++) {
                        await conn.execute('INSERT INTO quotation_package_items (quotation_package_id, deliverable_text, sort_order) VALUES (?, ?, ?)', [pkgId, pkg.deliverables[i], i + 1]);
                    }
                }
            }
            return quotationId;
        }).then((id) => this.getById(id, organizationId));
    }
    static async update(id, data, organizationId = 1) {
        const existing = await this.getById(id, organizationId);
        if (existing.status !== 'DRAFT') {
            throw {
                statusCode: 400,
                isOperational: true,
                message: 'Only DRAFT quotations can be edited directly. For issued quotations, please create a revision.',
            };
        }
        const calc = data.mode === 'ITEMIZED'
            ? quotation_calculator_1.QuotationCalculator.calculateItemizedMode({
                items: data.items || [],
                overallDiscountType: data.overall_discount_type,
                overallDiscountValue: data.overall_discount_value,
                shippingOrCharges: data.shipping_or_charges,
            })
            : quotation_calculator_1.QuotationCalculator.calculatePackageMode({
                packages: data.packages || [],
                overallDiscountType: data.overall_discount_type,
                overallDiscountValue: data.overall_discount_value,
                taxRate: data.tax_rate,
            });
        return (0, database_1.withTransaction)(async (conn) => {
            const targetCustomerId = data.customer_id || existing.customer_id;
            let updatedQuotationNumber = existing.quotation_number;
            if (data.customer_id && Number(data.customer_id) !== Number(existing.customer_id)) {
                await customer_service_1.CustomerService.getById(targetCustomerId, organizationId);
                const { documentNumber } = await (0, numbering_1.generateCustomerDocumentNumber)(conn, targetCustomerId, 'QUOTATION', data.document_date || existing.document_date, organizationId);
                updatedQuotationNumber = documentNumber;
            }
            await conn.execute(`UPDATE quotations SET
          quotation_number = ?,
          customer_id = ?, document_date = ?, customer_facing_date = ?, valid_until = ?,
          quotation_title = ?, subject = ?, salutation = ?, greeting = ?, introductory_text = ?, mode = ?,
          subtotal = ?, discount_type = ?, discount_value = ?, discount_amount = ?, taxable_amount = ?, tax_amount = ?, grand_total = ?, amount_in_words = ?,
          currency = ?, terms_and_conditions = ?, notes = ?, closing_text = ?,
          from_representative = ?, from_mobile = ?, signatory_name = ?, signatory_company = ?, signatory_phone = ?,
          updated_at = NOW()
         WHERE id = ?`, [
                updatedQuotationNumber,
                targetCustomerId,
                data.document_date || existing.document_date,
                data.customer_facing_date || existing.customer_facing_date,
                data.valid_until || existing.valid_until,
                data.quotation_title || existing.quotation_title,
                data.subject || existing.subject,
                data.salutation || existing.salutation,
                data.greeting || existing.greeting,
                data.introductory_text || existing.introductory_text,
                data.mode || existing.mode,
                calc.subtotal,
                calc.discount_type || 'PERCENTAGE',
                calc.discount_value || 0,
                calc.discount_amount,
                calc.taxable_amount,
                calc.tax_amount,
                calc.grand_total,
                calc.amount_in_words,
                data.currency || existing.currency,
                data.terms_and_conditions || existing.terms_and_conditions,
                data.notes || existing.notes,
                data.closing_text || existing.closing_text,
                data.from_representative || existing.from_representative,
                data.from_mobile || existing.from_mobile,
                data.signatory_name || existing.signatory_name,
                data.signatory_company || existing.signatory_company,
                data.signatory_phone || existing.signatory_phone,
                id,
            ]);
            // Refresh items / packages
            await conn.execute('DELETE FROM quotation_packages WHERE quotation_id = ?', [id]);
            await conn.execute('DELETE FROM quotation_items WHERE quotation_id = ?', [id]);
            if (data.mode === 'ITEMIZED' && calc.items) {
                for (const it of calc.items) {
                    const itemParams = [
                        id,
                        it.product_id || null,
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
                        it.tax_amount,
                        it.line_total,
                        it.sort_order || 1,
                    ];
                    await conn.execute(`INSERT INTO quotation_items (
              quotation_id, product_id, description, hsn_sac, unit, quantity, unit_price,
              gross_amount, discount_type, discount_value, discount_amount, taxable_amount,
              tax_rate, tax_amount, line_total, sort_order
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, itemParams);
                }
            }
            else if (calc.packages) {
                for (const pkg of calc.packages) {
                    const pkgParams = [
                        id,
                        pkg.sequence_number,
                        pkg.heading,
                        pkg.description || null,
                        pkg.duration || null,
                        pkg.duration_unit || null,
                        pkg.services_included_label || 'Services Included:',
                        pkg.package_price,
                        pkg.price_basis || 'per year',
                        pkg.tax_treatment || null,
                        pkg.package_note || null,
                        pkg.sort_order || 1,
                    ];
                    const [pkgRes] = await conn.execute(`INSERT INTO quotation_packages (
              quotation_id, sequence_number, heading, description, duration, duration_unit,
              services_included_label, package_price, price_basis, tax_treatment, package_note, sort_order
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, pkgParams);
                    const pkgId = pkgRes.insertId;
                    for (let i = 0; i < pkg.deliverables.length; i++) {
                        await conn.execute('INSERT INTO quotation_package_items (quotation_package_id, deliverable_text, sort_order) VALUES (?, ?, ?)', [pkgId, pkg.deliverables[i], i + 1]);
                    }
                }
            }
        }).then(() => this.getById(id, organizationId));
    }
    static async issue(id, userId, organizationId = 1) {
        const company = await company_service_1.CompanyService.getProfile(organizationId);
        return (0, database_1.withTransaction)(async (conn) => {
            // Lock the quotation row so concurrent / double-click pushes serialize safely
            const [lockedRows] = await conn.execute('SELECT * FROM quotations WHERE id = ? AND organization_id = ? FOR UPDATE', [id, organizationId]);
            if (!lockedRows || lockedRows.length === 0) {
                throw { statusCode: 404, isOperational: true, message: 'Quotation not found.' };
            }
            const quotation = await this.getById(id, organizationId);
            const customer = await customer_service_1.CustomerService.getById(quotation.customer_id, organizationId);
            let finalNumber = quotation.quotation_number;
            if (finalNumber.startsWith('DRAFT-')) {
                const generated = await (0, numbering_1.generateCustomerDocumentNumber)(conn, quotation.customer_id, 'QUOTATION', quotation.document_date, organizationId);
                finalNumber = generated.documentNumber;
            }
            await conn.execute(`UPDATE quotations SET
          quotation_number = ?,
          status = 'SENT',
          sent_at = NOW(),
          company_snapshot = ?,
          customer_snapshot = ?
         WHERE id = ?`, [finalNumber, JSON.stringify(company), JSON.stringify(customer), id]);
            quotation.quotation_number = finalNumber;
            quotation.status = 'SENT';
            await quotation_version_service_1.QuotationVersionService.recordPushedVersionInTx(conn, quotation, company, customer, userId, 'SENT');
            return id;
        }).then((i) => this.getById(i, organizationId));
    }
    static async markSent(id, userId, organizationId = 1) {
        const company = await company_service_1.CompanyService.getProfile(organizationId);
        return (0, database_1.withTransaction)(async (conn) => {
            const [lockedRows] = await conn.execute('SELECT * FROM quotations WHERE id = ? AND organization_id = ? FOR UPDATE', [id, organizationId]);
            if (!lockedRows || lockedRows.length === 0) {
                throw { statusCode: 404, isOperational: true, message: 'Quotation not found.' };
            }
            const quotation = await this.getById(id, organizationId);
            const customer = await customer_service_1.CustomerService.getById(quotation.customer_id, organizationId);
            await conn.execute("UPDATE quotations SET status = 'SENT', sent_at = NOW() WHERE id = ? AND organization_id = ?", [id, organizationId]);
            quotation.status = 'SENT';
            await quotation_version_service_1.QuotationVersionService.recordPushedVersionInTx(conn, quotation, company, customer, userId || quotation.created_by_id || null, 'SENT');
            return id;
        }).then((i) => this.getById(i, organizationId));
    }
    static async accept(id, organizationId = 1) {
        await this.getById(id, organizationId);
        await (0, database_1.query)("UPDATE quotations SET status = 'ACCEPTED', accepted_at = NOW() WHERE id = ? AND organization_id = ?", [id, organizationId]);
        return this.getById(id, organizationId);
    }
    static async reject(id, reason, organizationId = 1) {
        await this.getById(id, organizationId);
        await (0, database_1.query)("UPDATE quotations SET status = 'REJECTED', rejected_at = NOW(), notes = CONCAT(IFNULL(notes, ''), '\nRejection reason: ', ?) WHERE id = ? AND organization_id = ?", [reason || 'Rejected by customer', id, organizationId]);
        return this.getById(id, organizationId);
    }
    static async revise(id, reason, userId, organizationId = 1) {
        const existing = await this.getById(id, organizationId);
        const company = existing.company_snapshot && typeof existing.company_snapshot === 'object'
            ? existing.company_snapshot
            : await company_service_1.CompanyService.getProfile(organizationId);
        const customer = existing.customer_snapshot && typeof existing.customer_snapshot === 'object'
            ? existing.customer_snapshot
            : await customer_service_1.CustomerService.getById(existing.customer_id, organizationId);
        return (0, database_1.withTransaction)(async (conn) => {
            await conn.execute('SELECT id FROM quotations WHERE id = ? FOR UPDATE', [id]);
            // Safeguard: if this quotation was previously pushed without a version record, preserve Original Quotation first
            if (existing.status !== 'DRAFT' || existing.sent_at) {
                const [verCheck] = await conn.execute('SELECT COUNT(*) as cnt FROM quotation_versions WHERE quotation_id = ?', [id]);
                if (Number(verCheck[0]?.cnt || 0) === 0) {
                    await quotation_version_service_1.QuotationVersionService.recordPushedVersionInTx(conn, existing, company, customer, existing.created_by_id || userId, existing.status || 'SENT');
                }
            }
            // 1. Snapshot previous state into quotation_revisions
            await conn.execute(`INSERT INTO quotation_revisions (quotation_id, revision_number, revision_reason, snapshot_data, created_by_id)
         VALUES (?, ?, ?, ?, ?)`, [id, existing.revision_number, reason || 'Revision created', JSON.stringify(existing), userId]);
            // 2. Increment revision number and set status back to DRAFT for amendment (no pushed version created until pushed)
            const nextRev = existing.revision_number + 1;
            await conn.execute("UPDATE quotations SET revision_number = ?, status = 'DRAFT' WHERE id = ?", [nextRev, id]);
            return id;
        }).then((i) => this.getById(i, organizationId));
    }
    static async duplicate(id, userId, organizationId = 1) {
        const source = await this.getById(id, organizationId);
        const createData = {
            customer_id: source.customer_id,
            document_date: new Date().toISOString().split('T')[0],
            quotation_title: source.quotation_title,
            subject: source.subject,
            salutation: source.salutation,
            greeting: source.greeting,
            introductory_text: source.introductory_text,
            mode: source.mode,
            currency: source.currency,
            terms_and_conditions: source.terms_and_conditions,
            notes: source.notes,
            closing_text: source.closing_text,
            from_representative: source.from_representative,
            from_mobile: source.from_mobile,
            signatory_name: source.signatory_name,
            signatory_company: source.signatory_company,
            signatory_phone: source.signatory_phone,
            packages: source.packages,
            items: source.items,
        };
        return this.create(createData, userId, organizationId);
    }
}
exports.QuotationService = QuotationService;
