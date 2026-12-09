"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PdfService = void 0;
const puppeteer_core_1 = __importDefault(require("puppeteer-core"));
const crypto_1 = __importDefault(require("crypto"));
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const environment_1 = require("../../config/environment");
const logger_1 = require("../../utils/logger");
const database_1 = require("../../config/database");
const quotation_service_1 = require("../quotations/quotation.service");
const quotation_version_service_1 = require("../quotations/quotation-version.service");
const invoice_service_1 = require("../invoices/invoice.service");
const payment_service_1 = require("../payments/payment.service");
const report_service_1 = require("../reports/report.service");
const company_service_1 = require("../company/company.service");
const customer_service_1 = require("../customers/customer.service");
const quotation_template_1 = require("./templates/quotation-template");
const invoice_template_1 = require("./templates/invoice-template");
const payment_receipt_template_1 = require("./templates/payment-receipt-template");
const customer_statement_template_1 = require("./templates/customer-statement-template");
const delivery_packing_template_1 = require("./templates/delivery-packing-template");
class PdfService {
    static browserPromise = null;
    static async getBrowser() {
        if (!this.browserPromise) {
            logger_1.logger.info(`Launching PDF rendering engine via browser at: ${environment_1.config.puppeteerExecutablePath}`);
            this.browserPromise = puppeteer_core_1.default.launch({
                executablePath: environment_1.config.puppeteerExecutablePath,
                headless: true,
                args: [
                    '--no-sandbox',
                    '--disable-setuid-sandbox',
                    '--disable-dev-shm-usage',
                    '--disable-gpu',
                    '--font-render-hinting=none',
                ],
            });
        }
        return this.browserPromise;
    }
    static async getQuotationHtml(quotationId, organizationId = 1) {
        const quotation = await quotation_service_1.QuotationService.getById(quotationId, organizationId);
        // Use snapshot if present and valid, otherwise live profile
        const company = quotation.company_snapshot && typeof quotation.company_snapshot === 'object'
            ? quotation.company_snapshot
            : await company_service_1.CompanyService.getProfile(organizationId);
        const customer = quotation.customer_snapshot && typeof quotation.customer_snapshot === 'object'
            ? quotation.customer_snapshot
            : await customer_service_1.CustomerService.getById(quotation.customer_id, organizationId);
        return (0, quotation_template_1.renderQuotationHtml)({ quotation, company, customer });
    }
    static async getQuotationVersionHtml(quotationId, versionId) {
        const version = await quotation_version_service_1.QuotationVersionService.getVersion(quotationId, versionId);
        const snapshot = version.snapshot || {};
        snapshot.version_number = version.version_number;
        snapshot.version_label = version.version_label;
        const company = snapshot.company_snapshot && typeof snapshot.company_snapshot === 'object'
            ? snapshot.company_snapshot
            : await company_service_1.CompanyService.getProfile();
        const customer = snapshot.customer_snapshot && typeof snapshot.customer_snapshot === 'object'
            ? snapshot.customer_snapshot
            : await customer_service_1.CustomerService.getById(snapshot.customer_id);
        return (0, quotation_template_1.renderQuotationHtml)({ quotation: snapshot, company, customer });
    }
    static async generateQuotationVersionPdf(quotationId, versionId) {
        const version = await quotation_version_service_1.QuotationVersionService.getVersion(quotationId, versionId);
        // If an immutable version PDF already exists on disk, return it directly
        if (version.pdf_path) {
            const existingDiskPath = path_1.default.join(environment_1.config.uploadDir, version.pdf_path.replace(/^\/uploads\//, ''));
            if (fs_1.default.existsSync(existingDiskPath)) {
                return { buffer: fs_1.default.readFileSync(existingDiskPath), version };
            }
        }
        const html = await this.getQuotationVersionHtml(quotationId, versionId);
        const buffer = await this.renderHtmlToPdf(html);
        const hash = crypto_1.default.createHash('sha256').update(buffer).digest('hex');
        const pdfDir = path_1.default.join(environment_1.config.uploadDir, 'pdfs');
        if (!fs_1.default.existsSync(pdfDir)) {
            fs_1.default.mkdirSync(pdfDir, { recursive: true });
        }
        const filename = `quote-${quotationId}-v${version.version_number}-${Date.now()}.pdf`;
        const fullPath = path_1.default.join(pdfDir, filename);
        fs_1.default.writeFileSync(fullPath, buffer);
        const relPath = `/uploads/pdfs/${filename}`;
        await (0, database_1.query)(`INSERT INTO document_files (entity_type, entity_id, file_path, file_hash, version, file_size)
       VALUES ('QUOTATION', ?, ?, ?, ?, ?)`, [quotationId, relPath, hash, version.version_number, buffer.length]);
        await quotation_version_service_1.QuotationVersionService.setPdfPath(version.id, relPath);
        return { buffer, version };
    }
    static async getInvoiceHtml(invoiceId, organizationId = 1) {
        const invoice = await invoice_service_1.InvoiceService.getById(invoiceId, organizationId);
        const company = invoice.company_snapshot && typeof invoice.company_snapshot === 'object'
            ? invoice.company_snapshot
            : await company_service_1.CompanyService.getProfile(organizationId);
        const customer = invoice.customer_snapshot && typeof invoice.customer_snapshot === 'object'
            ? invoice.customer_snapshot
            : await customer_service_1.CustomerService.getById(invoice.customer_id, organizationId);
        return (0, invoice_template_1.renderInvoiceHtml)({ invoice, company, customer });
    }
    static async getDeliveryNoteHtml(invoiceId, organizationId = 1) {
        const invoice = await invoice_service_1.InvoiceService.getById(invoiceId, organizationId);
        const company = invoice.company_snapshot && typeof invoice.company_snapshot === 'object'
            ? invoice.company_snapshot
            : await company_service_1.CompanyService.getProfile(organizationId);
        const customer = invoice.customer_snapshot && typeof invoice.customer_snapshot === 'object'
            ? invoice.customer_snapshot
            : await customer_service_1.CustomerService.getById(invoice.customer_id, organizationId);
        return (0, delivery_packing_template_1.renderDeliveryOrPackingHtml)({ kind: 'DELIVERY_NOTE', invoice, company, customer });
    }
    static async getPackingSlipHtml(invoiceId, organizationId = 1) {
        const invoice = await invoice_service_1.InvoiceService.getById(invoiceId, organizationId);
        const company = invoice.company_snapshot && typeof invoice.company_snapshot === 'object'
            ? invoice.company_snapshot
            : await company_service_1.CompanyService.getProfile(organizationId);
        const customer = invoice.customer_snapshot && typeof invoice.customer_snapshot === 'object'
            ? invoice.customer_snapshot
            : await customer_service_1.CustomerService.getById(invoice.customer_id, organizationId);
        return (0, delivery_packing_template_1.renderDeliveryOrPackingHtml)({ kind: 'PACKING_SLIP', invoice, company, customer });
    }
    static async generateQuotationPdf(quotationId, organizationId = 1) {
        const html = await this.getQuotationHtml(quotationId, organizationId);
        const buffer = await this.renderHtmlToPdf(html);
        // Save metadata in document_files
        const hash = crypto_1.default.createHash('sha256').update(buffer).digest('hex');
        const pdfDir = path_1.default.join(environment_1.config.uploadDir, 'pdfs');
        if (!fs_1.default.existsSync(pdfDir)) {
            fs_1.default.mkdirSync(pdfDir, { recursive: true });
        }
        const filename = `quote-${quotationId}-${Date.now()}.pdf`;
        const fullPath = path_1.default.join(pdfDir, filename);
        fs_1.default.writeFileSync(fullPath, buffer);
        await (0, database_1.query)(`INSERT INTO document_files (organization_id, entity_type, entity_id, file_path, file_hash, file_size)
       VALUES (?, 'QUOTATION', ?, ?, ?, ?)`, [organizationId, quotationId, `/uploads/pdfs/${filename}`, hash, buffer.length]);
        return buffer;
    }
    static async generateInvoicePdf(invoiceId, organizationId = 1) {
        const html = await this.getInvoiceHtml(invoiceId, organizationId);
        const buffer = await this.renderHtmlToPdf(html);
        const hash = crypto_1.default.createHash('sha256').update(buffer).digest('hex');
        const pdfDir = path_1.default.join(environment_1.config.uploadDir, 'pdfs');
        if (!fs_1.default.existsSync(pdfDir)) {
            fs_1.default.mkdirSync(pdfDir, { recursive: true });
        }
        const filename = `invoice-${invoiceId}-${Date.now()}.pdf`;
        const fullPath = path_1.default.join(pdfDir, filename);
        fs_1.default.writeFileSync(fullPath, buffer);
        await (0, database_1.query)(`INSERT INTO document_files (organization_id, entity_type, entity_id, file_path, file_hash, file_size)
       VALUES (?, 'INVOICE', ?, ?, ?, ?)`, [organizationId, invoiceId, `/uploads/pdfs/${filename}`, hash, buffer.length]);
        return buffer;
    }
    static async getPaymentReceiptHtml(paymentId, organizationId = 1) {
        const receiptData = await payment_service_1.PaymentService.getReceiptData(paymentId, organizationId);
        return (0, payment_receipt_template_1.renderPaymentReceiptHtml)(receiptData);
    }
    static async generatePaymentReceiptPdf(paymentId, organizationId = 1) {
        const receiptData = await payment_service_1.PaymentService.getReceiptData(paymentId, organizationId);
        const html = (0, payment_receipt_template_1.renderPaymentReceiptHtml)(receiptData);
        const buffer = await this.renderHtmlToPdf(html);
        return {
            buffer,
            paymentNumber: receiptData.payment.payment_number,
        };
    }
    static async generateCustomerStatementPdf(params) {
        const statement = await report_service_1.ReportService.getCustomerStatement(params);
        if (statement.quotations.length === 0 && statement.invoices.length === 0) {
            throw {
                statusCode: 400,
                isOperational: true,
                message: 'No quotation or invoice records found for the selected customer and date range.',
            };
        }
        const company = await company_service_1.CompanyService.getProfile(params.organizationId || 1);
        const html = (0, customer_statement_template_1.renderCustomerStatementHtml)({ ...statement, company });
        const buffer = await this.renderHtmlToPdf(html);
        const safeCustomer = String(statement.customer.name || 'Customer')
            .trim()
            .replace(/[^a-zA-Z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '') || 'Customer';
        const safePeriod = String(statement.period.filenamePeriod || 'All_Dates')
            .replace(/[^a-zA-Z0-9_-]+/g, '_')
            .replace(/^_+|_+$/g, '') || 'All_Dates';
        return {
            buffer,
            filename: `Customer_Statement_${safeCustomer}_${safePeriod}.pdf`,
        };
    }
    static async renderHtmlToPdf(html) {
        const browser = await this.getBrowser();
        const page = await browser.newPage();
        try {
            await page.setContent(html, { waitUntil: 'networkidle0' });
            const pdf = await page.pdf({
                format: 'A4',
                printBackground: true,
                preferCSSPageSize: true,
                margin: {
                    top: '12mm',
                    right: '15mm',
                    bottom: '12mm',
                    left: '15mm',
                },
            });
            return Buffer.from(pdf);
        }
        finally {
            await page.close();
        }
    }
}
exports.PdfService = PdfService;
