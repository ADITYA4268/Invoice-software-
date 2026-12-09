"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.QuotationVersionService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const database_1 = require("../../config/database");
const quotation_template_1 = require("../pdf/templates/quotation-template");
class QuotationVersionService {
    /**
     * Builds a deep, self-contained immutable snapshot of a quotation at push time.
     */
    static buildVersionSnapshot(quotation, company, customer) {
        const cleanPackages = (quotation.packages || []).map((pkg, idx) => ({
            sequence_number: pkg.sequence_number ?? idx + 1,
            heading: pkg.heading || '',
            description: pkg.description || '',
            duration: pkg.duration || '',
            duration_unit: pkg.duration_unit || '',
            services_included_label: pkg.services_included_label || 'Services Included:',
            package_price: Number(pkg.package_price || 0),
            price_basis: pkg.price_basis || 'per year',
            tax_treatment: pkg.tax_treatment || '',
            package_note: pkg.package_note || '',
            sort_order: pkg.sort_order ?? idx + 1,
            deliverables: (pkg.deliverables || []).map((d, dIdx) => ({
                deliverable_text: typeof d === 'string' ? d : d.deliverable_text || '',
                sort_order: typeof d === 'string' ? dIdx + 1 : d.sort_order ?? dIdx + 1,
            })),
        }));
        const cleanItems = (quotation.items || []).map((it, idx) => ({
            product_id: it.product_id || null,
            description: it.description || '',
            hsn_sac: it.hsn_sac || '',
            unit: it.unit || 'Nos',
            quantity: Number(it.quantity || 0),
            unit_price: Number(it.unit_price || 0),
            gross_amount: Number(it.gross_amount || 0),
            discount_type: it.discount_type || 'PERCENTAGE',
            discount_value: Number(it.discount_value || 0),
            discount_amount: Number(it.discount_amount || 0),
            taxable_amount: Number(it.taxable_amount || 0),
            tax_rate: Number(it.tax_rate || 0),
            tax_amount: Number(it.tax_amount || 0),
            line_total: Number(it.line_total || 0),
            sort_order: it.sort_order ?? idx + 1,
        }));
        const companySnap = company ? JSON.parse(JSON.stringify(company)) : {};
        if (companySnap && !companySnap.logo_data_uri) {
            const logoUri = (0, quotation_template_1.getBase64Logo)(companySnap.logo_path);
            if (logoUri) {
                companySnap.logo_data_uri = logoUri;
            }
        }
        const customerSnap = customer ? JSON.parse(JSON.stringify(customer)) : {};
        const docDateStr = quotation.document_date
            ? quotation.document_date instanceof Date
                ? quotation.document_date.toISOString().split('T')[0]
                : String(quotation.document_date).split('T')[0]
            : '';
        const validUntilStr = quotation.valid_until
            ? quotation.valid_until instanceof Date
                ? quotation.valid_until.toISOString().split('T')[0]
                : String(quotation.valid_until).split('T')[0]
            : null;
        return {
            id: quotation.id,
            quotation_number: quotation.quotation_number,
            revision_number: quotation.revision_number || 1,
            customer_id: quotation.customer_id,
            customer_name: customerSnap.name || customerSnap.customer_name || quotation.customer_name || '',
            customer_code: customerSnap.customer_code || quotation.customer_code || '',
            customer_phone: customerSnap.phone || customerSnap.mobile || quotation.customer_phone || '',
            customer_email: customerSnap.email || quotation.customer_email || '',
            customer_address: customerSnap.billing_address || quotation.customer_address || '',
            customer_city: customerSnap.city || quotation.customer_city || '',
            customer_state: customerSnap.state || quotation.customer_state || '',
            document_date: docDateStr,
            customer_facing_date: quotation.customer_facing_date || '',
            valid_until: validUntilStr,
            quotation_title: quotation.quotation_title || 'QUOTATION',
            subject: quotation.subject || '',
            salutation: quotation.salutation || 'Dear Sir,',
            greeting: quotation.greeting || 'Greetings from Sedna Technologies!',
            introductory_text: quotation.introductory_text || '',
            mode: quotation.mode || 'PACKAGE',
            subtotal: Number(quotation.subtotal || 0),
            discount_type: quotation.discount_type || 'PERCENTAGE',
            discount_value: Number(quotation.discount_value || 0),
            discount_amount: Number(quotation.discount_amount || 0),
            taxable_amount: Number(quotation.taxable_amount || 0),
            tax_amount: Number(quotation.tax_amount || 0),
            grand_total: Number(quotation.grand_total || 0),
            amount_in_words: quotation.amount_in_words || '',
            currency: quotation.currency || 'INR',
            terms_and_conditions: quotation.terms_and_conditions || '',
            notes: quotation.notes || '',
            closing_text: quotation.closing_text || '',
            from_representative: quotation.from_representative || companySnap.display_name || 'Sedna Technologies',
            from_mobile: quotation.from_mobile || companySnap.phone1 || '9421830074',
            signatory_name: quotation.signatory_name || companySnap.signatory_name || 'Ashish Yadav',
            signatory_company: quotation.signatory_company || companySnap.display_name || 'Sedna Technologies',
            signatory_phone: quotation.signatory_phone || companySnap.phone1 || '9421830074',
            signatory_signature_path: quotation.signatory_signature_path || companySnap.signature_path || null,
            status: quotation.status || 'SENT',
            sent_at: quotation.sent_at || new Date().toISOString(),
            created_by_name: quotation.created_by_name || null,
            packages: cleanPackages,
            items: cleanItems,
            customer_snapshot: customerSnap,
            company_snapshot: companySnap,
        };
    }
    /**
     * Computes a deterministic SHA-256 hash of business fields so unchanged re-pushes
     * do not generate duplicate versions, while any content/rate/qty/customer change does.
     */
    static computeBusinessContentHash(snapshot) {
        const canonical = {
            customer_id: Number(snapshot.customer_id || 0),
            customer_name: String(snapshot.customer_name || '').trim(),
            customer_email: String(snapshot.customer_email || '').trim(),
            customer_address: String(snapshot.customer_address || '').trim(),
            document_date: String(snapshot.document_date || '').trim(),
            customer_facing_date: String(snapshot.customer_facing_date || '').trim(),
            valid_until: snapshot.valid_until ? String(snapshot.valid_until).trim() : '',
            quotation_title: String(snapshot.quotation_title || '').trim(),
            subject: String(snapshot.subject || '').trim(),
            salutation: String(snapshot.salutation || '').trim(),
            greeting: String(snapshot.greeting || '').trim(),
            introductory_text: String(snapshot.introductory_text || '').trim(),
            mode: snapshot.mode || 'PACKAGE',
            subtotal: Number(snapshot.subtotal || 0).toFixed(2),
            discount_type: snapshot.discount_type || 'PERCENTAGE',
            discount_value: Number(snapshot.discount_value || 0).toFixed(2),
            discount_amount: Number(snapshot.discount_amount || 0).toFixed(2),
            taxable_amount: Number(snapshot.taxable_amount || 0).toFixed(2),
            tax_amount: Number(snapshot.tax_amount || 0).toFixed(2),
            grand_total: Number(snapshot.grand_total || 0).toFixed(2),
            currency: snapshot.currency || 'INR',
            terms_and_conditions: String(snapshot.terms_and_conditions || '').trim(),
            notes: String(snapshot.notes || '').trim(),
            closing_text: String(snapshot.closing_text || '').trim(),
            signatory_name: String(snapshot.signatory_name || '').trim(),
            signatory_company: String(snapshot.signatory_company || '').trim(),
            signatory_phone: String(snapshot.signatory_phone || '').trim(),
            packages: (snapshot.packages || []).map((p) => ({
                heading: String(p.heading || '').trim(),
                description: String(p.description || '').trim(),
                duration: String(p.duration || '').trim(),
                duration_unit: String(p.duration_unit || '').trim(),
                services_included_label: String(p.services_included_label || '').trim(),
                package_price: Number(p.package_price || 0).toFixed(2),
                price_basis: String(p.price_basis || '').trim(),
                tax_treatment: String(p.tax_treatment || '').trim(),
                package_note: String(p.package_note || '').trim(),
                deliverables: (p.deliverables || []).map((d) => String(typeof d === 'string' ? d : d.deliverable_text || '').trim()),
            })),
            items: (snapshot.items || []).map((it) => ({
                product_id: it.product_id || null,
                description: String(it.description || '').trim(),
                hsn_sac: String(it.hsn_sac || '').trim(),
                unit: String(it.unit || 'Nos').trim(),
                quantity: Number(it.quantity || 0).toFixed(2),
                unit_price: Number(it.unit_price || 0).toFixed(2),
                discount_type: it.discount_type || 'PERCENTAGE',
                discount_value: Number(it.discount_value || 0).toFixed(2),
                tax_rate: Number(it.tax_rate || 0).toFixed(2),
                line_total: Number(it.line_total || 0).toFixed(2),
            })),
        };
        return crypto_1.default.createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
    }
    /**
     * Concurrency-safe version creation called inside an existing transaction (with parent row locked).
     * - First push -> version_number = 0, version_label = 'Original Quotation'
     * - Subsequent changed pushes -> version_number = 1, 2, 3... -> 'Version 1', 'Version 2', ...
     * - Subsequent unchanged pushes -> no new version created
     */
    static async recordPushedVersionInTx(conn, quotation, company, customer, userId, statusLabel = 'SENT') {
        const [existingVersions] = await conn.execute(`SELECT id, version_number, version_label, content_hash
       FROM quotation_versions
       WHERE quotation_id = ?
       ORDER BY version_number DESC
       LIMIT 1
       FOR UPDATE`, [quotation.id]);
        const snapshot = this.buildVersionSnapshot(quotation, company, customer);
        snapshot.status = statusLabel;
        const contentHash = this.computeBusinessContentHash(snapshot);
        if (existingVersions.length > 0) {
            const latest = existingVersions[0];
            if (latest.content_hash === contentHash) {
                return {
                    created: false,
                    versionId: latest.id,
                    version_number: latest.version_number,
                    version_label: latest.version_label,
                };
            }
        }
        const versionNumber = existingVersions.length === 0 ? 0 : Number(existingVersions[0].version_number) + 1;
        const versionLabel = versionNumber === 0 ? 'Original Quotation' : `Version ${versionNumber}`;
        snapshot.version_number = versionNumber;
        snapshot.version_label = versionLabel;
        const [insRes] = await conn.execute(`INSERT INTO quotation_versions (
        quotation_id, quotation_number, version_number, version_label,
        content_hash, snapshot_data, grand_total, status, created_by_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
            quotation.id,
            quotation.quotation_number,
            versionNumber,
            versionLabel,
            contentHash,
            JSON.stringify(snapshot),
            Number(snapshot.grand_total || 0),
            statusLabel,
            userId || null,
        ]);
        return {
            created: true,
            versionId: insRes.insertId,
            version_number: versionNumber,
            version_label: versionLabel,
        };
    }
    /**
     * Lists all committed pushed versions for a quotation (latest first).
     */
    static async listVersions(quotationId) {
        const rows = await (0, database_1.query)(`SELECT qv.id, qv.quotation_id, qv.quotation_number, qv.version_number, qv.version_label,
              qv.grand_total, qv.pdf_path, qv.status, qv.created_by_id, qv.created_at,
              u.name as created_by_name
       FROM quotation_versions qv
       LEFT JOIN users u ON qv.created_by_id = u.id
       WHERE qv.quotation_id = ?
       ORDER BY qv.version_number DESC`, [quotationId]);
        return rows;
    }
    /**
     * Retrieves a specific immutable version snapshot, enforcing ownership against quotationId.
     */
    static async getVersion(quotationId, versionId) {
        const rows = await (0, database_1.query)(`SELECT qv.*, u.name as created_by_name
       FROM quotation_versions qv
       LEFT JOIN users u ON qv.created_by_id = u.id
       WHERE qv.id = ? AND qv.quotation_id = ?`, [versionId, quotationId]);
        if (rows.length === 0) {
            throw {
                statusCode: 404,
                isOperational: true,
                message: 'Quotation version not found for this quotation.',
            };
        }
        const row = rows[0];
        let snapshot = {};
        try {
            snapshot = typeof row.snapshot_data === 'string' ? JSON.parse(row.snapshot_data) : row.snapshot_data;
        }
        catch {
            snapshot = {};
        }
        return {
            id: row.id,
            quotation_id: row.quotation_id,
            quotation_number: row.quotation_number,
            version_number: row.version_number,
            version_label: row.version_label,
            content_hash: row.content_hash,
            grand_total: Number(row.grand_total || 0),
            pdf_path: row.pdf_path,
            status: row.status,
            created_by_id: row.created_by_id,
            created_by_name: row.created_by_name,
            created_at: row.created_at,
            snapshot,
        };
    }
    static async setPdfPath(versionId, pdfPath) {
        await (0, database_1.query)('UPDATE quotation_versions SET pdf_path = ? WHERE id = ? AND (pdf_path IS NULL OR pdf_path = "")', [
            pdfPath,
            versionId,
        ]);
    }
}
exports.QuotationVersionService = QuotationVersionService;
