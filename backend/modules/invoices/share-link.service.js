"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShareLinkService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const database_1 = require("../../config/database");
const invoice_service_1 = require("./invoice.service");
const pdf_service_1 = require("../pdf/pdf.service");
const company_service_1 = require("../company/company.service");
class ShareLinkService {
    static hashToken(token) {
        return crypto_1.default.createHash('sha256').update(token).digest('hex');
    }
    static async listForInvoice(invoiceId, organizationId) {
        await invoice_service_1.InvoiceService.getById(invoiceId, organizationId);
        return (0, database_1.query)(`SELECT id, visibility, expires_at, is_revoked, revoked_at, access_count, last_accessed_at, created_at
       FROM invoice_share_links
       WHERE invoice_id = ? AND organization_id = ?
       ORDER BY id DESC`, [invoiceId, organizationId]);
    }
    static async generateLink(params) {
        await invoice_service_1.InvoiceService.getById(params.invoiceId, params.organizationId);
        const visibility = params.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC';
        let expiresAtSql = null;
        if (!params.neverExpire) {
            if (!params.expiresAt) {
                throw { statusCode: 400, isOperational: true, message: 'Expiration date is required unless Set as never expire is checked.' };
            }
            const exp = new Date(params.expiresAt);
            if (Number.isNaN(exp.getTime())) {
                throw { statusCode: 400, isOperational: true, message: 'Invalid expiration date.' };
            }
            // Set end of day if date-only string provided
            if (/^\d{4}-\d{2}-\d{2}$/.test(params.expiresAt.trim())) {
                exp.setHours(23, 59, 59, 999);
            }
            if (exp.getTime() <= Date.now()) {
                throw { statusCode: 400, isOperational: true, message: 'Expiration date must be in the future.' };
            }
            expiresAtSql = exp;
        }
        const rawToken = crypto_1.default.randomBytes(32).toString('hex');
        const tokenHash = this.hashToken(rawToken);
        const res = await (0, database_1.query)(`INSERT INTO invoice_share_links
       (organization_id, invoice_id, token_hash, visibility, expires_at, created_by_id)
       VALUES (?, ?, ?, ?, ?, ?)`, [params.organizationId, params.invoiceId, tokenHash, visibility, expiresAtSql, params.userId]);
        await (0, database_1.query)(`INSERT INTO audit_logs (organization_id, user_id, action, entity_type, entity_id, new_values)
       VALUES (?, ?, 'GENERATE_SHARE_LINK', 'INVOICE', ?, ?)`, [
            params.organizationId,
            params.userId,
            params.invoiceId,
            JSON.stringify({ share_link_id: res.insertId, visibility, expires_at: expiresAtSql }),
        ]);
        const baseUrl = (params.publicBaseUrl || '').replace(/\/$/, '');
        const shareUrl = `${baseUrl}/shared/invoices/${rawToken}`;
        return {
            id: res.insertId,
            token: rawToken,
            shareUrl,
            visibility,
            expiresAt: expiresAtSql,
            neverExpire: Boolean(params.neverExpire),
        };
    }
    static async disableAllActiveLinks(invoiceId, organizationId, userId) {
        await invoice_service_1.InvoiceService.getById(invoiceId, organizationId);
        const res = await (0, database_1.query)(`UPDATE invoice_share_links
       SET is_revoked = TRUE, revoked_at = NOW()
       WHERE invoice_id = ? AND organization_id = ? AND is_revoked = FALSE`, [invoiceId, organizationId]);
        await (0, database_1.query)(`INSERT INTO audit_logs (organization_id, user_id, action, entity_type, entity_id, new_values)
       VALUES (?, ?, 'REVOKE_SHARE_LINKS', 'INVOICE', ?, ?)`, [organizationId, userId, invoiceId, JSON.stringify({ revokedCount: res.affectedRows || 0 })]);
        return { revokedCount: res.affectedRows || 0 };
    }
    static async resolveToken(rawToken, authenticatedOrgId) {
        if (!rawToken || rawToken.length < 16) {
            throw { statusCode: 404, isOperational: true, message: 'Share link is invalid.' };
        }
        const tokenHash = this.hashToken(rawToken);
        const rows = await (0, database_1.query)('SELECT * FROM invoice_share_links WHERE token_hash = ? LIMIT 1', [tokenHash]);
        if (rows.length === 0) {
            throw { statusCode: 404, isOperational: true, message: 'Share link not found.' };
        }
        const link = rows[0];
        if (link.is_revoked) {
            throw { statusCode: 410, isOperational: true, message: 'This share link has been revoked.' };
        }
        if (link.expires_at && new Date(link.expires_at).getTime() <= Date.now()) {
            throw { statusCode: 410, isOperational: true, message: 'This share link has expired.' };
        }
        if (link.visibility === 'PRIVATE') {
            if (!authenticatedOrgId) {
                throw { statusCode: 401, isOperational: true, message: 'Authentication required to view this private invoice link.' };
            }
            if (authenticatedOrgId !== link.organization_id) {
                throw { statusCode: 403, isOperational: true, message: 'Forbidden: cross-organization share link access denied.' };
            }
        }
        await (0, database_1.query)('UPDATE invoice_share_links SET access_count = access_count + 1, last_accessed_at = NOW() WHERE id = ?', [link.id]);
        const invoice = await invoice_service_1.InvoiceService.getById(link.invoice_id, link.organization_id);
        const company = invoice.company_snapshot && typeof invoice.company_snapshot === 'object'
            ? invoice.company_snapshot
            : await company_service_1.CompanyService.getProfile(link.organization_id);
        return { link, invoice, company };
    }
    static async getPublicHtml(rawToken, authenticatedOrgId) {
        const { link } = await this.resolveToken(rawToken, authenticatedOrgId);
        return pdf_service_1.PdfService.getInvoiceHtml(link.invoice_id, link.organization_id);
    }
    static async getPublicPdf(rawToken, authenticatedOrgId) {
        const { link, invoice } = await this.resolveToken(rawToken, authenticatedOrgId);
        const buffer = await pdf_service_1.PdfService.generateInvoicePdf(link.invoice_id, link.organization_id);
        return { buffer, invoiceNumber: invoice.invoice_number };
    }
}
exports.ShareLinkService = ShareLinkService;
