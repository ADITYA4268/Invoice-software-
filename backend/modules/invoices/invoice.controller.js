"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.invoiceRouter = void 0;
const express_1 = require("express");
const invoice_service_1 = require("./invoice.service");
const share_link_service_1 = require("./share-link.service");
const debit_note_service_1 = require("./debit-note.service");
const email_service_1 = require("../emails/email.service");
const invoice_schemas_1 = require("./invoice.schemas");
const validation_middleware_1 = require("../../middleware/validation.middleware");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const pdf_service_1 = require("../pdf/pdf.service");
const date_filter_1 = require("../../utils/date-filter");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.authenticate, (0, auth_middleware_1.requireRole)(['ADMIN', 'ACCOUNTS']));
// GET /api/v1/invoices - List with pagination, search, filters (org-scoped)
router.get('/', async (req, res, next) => {
    try {
        const dateRange = (0, date_filter_1.resolveDateFilter)({
            dateMode: req.query.dateMode,
            exactDate: req.query.exactDate,
            month: req.query.month,
            year: req.query.year,
            startDate: req.query.startDate,
            endDate: req.query.endDate,
        });
        const result = await invoice_service_1.InvoiceService.list({
            page: req.query.page ? parseInt(req.query.page, 10) : 1,
            limit: req.query.limit ? parseInt(req.query.limit, 10) : 20,
            search: req.query.search,
            status: req.query.status,
            paymentStatus: req.query.paymentStatus,
            customerId: req.query.customerId ? parseInt(req.query.customerId, 10) : undefined,
            startDate: dateRange.startDate,
            endDate: dateRange.endDate,
            sortBy: req.query.sortBy,
            sortOrder: req.query.sortOrder || 'DESC',
        }, req.organization.id);
        res.json({ success: true, ...result });
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/invoices/:id
router.get('/:id', async (req, res, next) => {
    try {
        const invoice = await invoice_service_1.InvoiceService.getById(Number(req.params.id), req.organization.id);
        res.json({ success: true, data: invoice });
    }
    catch (err) {
        next(err);
    }
});
// POST /api/v1/invoices - Create draft invoice
router.post('/', (0, validation_middleware_1.validateBody)(invoice_schemas_1.invoiceCreateSchema), async (req, res, next) => {
    try {
        const created = await invoice_service_1.InvoiceService.create(req.body, req.user.id, req.organization.id);
        res.status(201).json({ success: true, data: created });
    }
    catch (err) {
        next(err);
    }
});
// PUT /api/v1/invoices/:id - Update draft invoice
router.put('/:id', (0, validation_middleware_1.validateBody)(invoice_schemas_1.invoiceUpdateSchema), async (req, res, next) => {
    try {
        const updated = await invoice_service_1.InvoiceService.update(Number(req.params.id), req.body, req.user.id, req.organization.id);
        res.json({ success: true, data: updated });
    }
    catch (err) {
        next(err);
    }
});
// DELETE /api/v1/invoices/:id - Delete DRAFT invoice
router.delete('/:id', async (req, res, next) => {
    try {
        const result = await invoice_service_1.InvoiceService.deleteDraft(Number(req.params.id), req.user.id, req.organization.id);
        res.json({ success: true, data: result });
    }
    catch (err) {
        next(err);
    }
});
// POST /api/v1/invoices/:id/clone - Clone invoice to new draft
router.post('/:id/clone', async (req, res, next) => {
    try {
        const cloned = await invoice_service_1.InvoiceService.clone(Number(req.params.id), req.user.id, req.organization.id);
        res.status(201).json({ success: true, data: cloned });
    }
    catch (err) {
        next(err);
    }
});
// POST /api/v1/invoices/:id/issue - Assign final sequential invoice number and freeze snapshot
router.post('/:id/issue', async (req, res, next) => {
    try {
        const issued = await invoice_service_1.InvoiceService.issue(Number(req.params.id), req.user.id, req.organization.id);
        res.json({ success: true, data: issued });
    }
    catch (err) {
        next(err);
    }
});
// POST /api/v1/invoices/convert-quotation/:quotationId
router.post('/convert-quotation/:quotationId', async (req, res, next) => {
    try {
        const invoice = await invoice_service_1.InvoiceService.convertFromQuotation(Number(req.params.quotationId), req.user.id, req.organization.id);
        res.status(201).json({ success: true, data: invoice });
    }
    catch (err) {
        next(err);
    }
});
// POST /api/v1/invoices/:id/cancel
router.post('/:id/cancel', (0, auth_middleware_1.requireRole)(['ADMIN', 'ACCOUNTS']), async (req, res, next) => {
    try {
        const cancelled = await invoice_service_1.InvoiceService.cancel(Number(req.params.id), req.body.reason, req.user.id, req.organization.id);
        res.json({ success: true, data: cancelled });
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/invoices/:id/pdf - Stream PDF
router.get('/:id/pdf', async (req, res, next) => {
    try {
        const pdfBuffer = await pdf_service_1.PdfService.generateInvoicePdf(Number(req.params.id), req.organization.id);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename="invoice-${req.params.id}.pdf"`);
        res.send(pdfBuffer);
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/invoices/:id/preview-html - Stream rendered HTML
router.get('/:id/preview-html', async (req, res, next) => {
    try {
        const html = await pdf_service_1.PdfService.getInvoiceHtml(Number(req.params.id), req.organization.id);
        res.setHeader('Content-Type', 'text/html');
        res.send(html);
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/invoices/:id/delivery-note/preview-html
router.get('/:id/delivery-note/preview-html', async (req, res, next) => {
    try {
        const html = await pdf_service_1.PdfService.getDeliveryNoteHtml(Number(req.params.id), req.organization.id);
        res.setHeader('Content-Type', 'text/html');
        res.send(html);
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/invoices/:id/packing-slip/preview-html
router.get('/:id/packing-slip/preview-html', async (req, res, next) => {
    try {
        const html = await pdf_service_1.PdfService.getPackingSlipHtml(Number(req.params.id), req.organization.id);
        res.setHeader('Content-Type', 'text/html');
        res.send(html);
    }
    catch (err) {
        next(err);
    }
});
// ==================== EMAILS & REMINDERS ====================
router.get('/:id/emails', async (req, res, next) => {
    try {
        const summary = await email_service_1.EmailService.getInvoiceEmailSummary(Number(req.params.id), req.organization.id);
        res.json({ success: true, data: summary });
    }
    catch (err) {
        next(err);
    }
});
router.post('/:id/emails/send', async (req, res, next) => {
    try {
        const result = await email_service_1.EmailService.sendInvoiceEmail({
            invoiceId: Number(req.params.id),
            organizationId: req.organization.id,
            userId: req.user.id,
            to: req.body.to,
            cc: req.body.cc,
            bcc: req.body.bcc,
            subject: req.body.subject,
            body: req.body.body,
            saveNewEmailsToCustomer: req.body.saveNewEmailsToCustomer,
            enableReminders: req.body.enableReminders,
        });
        res.json({ success: true, data: result });
    }
    catch (err) {
        next(err);
    }
});
router.post('/:id/emails/reminder-toggle', async (req, res, next) => {
    try {
        const updated = await email_service_1.EmailService.setReminderEnabled(Number(req.params.id), Boolean(req.body.enabled), req.organization.id);
        res.json({ success: true, data: updated });
    }
    catch (err) {
        next(err);
    }
});
router.post('/:id/emails/:logId/retry', async (req, res, next) => {
    try {
        const result = await email_service_1.EmailService.retryFailedEmail(Number(req.params.logId), req.user.id, req.organization.id);
        res.json({ success: true, data: result });
    }
    catch (err) {
        next(err);
    }
});
// ==================== SHARE LINKS ====================
router.get('/:id/share-links', async (req, res, next) => {
    try {
        const links = await share_link_service_1.ShareLinkService.listForInvoice(Number(req.params.id), req.organization.id);
        res.json({ success: true, data: links });
    }
    catch (err) {
        next(err);
    }
});
router.post('/:id/share-links', async (req, res, next) => {
    try {
        const originHeader = req.headers.origin || `${req.protocol}://${req.get('host')}`;
        const created = await share_link_service_1.ShareLinkService.generateLink({
            invoiceId: Number(req.params.id),
            organizationId: req.organization.id,
            userId: req.user.id,
            visibility: req.body.visibility,
            expiresAt: req.body.expiresAt || req.body.expires_at,
            neverExpire: Boolean(req.body.neverExpire || req.body.never_expire),
            publicBaseUrl: req.body.publicBaseUrl || String(originHeader),
        });
        res.status(201).json({ success: true, data: created });
    }
    catch (err) {
        next(err);
    }
});
router.post('/:id/share-links/disable-all', async (req, res, next) => {
    try {
        const result = await share_link_service_1.ShareLinkService.disableAllActiveLinks(Number(req.params.id), req.organization.id, req.user.id);
        res.json({ success: true, data: result });
    }
    catch (err) {
        next(err);
    }
});
// ==================== DEBIT NOTES ====================
router.get('/:id/debit-notes', async (req, res, next) => {
    try {
        const list = await debit_note_service_1.DebitNoteService.listForInvoice(Number(req.params.id), req.organization.id);
        res.json({ success: true, data: list });
    }
    catch (err) {
        next(err);
    }
});
router.post('/:id/debit-notes', async (req, res, next) => {
    try {
        const dn = await debit_note_service_1.DebitNoteService.createFromInvoice({
            invoiceId: Number(req.params.id),
            organizationId: req.organization.id,
            userId: req.user.id,
            issueDate: req.body.issue_date,
            reason: req.body.reason,
            items: req.body.items,
        });
        res.status(201).json({ success: true, data: dn });
    }
    catch (err) {
        next(err);
    }
});
router.get('/:id/debit-notes/:dnId/preview-html', async (req, res, next) => {
    try {
        const html = await debit_note_service_1.DebitNoteService.renderHtml(Number(req.params.dnId), req.organization.id);
        res.setHeader('Content-Type', 'text/html');
        res.send(html);
    }
    catch (err) {
        next(err);
    }
});
exports.invoiceRouter = router;
