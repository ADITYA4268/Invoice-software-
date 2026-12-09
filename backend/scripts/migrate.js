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
exports.runMigrations = runMigrations;
const database_1 = require("../config/database");
const logger_1 = require("../utils/logger");
async function runMigrations() {
    const pool = (0, database_1.getDbPool)();
    logger_1.logger.info('Starting database migration for sedna_quotation_invoice...');
    const statements = [
        // 1. Users
        `CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      email VARCHAR(255) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      name VARCHAR(255) NOT NULL,
      role ENUM('ADMIN', 'SALES', 'ACCOUNTS') NOT NULL DEFAULT 'SALES',
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_users_email (email),
      INDEX idx_users_role (role)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
        // 2. Company Profile
        `CREATE TABLE IF NOT EXISTS company_profiles (
      id INT AUTO_INCREMENT PRIMARY KEY,
      legal_name VARCHAR(255) NOT NULL,
      display_name VARCHAR(255) NOT NULL,
      tagline VARCHAR(255) DEFAULT '#START #SUSTAIN #SUCCEED',
      logo_path VARCHAR(500) DEFAULT '/uploads/logo.png',
      address_line1 VARCHAR(255) NOT NULL,
      address_line2 VARCHAR(255),
      area VARCHAR(255),
      city VARCHAR(100) NOT NULL,
      state VARCHAR(100) NOT NULL,
      state_code VARCHAR(10),
      country VARCHAR(100) NOT NULL DEFAULT 'India',
      pincode VARCHAR(20) NOT NULL,
      phone1 VARCHAR(50) NOT NULL,
      phone2 VARCHAR(50),
      phone3 VARCHAR(50),
      email VARCHAR(255) NOT NULL,
      website VARCHAR(255) NOT NULL,
      business_type VARCHAR(100) DEFAULT 'Private / Partnership',
      pan VARCHAR(20),
      gstin VARCHAR(20),
      is_gst_registered BOOLEAN DEFAULT TRUE,
      bank_name VARCHAR(255),
      account_holder VARCHAR(255),
      account_number VARCHAR(100),
      ifsc VARCHAR(50),
      branch VARCHAR(255),
      upi_id VARCHAR(100),
      payment_instructions TEXT,
      signatory_name VARCHAR(255) DEFAULT 'Ashish Yadav',
      signatory_designation VARCHAR(255) DEFAULT 'Authorized Representative',
      signature_path VARCHAR(500),
      default_quotation_title VARCHAR(255) DEFAULT 'DIGITAL MARKETING & GOOGLE BUSINESS PROFILE QUOTATION',
      default_intro TEXT,
      default_closing TEXT,
      default_note TEXT,
      default_payment_terms TEXT,
      default_validity_days INT DEFAULT 30,
      currency VARCHAR(10) DEFAULT 'INR',
      quotation_number_pattern VARCHAR(100) DEFAULT 'GL|{sequence}|{MM-YY}',
      invoice_number_pattern VARCHAR(100) DEFAULT 'INV/{FY}/{sequence}',
      default_quotation_mode ENUM('PACKAGE', 'ITEMIZED') DEFAULT 'PACKAGE',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
        // 3. Customers
        `CREATE TABLE IF NOT EXISTS customers (
      id INT AUTO_INCREMENT PRIMARY KEY,
      customer_code VARCHAR(50) NOT NULL UNIQUE,
      customer_number VARCHAR(20) NOT NULL UNIQUE,
      customer_type ENUM('BUSINESS', 'INDIVIDUAL') NOT NULL DEFAULT 'BUSINESS',
      name VARCHAR(255) NOT NULL,
      contact_person VARCHAR(255),
      email VARCHAR(255),
      phone VARCHAR(50) NOT NULL,
      alternate_phone VARCHAR(50),
      billing_address TEXT NOT NULL,
      delivery_address TEXT,
      city VARCHAR(100),
      state VARCHAR(100) DEFAULT 'Maharashtra',
      state_code VARCHAR(10) DEFAULT '27',
      country VARCHAR(100) DEFAULT 'India',
      pincode VARCHAR(20),
      gstin VARCHAR(20),
      pan VARCHAR(20),
      notes TEXT,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_customers_code (customer_code),
      INDEX idx_customers_name (name),
      INDEX idx_customers_phone (phone)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
        // 4. Products & Services (Itemized Catalog)
        `CREATE TABLE IF NOT EXISTS products_services (
      id INT AUTO_INCREMENT PRIMARY KEY,
      code VARCHAR(50) NOT NULL UNIQUE,
      name VARCHAR(255) NOT NULL,
      description TEXT,
      category VARCHAR(100) DEFAULT 'Digital Services',
      unit VARCHAR(50) DEFAULT 'Nos',
      hsn_sac VARCHAR(20) DEFAULT '998313',
      default_price DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      default_discount_type ENUM('PERCENTAGE', 'FIXED') DEFAULT 'PERCENTAGE',
      default_discount_value DECIMAL(10, 2) DEFAULT 0.00,
      tax_rate DECIMAL(5, 2) DEFAULT 18.00,
      is_tax_inclusive BOOLEAN DEFAULT FALSE,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_products_code (code),
      INDEX idx_products_category (category)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
        // 5. Service Packages (Package Catalog)
        `CREATE TABLE IF NOT EXISTS service_packages (
      id INT AUTO_INCREMENT PRIMARY KEY,
      code VARCHAR(50) NOT NULL UNIQUE,
      title VARCHAR(255) NOT NULL,
      description TEXT,
      duration VARCHAR(100) NOT NULL,
      duration_unit VARCHAR(50) DEFAULT 'Year',
      price DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      price_basis VARCHAR(100) NOT NULL DEFAULT 'per year',
      note TEXT,
      tax_treatment VARCHAR(100) DEFAULT 'GST extra if applicable',
      sort_order INT DEFAULT 0,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      is_demo BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_packages_code (code)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
        // 6. Package Deliverables (Bullets)
        `CREATE TABLE IF NOT EXISTS package_deliverables (
      id INT AUTO_INCREMENT PRIMARY KEY,
      package_id INT NOT NULL,
      deliverable_text VARCHAR(500) NOT NULL,
      sort_order INT NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (package_id) REFERENCES service_packages(id) ON DELETE CASCADE,
      INDEX idx_deliv_pkg (package_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
        // 7. Quotations
        `CREATE TABLE IF NOT EXISTS quotations (
      id INT AUTO_INCREMENT PRIMARY KEY,
      quotation_number VARCHAR(100) NOT NULL,
      revision_number INT NOT NULL DEFAULT 1,
      parent_quotation_id INT NULL,
      customer_id INT NOT NULL,
      document_date DATE NOT NULL,
      customer_facing_date VARCHAR(100),
      valid_until DATE,
      quotation_title VARCHAR(255) NOT NULL,
      subject VARCHAR(500) NOT NULL,
      salutation VARCHAR(100) DEFAULT 'Dear Sir,',
      greeting VARCHAR(255) DEFAULT 'Greetings from Sedna Technologies!',
      introductory_text TEXT,
      mode ENUM('PACKAGE', 'ITEMIZED') NOT NULL DEFAULT 'PACKAGE',
      subtotal DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      discount_type ENUM('PERCENTAGE', 'FIXED') DEFAULT 'PERCENTAGE',
      discount_value DECIMAL(10, 2) DEFAULT 0.00,
      discount_amount DECIMAL(12, 2) DEFAULT 0.00,
      taxable_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      tax_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      grand_total DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      amount_in_words VARCHAR(500),
      currency VARCHAR(10) DEFAULT 'INR',
      terms_and_conditions TEXT,
      notes TEXT,
      closing_text TEXT,
      from_representative VARCHAR(255) DEFAULT 'Sedna Technologies',
      from_mobile VARCHAR(50) DEFAULT '9421830074',
      signatory_name VARCHAR(255) DEFAULT 'Ashish Yadav',
      signatory_company VARCHAR(255) DEFAULT 'Sedna Technologies',
      signatory_phone VARCHAR(50) DEFAULT '9421830074',
      signatory_signature_path VARCHAR(500),
      status ENUM('DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'CONVERTED') NOT NULL DEFAULT 'DRAFT',
      sent_at DATETIME NULL,
      accepted_at DATETIME NULL,
      rejected_at DATETIME NULL,
      converted_at DATETIME NULL,
      is_demo BOOLEAN DEFAULT FALSE,
      customer_snapshot JSON,
      company_snapshot JSON,
      created_by_id INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (customer_id) REFERENCES customers(id),
      FOREIGN KEY (parent_quotation_id) REFERENCES quotations(id) ON DELETE SET NULL,
      FOREIGN KEY (created_by_id) REFERENCES users(id) ON DELETE SET NULL,
      INDEX idx_quotes_number (quotation_number),
      INDEX idx_quotes_customer (customer_id),
      INDEX idx_quotes_status (status),
      INDEX idx_quotes_date (document_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
        // 8. Quotation Packages (Package mode sections)
        `CREATE TABLE IF NOT EXISTS quotation_packages (
      id INT AUTO_INCREMENT PRIMARY KEY,
      quotation_id INT NOT NULL,
      sequence_number INT NOT NULL,
      heading VARCHAR(255) NOT NULL,
      description TEXT,
      duration VARCHAR(100),
      duration_unit VARCHAR(50),
      services_included_label VARCHAR(100) DEFAULT 'Services Included:',
      package_price DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      price_basis VARCHAR(100) DEFAULT 'per year',
      tax_treatment VARCHAR(100),
      package_note TEXT,
      sort_order INT NOT NULL DEFAULT 0,
      FOREIGN KEY (quotation_id) REFERENCES quotations(id) ON DELETE CASCADE,
      INDEX idx_qp_quote (quotation_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
        // 9. Quotation Package Items (Deliverable bullets)
        `CREATE TABLE IF NOT EXISTS quotation_package_items (
      id INT AUTO_INCREMENT PRIMARY KEY,
      quotation_package_id INT NOT NULL,
      deliverable_text VARCHAR(500) NOT NULL,
      sort_order INT NOT NULL DEFAULT 0,
      FOREIGN KEY (quotation_package_id) REFERENCES quotation_packages(id) ON DELETE CASCADE,
      INDEX idx_qpi_pkg (quotation_package_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
        // 10. Quotation Items (Itemized mode line items)
        `CREATE TABLE IF NOT EXISTS quotation_items (
      id INT AUTO_INCREMENT PRIMARY KEY,
      quotation_id INT NOT NULL,
      product_id INT NULL,
      description VARCHAR(500) NOT NULL,
      hsn_sac VARCHAR(20),
      unit VARCHAR(50) DEFAULT 'Nos',
      quantity DECIMAL(10, 2) NOT NULL DEFAULT 1.00,
      unit_price DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      gross_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      discount_type ENUM('PERCENTAGE', 'FIXED') DEFAULT 'PERCENTAGE',
      discount_value DECIMAL(10, 2) DEFAULT 0.00,
      discount_amount DECIMAL(12, 2) DEFAULT 0.00,
      taxable_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      tax_rate DECIMAL(5, 2) DEFAULT 18.00,
      tax_amount DECIMAL(12, 2) DEFAULT 0.00,
      line_total DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      sort_order INT NOT NULL DEFAULT 0,
      FOREIGN KEY (quotation_id) REFERENCES quotations(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products_services(id) ON DELETE SET NULL,
      INDEX idx_qi_quote (quotation_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
        // 11. Quotation Revisions
        `CREATE TABLE IF NOT EXISTS quotation_revisions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      quotation_id INT NOT NULL,
      revision_number INT NOT NULL,
      revision_reason VARCHAR(255),
      snapshot_data JSON NOT NULL,
      created_by_id INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (quotation_id) REFERENCES quotations(id) ON DELETE CASCADE,
      FOREIGN KEY (created_by_id) REFERENCES users(id) ON DELETE SET NULL,
      INDEX idx_rev_quote (quotation_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
        // 11b. Quotation Version History (Immutable Pushed Snapshots: Original Quotation, Version 1, Version 2...)
        `CREATE TABLE IF NOT EXISTS quotation_versions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      quotation_id INT NOT NULL,
      quotation_number VARCHAR(100) NOT NULL,
      version_number INT NOT NULL,
      version_label VARCHAR(100) NOT NULL,
      content_hash VARCHAR(64) NOT NULL,
      snapshot_data LONGTEXT NOT NULL,
      grand_total DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      pdf_path VARCHAR(500) NULL,
      status VARCHAR(50) NOT NULL DEFAULT 'SENT',
      created_by_id INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (quotation_id) REFERENCES quotations(id) ON DELETE CASCADE,
      FOREIGN KEY (created_by_id) REFERENCES users(id) ON DELETE SET NULL,
      UNIQUE KEY uq_qv_quote_ver (quotation_id, version_number),
      INDEX idx_qv_quote (quotation_id),
      INDEX idx_qv_hash (quotation_id, content_hash)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
        // 12. Invoices
        `CREATE TABLE IF NOT EXISTS invoices (
      id INT AUTO_INCREMENT PRIMARY KEY,
      invoice_number VARCHAR(100) NOT NULL,
      invoice_type ENUM('TAX_INVOICE', 'INVOICE') NOT NULL DEFAULT 'TAX_INVOICE',
      issue_date DATE NOT NULL,
      due_date DATE NOT NULL,
      quotation_id INT NULL UNIQUE,
      customer_id INT NOT NULL,
      po_number VARCHAR(100),
      place_of_supply VARCHAR(100) DEFAULT 'Maharashtra (27)',
      currency VARCHAR(10) DEFAULT 'INR',
      payment_terms VARCHAR(255) DEFAULT 'Due upon receipt',
      reverse_charge BOOLEAN DEFAULT FALSE,
      notes TEXT,
      terms TEXT,
      subtotal DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      discount_amount DECIMAL(12, 2) DEFAULT 0.00,
      taxable_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      cgst_amount DECIMAL(12, 2) DEFAULT 0.00,
      sgst_amount DECIMAL(12, 2) DEFAULT 0.00,
      igst_amount DECIMAL(12, 2) DEFAULT 0.00,
      total_tax_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      additional_charges DECIMAL(12, 2) DEFAULT 0.00,
      round_off DECIMAL(6, 2) DEFAULT 0.00,
      grand_total DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      grand_total_in_words VARCHAR(500),
      paid_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      balance_due DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      payment_status ENUM('UNPAID', 'PARTIALLY_PAID', 'PAID', 'OVERDUE') NOT NULL DEFAULT 'UNPAID',
      status ENUM('DRAFT', 'ISSUED', 'CANCELLED') NOT NULL DEFAULT 'DRAFT',
      customer_snapshot JSON,
      company_snapshot JSON,
      created_by_id INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (quotation_id) REFERENCES quotations(id) ON DELETE SET NULL,
      FOREIGN KEY (customer_id) REFERENCES customers(id),
      FOREIGN KEY (created_by_id) REFERENCES users(id) ON DELETE SET NULL,
      INDEX idx_inv_number (invoice_number),
      INDEX idx_inv_customer (customer_id),
      INDEX idx_inv_status (status),
      INDEX idx_inv_pay_status (payment_status),
      INDEX idx_inv_date (issue_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
        // 13. Invoice Items
        `CREATE TABLE IF NOT EXISTS invoice_items (
      id INT AUTO_INCREMENT PRIMARY KEY,
      invoice_id INT NOT NULL,
      product_id INT NULL,
      item_source ENUM('QUOTATION', 'ADDITIONAL') NOT NULL DEFAULT 'ADDITIONAL',
      source_quotation_item_id INT NULL,
      item_name VARCHAR(255) NULL,
      item_code VARCHAR(50),
      description VARCHAR(500) NOT NULL,
      hsn_sac VARCHAR(20),
      unit VARCHAR(50) DEFAULT 'Nos',
      quantity DECIMAL(10, 2) NOT NULL DEFAULT 1.00,
      unit_price DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      gross_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      discount_type ENUM('PERCENTAGE', 'FIXED') DEFAULT 'PERCENTAGE',
      discount_value DECIMAL(10, 2) DEFAULT 0.00,
      discount_amount DECIMAL(12, 2) DEFAULT 0.00,
      taxable_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      tax_rate DECIMAL(5, 2) DEFAULT 18.00,
      cgst_rate DECIMAL(5, 2) DEFAULT 9.00,
      cgst_amount DECIMAL(12, 2) DEFAULT 0.00,
      sgst_rate DECIMAL(5, 2) DEFAULT 9.00,
      sgst_amount DECIMAL(12, 2) DEFAULT 0.00,
      igst_rate DECIMAL(5, 2) DEFAULT 0.00,
      igst_amount DECIMAL(12, 2) DEFAULT 0.00,
      line_total DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      sort_order INT NOT NULL DEFAULT 0,
      FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products_services(id) ON DELETE SET NULL,
      INDEX idx_ii_inv (invoice_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
        // 14. Payments (Ledger)
        `CREATE TABLE IF NOT EXISTS payments (
      id INT AUTO_INCREMENT PRIMARY KEY,
      invoice_id INT NOT NULL,
      payment_number VARCHAR(100) NOT NULL UNIQUE,
      payment_date DATE NOT NULL,
      amount DECIMAL(12, 2) NOT NULL,
      payment_method ENUM('BANK_TRANSFER', 'UPI', 'CASH', 'CHEQUE', 'CARD', 'OTHER') NOT NULL DEFAULT 'BANK_TRANSFER',
      reference_number VARCHAR(100),
      notes TEXT,
      invoice_total_snapshot DECIMAL(12, 2) NULL,
      paid_before_snapshot DECIMAL(12, 2) NULL,
      paid_after_snapshot DECIMAL(12, 2) NULL,
      balance_before_snapshot DECIMAL(12, 2) NULL,
      balance_after_snapshot DECIMAL(12, 2) NULL,
      status ENUM('RECORDED', 'REVERSED') NOT NULL DEFAULT 'RECORDED',
      recorded_by_id INT NULL,
      reversed_by_id INT NULL,
      reversed_at DATETIME NULL,
      reversal_reason VARCHAR(255),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (invoice_id) REFERENCES invoices(id),
      FOREIGN KEY (recorded_by_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (reversed_by_id) REFERENCES users(id) ON DELETE SET NULL,
      INDEX idx_pay_inv (invoice_id),
      INDEX idx_pay_number (payment_number)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
        // 15. Document Sequences
        `CREATE TABLE IF NOT EXISTS document_sequences (
      id INT AUTO_INCREMENT PRIMARY KEY,
      sequence_type VARCHAR(50) NOT NULL UNIQUE,
      prefix VARCHAR(20) NOT NULL,
      \`separator\` VARCHAR(5) NOT NULL DEFAULT '|',
      current_number INT NOT NULL DEFAULT 0,
      padding INT NOT NULL DEFAULT 3,
      pattern VARCHAR(100) NOT NULL,
      \`year_month\` VARCHAR(20),
      financial_year VARCHAR(20),
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
        // 16. Document Files (Generated PDFs & versions)
        `CREATE TABLE IF NOT EXISTS document_files (
      id INT AUTO_INCREMENT PRIMARY KEY,
      entity_type ENUM('QUOTATION', 'INVOICE') NOT NULL,
      entity_id INT NOT NULL,
      file_path VARCHAR(500) NOT NULL,
      file_hash VARCHAR(100),
      version INT NOT NULL DEFAULT 1,
      file_size INT,
      generated_by_id INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (generated_by_id) REFERENCES users(id) ON DELETE SET NULL,
      INDEX idx_df_entity (entity_type, entity_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
        // 17. Email Delivery Logs
        `CREATE TABLE IF NOT EXISTS email_delivery_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      entity_type VARCHAR(50) NOT NULL,
      entity_id INT NOT NULL,
      recipient_email VARCHAR(255) NOT NULL,
      subject VARCHAR(255) NOT NULL,
      status ENUM('PENDING', 'SENT', 'FAILED') NOT NULL DEFAULT 'PENDING',
      error_message TEXT,
      sent_by_id INT NULL,
      sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (sent_by_id) REFERENCES users(id) ON DELETE SET NULL,
      INDEX idx_email_entity (entity_type, entity_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
        // 18. Audit Logs
        `CREATE TABLE IF NOT EXISTS audit_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NULL,
      action VARCHAR(100) NOT NULL,
      entity_type VARCHAR(50) NOT NULL,
      entity_id INT NOT NULL,
      old_values JSON NULL,
      new_values JSON NULL,
      ip_address VARCHAR(50),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
      INDEX idx_audit_entity (entity_type, entity_id),
      INDEX idx_audit_user (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
    ];
    for (const sql of statements) {
        await pool.execute(sql);
    }
    // Idempotent backfill of Original Quotation (version 0) for already-pushed legacy quotations
    const { QuotationVersionService } = await Promise.resolve().then(() => __importStar(require('../modules/quotations/quotation-version.service')));
    const { QuotationService } = await Promise.resolve().then(() => __importStar(require('../modules/quotations/quotation.service')));
    const { CompanyService } = await Promise.resolve().then(() => __importStar(require('../modules/company/company.service')));
    const { CustomerService } = await Promise.resolve().then(() => __importStar(require('../modules/customers/customer.service')));
    const [legacyPushed] = await pool.execute(`SELECT q.id, q.status, q.created_by_id
     FROM quotations q
     WHERE (q.status IN ('SENT', 'ACCEPTED', 'REJECTED', 'CONVERTED') OR q.sent_at IS NOT NULL)
       AND NOT EXISTS (SELECT 1 FROM quotation_versions qv WHERE qv.quotation_id = q.id)`);
    for (const row of legacyPushed) {
        try {
            const fullQuote = await QuotationService.getById(row.id);
            const company = fullQuote.company_snapshot && typeof fullQuote.company_snapshot === 'object'
                ? fullQuote.company_snapshot
                : await CompanyService.getProfile();
            const customer = fullQuote.customer_snapshot && typeof fullQuote.customer_snapshot === 'object'
                ? fullQuote.customer_snapshot
                : await CustomerService.getById(fullQuote.customer_id);
            const { withTransaction } = await Promise.resolve().then(() => __importStar(require('../config/database')));
            await withTransaction(async (conn) => {
                await QuotationVersionService.recordPushedVersionInTx(conn, fullQuote, company, customer, row.created_by_id || null, row.status);
            });
        }
        catch (err) {
            logger_1.logger.warn(`Could not backfill version 0 for quotation ${row.id}:`, err);
        }
    }
    // Idempotent migration for payment receipt snapshot columns and atomic PAYMENT sequence
    const [payCols] = await pool.execute('DESCRIBE payments');
    const payColNames = payCols.map((c) => c.Field);
    const snapshotColumns = [
        { name: 'invoice_total_snapshot', after: 'notes' },
        { name: 'paid_before_snapshot', after: 'invoice_total_snapshot' },
        { name: 'paid_after_snapshot', after: 'paid_before_snapshot' },
        { name: 'balance_before_snapshot', after: 'paid_after_snapshot' },
        { name: 'balance_after_snapshot', after: 'balance_before_snapshot' },
    ];
    for (const col of snapshotColumns) {
        if (!payColNames.includes(col.name)) {
            await pool.execute(`ALTER TABLE payments ADD COLUMN ${col.name} DECIMAL(12, 2) NULL AFTER ${col.after}`);
            logger_1.logger.info(`Added ${col.name} column to payments`);
        }
    }
    // Safely initialize PAYMENT sequence in document_sequences if missing (never resets existing)
    const [existingPaySeq] = await pool.execute("SELECT id FROM document_sequences WHERE sequence_type = 'PAYMENT'");
    if (existingPaySeq.length === 0) {
        const [payStats] = await pool.execute(`SELECT COALESCE(MAX(CAST(SUBSTRING_INDEX(payment_number, '-', -1) AS UNSIGNED)), 0) AS max_num,
              COUNT(*) AS cnt
       FROM payments`);
        const seedNum = Math.max(Number(payStats[0]?.max_num || 0), Number(payStats[0]?.cnt || 0));
        const now = new Date();
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const yy = String(now.getFullYear()).slice(-2);
        const yearMonth = `${mm}-${yy}`;
        const fyStart = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
        const fyEnd = String(fyStart + 1).slice(-2);
        const financialYear = `${fyStart}-${fyEnd}`;
        await pool.execute(`INSERT IGNORE INTO document_sequences
        (sequence_type, prefix, \`separator\`, current_number, padding, pattern, \`year_month\`, financial_year)
       VALUES ('PAYMENT', 'PAY', '-', ?, 4, 'PAY-{YYYY}-{sequence}', ?, ?)`, [seedNum, yearMonth, financialYear]);
        logger_1.logger.info(`Initialized PAYMENT sequence at current_number=${seedNum}`);
    }
    // Idempotent migration for permanent customer_number and non-unique document numbers
    const [custCols] = await pool.execute('DESCRIBE customers');
    const custColNames = custCols.map((c) => c.Field);
    if (!custColNames.includes('customer_number')) {
        await pool.execute('ALTER TABLE customers ADD COLUMN customer_number VARCHAR(20) NULL AFTER customer_code');
        logger_1.logger.info('Added customer_number column to customers');
    }
    // Backfill missing customer_number values safely using zero-padded customer id
    const [missingCustRows] = await pool.execute("SELECT id FROM customers WHERE customer_number IS NULL OR customer_number = '' ORDER BY id ASC");
    if (missingCustRows.length > 0) {
        const [existingNumRows] = await pool.execute("SELECT customer_number FROM customers WHERE customer_number IS NOT NULL AND customer_number != ''");
        const usedNumbers = new Set(existingNumRows.map((r) => String(r.customer_number)));
        let maxNumeric = 0;
        for (const num of usedNumbers) {
            const parsed = parseInt(num, 10);
            if (!Number.isNaN(parsed) && parsed > maxNumeric)
                maxNumeric = parsed;
        }
        for (const row of missingCustRows) {
            let candidate = String(row.id).padStart(4, '0');
            if (usedNumbers.has(candidate)) {
                maxNumeric += 1;
                candidate = String(maxNumeric).padStart(4, '0');
            }
            usedNumbers.add(candidate);
            const parsedCandidate = parseInt(candidate, 10);
            if (!Number.isNaN(parsedCandidate) && parsedCandidate > maxNumeric) {
                maxNumeric = parsedCandidate;
            }
            await pool.execute('UPDATE customers SET customer_number = ? WHERE id = ?', [
                candidate,
                row.id,
            ]);
        }
        logger_1.logger.info(`Backfilled customer_number for ${missingCustRows.length} existing customer(s)`);
    }
    // Ensure customer_number is NOT NULL and UNIQUE
    const [custNumColInfo] = await pool.execute("SHOW COLUMNS FROM customers LIKE 'customer_number'");
    if (custNumColInfo[0]?.Null === 'YES') {
        await pool.execute('ALTER TABLE customers MODIFY COLUMN customer_number VARCHAR(20) NOT NULL');
    }
    const [custNumUniqueIdx] = await pool.execute("SHOW INDEX FROM customers WHERE Column_name = 'customer_number' AND Non_unique = 0");
    if (custNumUniqueIdx.length === 0) {
        await pool.execute('ALTER TABLE customers ADD UNIQUE INDEX uq_customers_number (customer_number)');
        logger_1.logger.info('Added unique index uq_customers_number on customers(customer_number)');
    }
    // Seed CUSTOMER sequence in document_sequences if missing (never resets existing)
    const [existingCustSeq] = await pool.execute("SELECT id FROM document_sequences WHERE sequence_type = 'CUSTOMER'");
    if (existingCustSeq.length === 0) {
        const [custStats] = await pool.execute(`SELECT COALESCE(MAX(CAST(customer_number AS UNSIGNED)), 0) AS max_num
       FROM customers
       WHERE customer_number REGEXP '^[0-9]+$'`);
        const seedCustNum = Number(custStats[0]?.max_num || 0);
        const now = new Date();
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const yy = String(now.getFullYear()).slice(-2);
        const yearMonth = `${mm}-${yy}`;
        const fyStart = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
        const fyEnd = String(fyStart + 1).slice(-2);
        const financialYear = `${fyStart}-${fyEnd}`;
        await pool.execute(`INSERT IGNORE INTO document_sequences
        (sequence_type, prefix, \`separator\`, current_number, padding, pattern, \`year_month\`, financial_year)
       VALUES ('CUSTOMER', '', '', ?, 4, '{sequence}', ?, ?)`, [seedCustNum, yearMonth, financialYear]);
        logger_1.logger.info(`Initialized CUSTOMER sequence at current_number=${seedCustNum}`);
    }
    // Drop UNIQUE constraint on quotations.quotation_number (preserve non-unique index)
    const [quoteUniqueIdx] = await pool.execute("SHOW INDEX FROM quotations WHERE Column_name = 'quotation_number' AND Non_unique = 0 AND Key_name != 'PRIMARY'");
    for (const idx of quoteUniqueIdx) {
        await pool.execute(`ALTER TABLE quotations DROP INDEX \`${idx.Key_name}\``);
        logger_1.logger.info(`Dropped unique index ${idx.Key_name} on quotations.quotation_number`);
    }
    // Drop UNIQUE constraint on invoices.invoice_number (preserve non-unique index)
    const [invUniqueIdx] = await pool.execute("SHOW INDEX FROM invoices WHERE Column_name = 'invoice_number' AND Non_unique = 0 AND Key_name != 'PRIMARY'");
    for (const idx of invUniqueIdx) {
        await pool.execute(`ALTER TABLE invoices DROP INDEX \`${idx.Key_name}\``);
        logger_1.logger.info(`Dropped unique index ${idx.Key_name} on invoices.invoice_number`);
    }
    const { runV4Migration } = await Promise.resolve().then(() => __importStar(require('./migrate_v4_organizations_and_features')));
    await runV4Migration();
    logger_1.logger.info('Database migrations applied successfully.');
}
if (require.main === module) {
    runMigrations()
        .then(() => {
        console.log('Migration completed.');
        process.exit(0);
    })
        .catch((err) => {
        console.error('Migration failed:', err);
        process.exit(1);
    });
}
