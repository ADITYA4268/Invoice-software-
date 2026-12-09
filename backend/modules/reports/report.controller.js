"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.reportRouter = void 0;
const express_1 = require("express");
const report_service_1 = require("./report.service");
const pdf_service_1 = require("../pdf/pdf.service");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.authenticate);
// GET /api/v1/reports/quotations
router.get('/quotations', async (req, res, next) => {
    try {
        const { startDate, endDate } = req.query;
        const data = await report_service_1.ReportService.getQuotationRegister(startDate, endDate, req.organization.id);
        res.json({ success: true, data });
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/reports/invoices
router.get('/invoices', async (req, res, next) => {
    try {
        const { startDate, endDate } = req.query;
        const data = await report_service_1.ReportService.getInvoiceRegister(startDate, endDate, req.organization.id);
        res.json({ success: true, data });
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/reports/customers
router.get('/customers', async (req, res, next) => {
    try {
        const data = await report_service_1.ReportService.getCustomerWiseSummary(req.organization.id);
        res.json({ success: true, data });
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/reports/payments
router.get('/payments', async (req, res, next) => {
    try {
        const { startDate, endDate } = req.query;
        const data = await report_service_1.ReportService.getPaymentRegister(startDate, endDate, req.organization.id);
        res.json({ success: true, data });
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/reports/outstanding
router.get('/outstanding', async (req, res, next) => {
    try {
        const data = await report_service_1.ReportService.getOutstandingReport(req.organization.id);
        res.json({ success: true, data });
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/reports/customer-statement
router.get('/customer-statement', async (req, res, next) => {
    try {
        const data = await report_service_1.ReportService.getCustomerStatement({
            customerId: Number(req.query.customerId),
            organizationId: req.organization.id,
            dateMode: req.query.dateMode,
            exactDate: req.query.exactDate,
            month: req.query.month,
            year: req.query.year,
            startDate: req.query.startDate,
            endDate: req.query.endDate,
        });
        res.json({ success: true, data });
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/reports/customer-statement/pdf
router.get('/customer-statement/pdf', async (req, res, next) => {
    try {
        const { buffer, filename } = await pdf_service_1.PdfService.generateCustomerStatementPdf({
            customerId: Number(req.query.customerId),
            organizationId: req.organization.id,
            dateMode: req.query.dateMode,
            exactDate: req.query.exactDate,
            month: req.query.month,
            year: req.query.year,
            startDate: req.query.startDate,
            endDate: req.query.endDate,
        });
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.send(buffer);
    }
    catch (err) {
        next(err);
    }
});
exports.reportRouter = router;
