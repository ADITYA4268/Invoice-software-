"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const assert_1 = __importDefault(require("assert"));
const database_1 = require("../config/database");
const auth_service_1 = require("../modules/auth/auth.service");
const company_service_1 = require("../modules/company/company.service");
const customer_service_1 = require("../modules/customers/customer.service");
const catalog_service_1 = require("../modules/catalog/catalog.service");
const quotation_calculator_1 = require("../modules/quotations/quotation.calculator");
const quotation_service_1 = require("../modules/quotations/quotation.service");
const invoice_calculator_1 = require("../modules/invoices/invoice.calculator");
const invoice_service_1 = require("../modules/invoices/invoice.service");
const payment_service_1 = require("../modules/payments/payment.service");
const pdf_service_1 = require("../modules/pdf/pdf.service");
const number_to_words_1 = require("../utils/number-to-words");
async function runAllTests() {
    console.log('====================================================');
    console.log('  SEDNA TECHNOLOGIES SYSTEM - COMPREHENSIVE TEST SUITE');
    console.log('====================================================\n');
    let passed = 0;
    let failed = 0;
    async function test(name, fn) {
        try {
            await fn();
            console.log(`  ✓ [PASS] ${name}`);
            passed++;
        }
        catch (err) {
            console.error(`  ✗ [FAIL] ${name}:`, err.message);
            if (err.stack)
                console.error(err.stack);
            failed++;
        }
    }
    // 1. Number to words unit tests
    await test('NumberToIndianWords: Zero and Basic Numbers', async () => {
        assert_1.default.strictEqual((0, number_to_words_1.numberToIndianWords)(0), 'Rupees Zero Only');
        assert_1.default.strictEqual((0, number_to_words_1.numberToIndianWords)(15000), 'Rupees Fifteen Thousand Only');
        assert_1.default.strictEqual((0, number_to_words_1.numberToIndianWords)(24000), 'Rupees Twenty Four Thousand Only');
        assert_1.default.strictEqual((0, number_to_words_1.numberToIndianWords)(9000), 'Rupees Nine Thousand Only');
    });
    await test('NumberToIndianWords: Lakhs, Crores, and Paise', async () => {
        assert_1.default.strictEqual((0, number_to_words_1.numberToIndianWords)(125000), 'Rupees One Lakh Twenty Five Thousand Only');
        assert_1.default.strictEqual((0, number_to_words_1.numberToIndianWords)(15420.5), 'Rupees Fifteen Thousand Four Hundred Twenty and Fifty Paise Only');
    });
    // 2. Package Mode Quotation Calculator
    await test('QuotationCalculator: Package Mode (matching Q-508.docx)', async () => {
        const calc = quotation_calculator_1.QuotationCalculator.calculatePackageMode({
            packages: [
                {
                    heading: '1. Basic Digital Marketing Package',
                    package_price: 15000,
                    deliverables: ['40 Social Media Creative Designs', '10 Reels Creation'],
                },
                {
                    heading: '2. Google Business Profile (GBP) Package',
                    package_price: 9000,
                    deliverables: ['Google Business Profile Setup & Verification'],
                },
            ],
            overallDiscountValue: 0,
            taxRate: 0, // GST extra
        });
        assert_1.default.strictEqual(calc.subtotal, 24000);
        assert_1.default.strictEqual(calc.tax_amount, 0);
        assert_1.default.strictEqual(calc.grand_total, 24000);
        assert_1.default.strictEqual(calc.amount_in_words, 'Rupees Twenty Four Thousand Only');
        assert_1.default.strictEqual(calc.packages?.length, 2);
    });
    // 3. Itemized Quotation Calculator
    await test('QuotationCalculator: Itemized Mode with Discount & Tax', async () => {
        const calc = quotation_calculator_1.QuotationCalculator.calculateItemizedMode({
            items: [
                {
                    description: 'Website Development',
                    quantity: 1,
                    unit_price: 20000,
                    discount_type: 'FIXED',
                    discount_value: 2000,
                    tax_rate: 18,
                },
            ],
            overallDiscountValue: 0,
            shippingOrCharges: 500,
        });
        // 20000 - 2000 = 18000 taxable. 18% of 18000 = 3240 tax. 18000 + 3240 + 500 = 21740.
        assert_1.default.strictEqual(calc.subtotal, 20000);
        assert_1.default.strictEqual(calc.taxable_amount, 18000);
        assert_1.default.strictEqual(calc.tax_amount, 3240);
        assert_1.default.strictEqual(calc.grand_total, 21740);
    });
    // 4. GST Intra-State vs Inter-State Calculation
    await test('InvoiceCalculator: Intra-State Split (CGST + SGST)', async () => {
        const calc = invoice_calculator_1.InvoiceCalculator.calculate({
            items: [
                {
                    description: 'Cloud Consulting',
                    quantity: 1,
                    unit_price: 10000,
                    tax_rate: 18,
                },
            ],
            supplierStateCode: '27',
            placeOfSupplyStateCode: '27',
            isGstRegistered: true,
        });
        assert_1.default.strictEqual(calc.subtotal, 10000);
        assert_1.default.strictEqual(calc.cgst_amount, 900);
        assert_1.default.strictEqual(calc.sgst_amount, 900);
        assert_1.default.strictEqual(calc.igst_amount, 0);
        assert_1.default.strictEqual(calc.total_tax_amount, 1800);
        assert_1.default.strictEqual(calc.grand_total, 11800);
    });
    await test('InvoiceCalculator: Inter-State (IGST)', async () => {
        const calc = invoice_calculator_1.InvoiceCalculator.calculate({
            items: [
                {
                    description: 'Cloud Consulting',
                    quantity: 1,
                    unit_price: 10000,
                    tax_rate: 18,
                },
            ],
            supplierStateCode: '27',
            placeOfSupplyStateCode: '29', // Karnataka
            isGstRegistered: true,
        });
        assert_1.default.strictEqual(calc.cgst_amount, 0);
        assert_1.default.strictEqual(calc.sgst_amount, 0);
        assert_1.default.strictEqual(calc.igst_amount, 1800);
        assert_1.default.strictEqual(calc.grand_total, 11800);
    });
    // 5. Authentication & Login
    let adminToken = '';
    await test('AuthService: Login with seeded admin credentials', async () => {
        const res = await auth_service_1.AuthService.login('admin@sednainfosystems.com', 'SednaAdmin@2026!');
        assert_1.default.ok(res.token);
        assert_1.default.strictEqual(res.user.role, 'ADMIN');
        adminToken = res.token;
    });
    // 6. Company Profile
    await test('CompanyService: Verify profile prefilled from Q-508.docx', async () => {
        const profile = await company_service_1.CompanyService.getProfile();
        assert_1.default.strictEqual(profile.legal_name, 'Sedna Technologies');
        assert_1.default.strictEqual(profile.phone1, '9421830074');
        assert_1.default.ok(profile.address_line1.includes('Jai Industrial Estate'));
    });
    // 7. Customers Management & Duplicates
    let testCustomerId = 0;
    await test('CustomerService: Duplicate checking and creation', async () => {
        const dups = await customer_service_1.CustomerService.checkDuplicates('Kumkum mattresses', '9421830074');
        assert_1.default.ok(dups.length > 0, 'Should find existing Kumkum mattresses demo customer');
        const created = await customer_service_1.CustomerService.create({
            name: 'Apex Infotech Solutions',
            contact_person: 'Mr. Rohan Sharma',
            phone: '9820011223',
            email: 'rohan@apexsolutions.example.com',
            billing_address: '401 Platina Tower, Bandra Kurla Complex',
            city: 'Mumbai',
            state: 'Maharashtra',
            state_code: '27',
        });
        assert_1.default.ok(created.id);
        assert_1.default.strictEqual(created.name, 'Apex Infotech Solutions');
        testCustomerId = created.id;
    });
    // 8. Catalog Packages
    await test('CatalogService: Retrieve seeded packages with deliverables', async () => {
        const packages = await catalog_service_1.CatalogService.listPackages({});
        assert_1.default.ok(packages.length >= 2);
        const bdm = packages.find((p) => p.code === 'PKG-BDM-1YR');
        assert_1.default.ok(bdm);
        assert_1.default.strictEqual(Number(bdm.price), 15000);
        assert_1.default.ok(bdm.deliverables.length >= 4);
    });
    // 9. Quotation Lifecycle & Reference Verification
    let createdQuotationId = 0;
    await test('QuotationService: Create draft quotation and issue with sequence', async () => {
        const draft = await quotation_service_1.QuotationService.create({
            customer_id: testCustomerId,
            quotation_title: 'DIGITAL MARKETING & SEO QUOTATION',
            subject: 'Annual Digital Marketing Campaign for Apex Solutions',
            mode: 'PACKAGE',
            packages: [
                {
                    heading: '1. Basic Digital Marketing Package',
                    duration: '1 Year',
                    package_price: 15000,
                    deliverables: ['40 Social Media Creative Designs', '10 Reels Creation'],
                },
            ],
        }, 1);
        assert_1.default.ok(draft.id);
        assert_1.default.strictEqual(draft.status, 'DRAFT');
        assert_1.default.strictEqual(Number(draft.grand_total), 15000);
        createdQuotationId = draft.id;
        // Issue quotation
        const issued = await quotation_service_1.QuotationService.issue(createdQuotationId, 1);
        assert_1.default.strictEqual(issued.status, 'SENT');
        assert_1.default.ok(issued.quotation_number.startsWith('GL|'));
        assert_1.default.ok(issued.customer_snapshot);
        assert_1.default.ok(issued.company_snapshot);
    });
    // 10. Accept & Convert Quotation to Invoice
    let createdInvoiceId = 0;
    await test('InvoiceService: Convert accepted quotation to invoice', async () => {
        await quotation_service_1.QuotationService.accept(createdQuotationId);
        const quoteAfterAccept = await quotation_service_1.QuotationService.getById(createdQuotationId);
        assert_1.default.strictEqual(quoteAfterAccept.status, 'ACCEPTED');
        const invoice = await invoice_service_1.InvoiceService.convertFromQuotation(createdQuotationId, 1);
        assert_1.default.ok(invoice.id);
        assert_1.default.strictEqual(invoice.quotation_id, createdQuotationId);
        assert_1.default.strictEqual(Number(invoice.grand_total), 15000);
        assert_1.default.strictEqual(Number(invoice.balance_due), 15000);
        createdInvoiceId = invoice.id;
        // Verify idempotent repeat conversion is prevented
        let threwError = false;
        try {
            await invoice_service_1.InvoiceService.convertFromQuotation(createdQuotationId, 1);
        }
        catch {
            threwError = true;
        }
        assert_1.default.ok(threwError, 'Repeat conversion must be prevented');
    });
    // 11. Payments & Ledger
    await test('PaymentService: Record partial payment and check balance', async () => {
        // Record partial payment of 5000
        const payId = await payment_service_1.PaymentService.recordPayment({
            invoice_id: createdInvoiceId,
            amount: 5000,
            payment_method: 'BANK_TRANSFER',
            reference_number: 'NEFT-TEST-9988',
            userId: 1,
        });
        assert_1.default.ok(payId);
        const invoiceAfterPart = await invoice_service_1.InvoiceService.getById(createdInvoiceId);
        assert_1.default.strictEqual(Number(invoiceAfterPart.paid_amount), 5000);
        assert_1.default.strictEqual(Number(invoiceAfterPart.balance_due), 10000);
        assert_1.default.strictEqual(invoiceAfterPart.payment_status, 'PARTIALLY_PAID');
        // Record remaining payment of 10000
        await payment_service_1.PaymentService.recordPayment({
            invoice_id: createdInvoiceId,
            amount: 10000,
            payment_method: 'UPI',
            reference_number: 'UPI-REF-1122',
            userId: 1,
        });
        const invoiceAfterFull = await invoice_service_1.InvoiceService.getById(createdInvoiceId);
        assert_1.default.strictEqual(Number(invoiceAfterFull.paid_amount), 15000);
        assert_1.default.strictEqual(Number(invoiceAfterFull.balance_due), 0);
        assert_1.default.strictEqual(invoiceAfterFull.payment_status, 'PAID');
    });
    // 12. Server-side PDF Generation with Edge / Puppeteer
    await test('PdfService: Generate Q-508 demo quotation PDF via Edge', async () => {
        // Demo quote is id 1 (GL|508| 10-26)
        const [demoQuotes] = await (0, database_1.getDbPool)().execute("SELECT id FROM quotations WHERE quotation_number = 'GL|508| 10-26'");
        assert_1.default.ok(demoQuotes.length > 0, 'Demo quotation must exist');
        const demoId = demoQuotes[0].id;
        const pdfBuffer = await pdf_service_1.PdfService.generateQuotationPdf(demoId);
        assert_1.default.ok(pdfBuffer instanceof Buffer);
        assert_1.default.ok(pdfBuffer.length > 5000, 'PDF buffer should be non-empty');
        // Check PDF magic header %PDF
        assert_1.default.strictEqual(pdfBuffer.subarray(0, 4).toString(), '%PDF');
        console.log(`     -> Generated PDF size: ${(pdfBuffer.length / 1024).toFixed(1)} KB`);
    });
    console.log('\n====================================================');
    console.log(`  TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
    console.log('====================================================\n');
    if (failed > 0) {
        process.exit(1);
    }
    else {
        process.exit(0);
    }
}
runAllTests().catch((err) => {
    console.error('Test runner encountered fatal error:', err);
    process.exit(1);
});
