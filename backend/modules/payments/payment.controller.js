"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.paymentRouter = void 0;
const express_1 = require("express");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const multer_1 = __importDefault(require("multer"));
const payment_service_1 = require("./payment.service");
const pdf_service_1 = require("../pdf/pdf.service");
const auth_middleware_1 = require("../../middleware/auth.middleware");
if (!fs_1.default.existsSync(payment_service_1.PRIVATE_ATTACHMENT_DIR)) {
    fs_1.default.mkdirSync(payment_service_1.PRIVATE_ATTACHMENT_DIR, { recursive: true });
}
const attachmentStorage = multer_1.default.diskStorage({
    destination: (_req, _file, cb) => cb(null, payment_service_1.PRIVATE_ATTACHMENT_DIR),
    filename: (_req, file, cb) => {
        const ext = path_1.default.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '');
        cb(null, `payatt-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
    },
});
const uploadAttachments = (0, multer_1.default)({
    storage: attachmentStorage,
    limits: { fileSize: 5 * 1024 * 1024, files: 3 },
    fileFilter: (_req, file, cb) => {
        const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
        if (allowed.includes(file.mimetype)) {
            cb(null, true);
        }
        else {
            cb(new Error('Only PDF, PNG, JPEG, and WEBP files up to 5 MB are allowed.'));
        }
    },
});
const router = (0, express_1.Router)();
router.use(auth_middleware_1.authenticate, (0, auth_middleware_1.requireRole)(['ADMIN', 'ACCOUNTS']));
// GET /api/v1/payments - List payments (org-scoped)
router.get('/', async (req, res, next) => {
    try {
        const result = await payment_service_1.PaymentService.list({
            page: req.query.page ? parseInt(req.query.page, 10) : 1,
            limit: req.query.limit ? parseInt(req.query.limit, 10) : 20,
            invoiceId: req.query.invoiceId ? parseInt(req.query.invoiceId, 10) : undefined,
            search: req.query.search,
        }, req.organization.id);
        res.json({ success: true, ...result });
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/payments/drafts?invoiceId=...
router.get('/drafts', async (req, res, next) => {
    try {
        const invoiceId = Number(req.query.invoiceId);
        const drafts = await payment_service_1.PaymentService.listDraftsForInvoice(invoiceId, req.organization.id);
        res.json({ success: true, data: drafts });
    }
    catch (err) {
        next(err);
    }
});
// POST /api/v1/payments/drafts - Save or update payment draft
router.post('/drafts', (0, auth_middleware_1.requireRole)(['ADMIN', 'ACCOUNTS']), async (req, res, next) => {
    try {
        const draft = await payment_service_1.PaymentService.saveDraft({ ...req.body, userId: req.user.id }, req.organization.id);
        res.status(201).json({ success: true, data: draft });
    }
    catch (err) {
        next(err);
    }
});
// POST /api/v1/payments/:id/attachments - Upload up to 3 attachments (5MB each)
router.post('/:id/attachments', (0, auth_middleware_1.requireRole)(['ADMIN', 'ACCOUNTS']), uploadAttachments.array('files', 3), async (req, res, next) => {
    try {
        const files = req.files || [];
        const isDraft = req.query.draft === 'true';
        const saved = await payment_service_1.PaymentService.saveAttachments({
            organizationId: req.organization.id,
            paymentId: isDraft ? undefined : Number(req.params.id),
            paymentDraftId: isDraft ? Number(req.params.id) : undefined,
            files,
            userId: req.user.id,
        });
        res.status(201).json({ success: true, data: saved });
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/payments/attachments/:attachmentId - Secure org-scoped attachment download
router.get('/attachments/:attachmentId', async (req, res, next) => {
    try {
        const att = await payment_service_1.PaymentService.getAttachmentForDownload(Number(req.params.attachmentId), req.organization.id);
        if (!fs_1.default.existsSync(att.storage_path)) {
            res.status(404).json({ success: false, error: 'Attachment file missing on disk.' });
            return;
        }
        res.setHeader('Content-Type', att.mime_type);
        res.setHeader('Content-Disposition', `attachment; filename="${att.original_name}"`);
        res.sendFile(path_1.default.resolve(att.storage_path));
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/payments/:id - Retrieve single payment
router.get('/:id', async (req, res, next) => {
    try {
        const id = Number(req.params.id);
        const payment = await payment_service_1.PaymentService.getById(id, req.organization.id);
        res.json({ success: true, data: payment });
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/payments/:id/receipt/pdf - Stream payment receipt PDF
router.get('/:id/receipt/pdf', async (req, res, next) => {
    try {
        const id = Number(req.params.id);
        const { buffer, paymentNumber } = await pdf_service_1.PdfService.generatePaymentReceiptPdf(id, req.organization.id);
        const safeNum = String(paymentNumber || `PAY-${id}`).replace(/[^a-zA-Z0-9._-]/g, '_');
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="Payment-Receipt-${safeNum}.pdf"`);
        res.send(buffer);
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/payments/:id/receipt/preview-html - Stream rendered receipt HTML
router.get('/:id/receipt/preview-html', async (req, res, next) => {
    try {
        const id = Number(req.params.id);
        const html = await pdf_service_1.PdfService.getPaymentReceiptHtml(id, req.organization.id);
        res.setHeader('Content-Type', 'text/html');
        res.send(html);
    }
    catch (err) {
        next(err);
    }
});
// POST /api/v1/payments - Record a payment
router.post('/', (0, auth_middleware_1.requireRole)(['ADMIN', 'ACCOUNTS']), async (req, res, next) => {
    try {
        const payment = await payment_service_1.PaymentService.recordPayment({
            ...req.body,
            userId: req.user.id,
        }, req.organization.id);
        res.status(201).json({ success: true, data: payment });
    }
    catch (err) {
        next(err);
    }
});
// POST /api/v1/payments/:id/reverse - Authorized reversal
router.post('/:id/reverse', (0, auth_middleware_1.requireRole)(['ADMIN', 'ACCOUNTS']), async (req, res, next) => {
    try {
        const result = await payment_service_1.PaymentService.reversePayment(Number(req.params.id), req.body.reason, req.user.id, req.organization.id);
        res.json({ success: true, data: result });
    }
    catch (err) {
        next(err);
    }
});
exports.paymentRouter = router;
