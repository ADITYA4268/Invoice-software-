"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.quotationRouter = void 0;
const express_1 = require("express");
const quotation_service_1 = require("./quotation.service");
const quotation_version_service_1 = require("./quotation-version.service");
const quotation_schemas_1 = require("./quotation.schemas");
const validation_middleware_1 = require("../../middleware/validation.middleware");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const pdf_service_1 = require("../pdf/pdf.service");
const date_filter_1 = require("../../utils/date-filter");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.authenticate);
// GET /api/v1/quotations - List with pagination, filters, search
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
        const result = await quotation_service_1.QuotationService.list({
            page: req.query.page ? parseInt(req.query.page, 10) : 1,
            limit: req.query.limit ? parseInt(req.query.limit, 10) : 20,
            search: req.query.search,
            status: req.query.status,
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
// GET /api/v1/quotations/:id - Detail
router.get('/:id', async (req, res, next) => {
    try {
        const quotation = await quotation_service_1.QuotationService.getById(Number(req.params.id), req.organization.id);
        res.json({ success: true, data: quotation });
    }
    catch (err) {
        next(err);
    }
});
// POST /api/v1/quotations - Create draft
router.post('/', (0, validation_middleware_1.validateBody)(quotation_schemas_1.quotationCreateSchema), async (req, res, next) => {
    try {
        const created = await quotation_service_1.QuotationService.create(req.body, req.user.id, req.organization.id);
        res.status(201).json({ success: true, data: created });
    }
    catch (err) {
        next(err);
    }
});
// PUT /api/v1/quotations/:id - Update draft
router.put('/:id', (0, validation_middleware_1.validateBody)(quotation_schemas_1.quotationCreateSchema.partial()), async (req, res, next) => {
    try {
        const updated = await quotation_service_1.QuotationService.update(Number(req.params.id), req.body, req.organization.id);
        res.json({ success: true, data: updated });
    }
    catch (err) {
        next(err);
    }
});
// POST /api/v1/quotations/:id/issue - Assign number and issue
router.post('/:id/issue', async (req, res, next) => {
    try {
        const issued = await quotation_service_1.QuotationService.issue(Number(req.params.id), req.user.id, req.organization.id);
        res.json({ success: true, data: issued });
    }
    catch (err) {
        next(err);
    }
});
// POST /api/v1/quotations/:id/mark-sent
router.post('/:id/mark-sent', async (req, res, next) => {
    try {
        const updated = await quotation_service_1.QuotationService.markSent(Number(req.params.id), req.user.id, req.organization.id);
        res.json({ success: true, data: updated });
    }
    catch (err) {
        next(err);
    }
});
// POST /api/v1/quotations/:id/accept
router.post('/:id/accept', async (req, res, next) => {
    try {
        const accepted = await quotation_service_1.QuotationService.accept(Number(req.params.id), req.organization.id);
        res.json({ success: true, data: accepted });
    }
    catch (err) {
        next(err);
    }
});
// POST /api/v1/quotations/:id/reject
router.post('/:id/reject', async (req, res, next) => {
    try {
        const rejected = await quotation_service_1.QuotationService.reject(Number(req.params.id), req.body.reason, req.organization.id);
        res.json({ success: true, data: rejected });
    }
    catch (err) {
        next(err);
    }
});
// POST /api/v1/quotations/:id/revise
router.post('/:id/revise', async (req, res, next) => {
    try {
        const revised = await quotation_service_1.QuotationService.revise(Number(req.params.id), req.body.reason, req.user.id, req.organization.id);
        res.json({ success: true, data: revised });
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/quotations/:id/versions - List version history (Original Quotation, Version 1, Version 2...)
router.get('/:id/versions', async (req, res, next) => {
    try {
        await quotation_service_1.QuotationService.getById(Number(req.params.id), req.organization.id);
        const versions = await quotation_version_service_1.QuotationVersionService.listVersions(Number(req.params.id));
        res.json({ success: true, data: versions });
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/quotations/:id/versions/:versionId - Immutable snapshot details for a specific version
router.get('/:id/versions/:versionId', async (req, res, next) => {
    try {
        await quotation_service_1.QuotationService.getById(Number(req.params.id), req.organization.id);
        const version = await quotation_version_service_1.QuotationVersionService.getVersion(Number(req.params.id), Number(req.params.versionId));
        res.json({ success: true, data: version });
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/quotations/:id/versions/:versionId/pdf - Download/stream version-specific PDF
router.get('/:id/versions/:versionId/pdf', async (req, res, next) => {
    try {
        await quotation_service_1.QuotationService.getById(Number(req.params.id), req.organization.id);
        const { buffer, version } = await pdf_service_1.PdfService.generateQuotationVersionPdf(Number(req.params.id), Number(req.params.versionId));
        const safeLabel = String(version.version_label || `v${version.version_number}`).replace(/\s+/g, '_');
        const safeNumber = String(version.quotation_number || `quotation-${req.params.id}`).replace(/\|/g, '_');
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename="${safeNumber}-${safeLabel}.pdf"`);
        res.send(buffer);
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/quotations/:id/versions/:versionId/preview-html - Print/preview HTML for specific version
router.get('/:id/versions/:versionId/preview-html', async (req, res, next) => {
    try {
        await quotation_service_1.QuotationService.getById(Number(req.params.id), req.organization.id);
        const html = await pdf_service_1.PdfService.getQuotationVersionHtml(Number(req.params.id), Number(req.params.versionId));
        res.setHeader('Content-Type', 'text/html');
        res.send(html);
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/quotations/:id/pdf - Stream PDF
router.get('/:id/pdf', async (req, res, next) => {
    try {
        const pdfBuffer = await pdf_service_1.PdfService.generateQuotationPdf(Number(req.params.id), req.organization.id);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename="quotation-${req.params.id}.pdf"`);
        res.send(pdfBuffer);
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/quotations/:id/preview-html - Stream rendered HTML for instant browser preview
router.get('/:id/preview-html', async (req, res, next) => {
    try {
        const html = await pdf_service_1.PdfService.getQuotationHtml(Number(req.params.id), req.organization.id);
        res.setHeader('Content-Type', 'text/html');
        res.send(html);
    }
    catch (err) {
        next(err);
    }
});
exports.quotationRouter = router;
