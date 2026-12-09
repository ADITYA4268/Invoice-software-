"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.runV4Migration = runV4Migration;
const database_1 = require("../config/database");
const logger_1 = require("../utils/logger");
async function hasColumn(table, column) {
    const pool = (0, database_1.getDbPool)();
    const [cols] = await pool.execute(`DESCRIBE \`${table}\``);
    return cols.some((c) => c.Field === column);
}
async function addOrgIdColumn(table, afterCol = 'id') {
    const pool = (0, database_1.getDbPool)();
    const exists = await hasColumn(table, 'organization_id');
    if (!exists) {
        await pool.execute(`ALTER TABLE \`${table}\` ADD COLUMN organization_id INT NOT NULL DEFAULT 1 AFTER \`${afterCol}\``);
        await pool.execute(`ALTER TABLE \`${table}\` ADD INDEX \`idx_${table}_org\` (organization_id)`);
        logger_1.logger.info(`Added organization_id column & index to ${table}`);
    }
}
async function runV4Migration() {
    const pool = (0, database_1.getDbPool)();
    logger_1.logger.info('Starting V4 migration (Multi-Org Isolation, Email/Reminders, Share Links, Payment Drafts/Attachments, Expenses, Debit Notes)...');
    // 1. Organizations master table
    await pool.execute(`
    CREATE TABLE IF NOT EXISTS organizations (
      id INT AUTO_INCREMENT PRIMARY KEY,
      external_org_id VARCHAR(30) NOT NULL UNIQUE,
      name VARCHAR(255) NOT NULL,
      account_type ENUM('GST', 'NON_GST') NOT NULL,
      is_gst_registered BOOLEAN NOT NULL DEFAULT TRUE,
      logo_path VARCHAR(500) NULL,
      needs_admin_verification BOOLEAN NOT NULL DEFAULT FALSE,
      migration_note VARCHAR(500) NULL,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_org_ext (external_org_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
    // Seed the two organizations idempotently (preserve existing company_profiles id=1 intact)
    const [existingOrgs] = await pool.execute('SELECT id, external_org_id FROM organizations');
    if (existingOrgs.length === 0) {
        await pool.execute(`INSERT INTO organizations (id, external_org_id, name, account_type, is_gst_registered, logo_path, needs_admin_verification, migration_note)
       VALUES
         (1, '60015032566', 'Sedna Infosystems', 'GST', TRUE, '/uploads/logo.png', TRUE, 'Historical company_profiles row 1 had legal_name=Sedna Technologies with gstin=27ABWPN8632L1ZP and is_gst_registered=1; preserved intact under GST account for admin verification.'),
         (2, '60013331226', 'Sedna Technologies', 'NON_GST', FALSE, '/uploads/logo.png', FALSE, NULL)`);
        logger_1.logger.info('Seeded Sedna Infosystems (GST) and Sedna Technologies (NON_GST) organizations');
    }
    // 2. User-Organization memberships
    await pool.execute(`
    CREATE TABLE IF NOT EXISTS user_organizations (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      organization_id INT NOT NULL,
      role ENUM('ADMIN', 'SALES', 'ACCOUNTS') NOT NULL DEFAULT 'ADMIN',
      is_default BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
      UNIQUE KEY uq_user_org (user_id, organization_id),
      INDEX idx_uo_user (user_id),
      INDEX idx_uo_org (organization_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
    const [allUsers] = await pool.execute('SELECT id, role FROM users');
    for (const u of allUsers) {
        await pool.execute(`INSERT IGNORE INTO user_organizations (user_id, organization_id, role, is_default)
       VALUES (?, 1, ?, TRUE), (?, 2, ?, FALSE)`, [u.id, u.role, u.id, u.role]);
    }
    // 3. Add organization_id to all business tables (defaulting historical rows to Org 1)
    const orgTables = [
        ['company_profiles', 'id'],
        ['customers', 'id'],
        ['products_services', 'id'],
        ['service_packages', 'id'],
        ['quotations', 'id'],
        ['quotation_versions', 'id'],
        ['invoices', 'id'],
        ['payments', 'id'],
        ['document_sequences', 'id'],
        ['document_files', 'id'],
        ['email_delivery_logs', 'id'],
        ['audit_logs', 'id'],
    ];
    for (const [tbl, afterCol] of orgTables) {
        await addOrgIdColumn(tbl, afterCol);
    }
    // 4. Create independent Non-GST company profile for Org 2 if missing (without touching Org 1)
    const [org2Profile] = await pool.execute('SELECT id FROM company_profiles WHERE organization_id = 2 LIMIT 1');
    if (org2Profile.length === 0) {
        const [org1Rows] = await pool.execute('SELECT * FROM company_profiles WHERE organization_id = 1 ORDER BY id ASC LIMIT 1');
        const p1 = org1Rows[0] || {};
        await pool.execute(`INSERT INTO company_profiles (
        organization_id, legal_name, display_name, tagline, logo_path,
        address_line1, address_line2, area, city, state, state_code, country, pincode,
        phone1, phone2, phone3, email, website, business_type,
        pan, gstin, is_gst_registered,
        bank_name, account_holder, account_number, ifsc, branch, upi_id, payment_instructions,
        signatory_name, signatory_designation, signature_path,
        default_quotation_title, default_intro, default_closing, default_note,
        default_payment_terms, default_validity_days, currency,
        quotation_number_pattern, invoice_number_pattern, default_quotation_mode
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
            2,
            'Sedna Technologies',
            'Sedna Technologies',
            p1.tagline || '#START #SUSTAIN #SUCCEED',
            p1.logo_path || '/uploads/logo.png',
            p1.address_line1 || 'B 308, Jai Estate, Phase 1, MIDC',
            p1.address_line2 || null,
            p1.area || null,
            p1.city || 'Dombivli (E)',
            p1.state || 'Maharashtra',
            p1.state_code || '27',
            p1.country || 'India',
            p1.pincode || '421202',
            p1.phone1 || '9421830074',
            p1.phone2 || null,
            p1.phone3 || null,
            p1.email || 'info@sednainfosystems.com',
            p1.website || 'www.sednainfosystems.com',
            p1.business_type || 'Private / Partnership',
            p1.pan || null,
            null, // Non-GST: no GSTIN
            0, // is_gst_registered = FALSE
            p1.bank_name || null,
            'Sedna Technologies',
            p1.account_number || null,
            p1.ifsc || null,
            p1.branch || null,
            p1.upi_id || null,
            p1.payment_instructions || null,
            p1.signatory_name || 'Ashish Yadav',
            p1.signatory_designation || 'Authorized Representative',
            p1.signature_path || null,
            p1.default_quotation_title || 'DIGITAL MARKETING & GOOGLE BUSINESS PROFILE QUOTATION',
            p1.default_intro || null,
            p1.default_closing || null,
            p1.default_note || null,
            p1.default_payment_terms || 'Due upon receipt',
            p1.default_validity_days || 30,
            p1.currency || 'INR',
            'QUO-{YYYY}-{sequence}',
            'INV-{YYYY}-{sequence}',
            p1.default_quotation_mode || 'PACKAGE',
        ]);
        logger_1.logger.info('Created independent Non-GST company_profiles row for Org 2 (Sedna Technologies)');
    }
    // 5. Update document_sequences unique index to (organization_id, sequence_type)
    const [seqIdx] = await pool.execute("SHOW INDEX FROM document_sequences WHERE Column_name = 'sequence_type' AND Non_unique = 0");
    for (const idx of seqIdx) {
        if (idx.Key_name !== 'PRIMARY' && idx.Key_name !== 'uq_ds_org_type') {
            await pool.execute(`ALTER TABLE document_sequences DROP INDEX \`${idx.Key_name}\``);
            logger_1.logger.info(`Dropped old global unique index ${idx.Key_name} on document_sequences`);
        }
    }
    const [dsOrgIdx] = await pool.execute("SHOW INDEX FROM document_sequences WHERE Key_name = 'uq_ds_org_type'");
    if (dsOrgIdx.length === 0) {
        await pool.execute('ALTER TABLE document_sequences ADD UNIQUE INDEX uq_ds_org_type (organization_id, sequence_type)');
    }
    // Seed independent sequences for Org 2 (and DEBIT_NOTE for Org 1 & 2)
    const now = new Date();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yy = String(now.getFullYear()).slice(-2);
    const yearMonth = `${mm}-${yy}`;
    const fyStart = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    const fyEnd = String(fyStart + 1).slice(-2);
    const financialYear = `${fyStart}-${fyEnd}`;
    const defaultSeqs = [
        { orgId: 1, type: 'DEBIT_NOTE', prefix: 'DN', pattern: 'DN-{YYYY}-{sequence}' },
        { orgId: 2, type: 'CUSTOMER', prefix: '', pattern: '{sequence}' },
        { orgId: 2, type: 'QUOTATION', prefix: 'QUO', pattern: 'QUO-{YYYY}-{sequence}' },
        { orgId: 2, type: 'INVOICE', prefix: 'INV', pattern: 'INV-{YYYY}-{sequence}' },
        { orgId: 2, type: 'PAYMENT', prefix: 'PAY', pattern: 'PAY-{YYYY}-{sequence}' },
        { orgId: 2, type: 'DEBIT_NOTE', prefix: 'DN', pattern: 'DN-{YYYY}-{sequence}' },
    ];
    for (const s of defaultSeqs) {
        await pool.execute(`INSERT IGNORE INTO document_sequences
        (organization_id, sequence_type, prefix, \`separator\`, current_number, padding, pattern, \`year_month\`, financial_year)
       VALUES (?, ?, ?, '-', 0, 4, ?, ?, ?)`, [s.orgId, s.type, s.prefix, s.pattern, yearMonth, financialYear]);
    }
    // 6. Scope customers unique constraints to (organization_id, customer_code) and (organization_id, customer_number)
    const [custCodeIdx] = await pool.execute("SHOW INDEX FROM customers WHERE Column_name = 'customer_code' AND Non_unique = 0");
    for (const idx of custCodeIdx) {
        if (idx.Key_name !== 'uq_customers_org_code') {
            await pool.execute(`ALTER TABLE customers DROP INDEX \`${idx.Key_name}\``);
        }
    }
    const [hasOrgCodeIdx] = await pool.execute("SHOW INDEX FROM customers WHERE Key_name = 'uq_customers_org_code'");
    if (hasOrgCodeIdx.length === 0) {
        await pool.execute('ALTER TABLE customers ADD UNIQUE INDEX uq_customers_org_code (organization_id, customer_code)');
    }
    const [custNumIdx] = await pool.execute("SHOW INDEX FROM customers WHERE Column_name = 'customer_number' AND Non_unique = 0");
    for (const idx of custNumIdx) {
        if (idx.Key_name !== 'uq_customers_org_number') {
            await pool.execute(`ALTER TABLE customers DROP INDEX \`${idx.Key_name}\``);
        }
    }
    const [hasOrgNumIdx] = await pool.execute("SHOW INDEX FROM customers WHERE Key_name = 'uq_customers_org_number'");
    if (hasOrgNumIdx.length === 0) {
        await pool.execute('ALTER TABLE customers ADD UNIQUE INDEX uq_customers_org_number (organization_id, customer_number)');
    }
    // 7. Extend email_delivery_logs
    const emailCols = [
        ['email_type', "VARCHAR(50) NOT NULL DEFAULT 'MANUAL' AFTER entity_id"],
        ['trigger_type', "ENUM('MANUAL', 'AUTOMATIC') NOT NULL DEFAULT 'MANUAL' AFTER email_type"],
        ['cc_emails', 'TEXT NULL AFTER recipient_email'],
        ['bcc_emails', 'TEXT NULL AFTER cc_emails'],
        ['body_html', 'LONGTEXT NULL AFTER subject'],
        ['attachments_json', 'JSON NULL AFTER body_html'],
        ['retry_count', 'INT NOT NULL DEFAULT 0 AFTER error_message'],
        ['last_attempted_at', 'DATETIME NULL AFTER retry_count'],
        ['next_retry_at', 'DATETIME NULL AFTER last_attempted_at'],
        ['delivered_at', 'DATETIME NULL AFTER next_retry_at'],
    ];
    for (const [col, def] of emailCols) {
        if (!(await hasColumn('email_delivery_logs', col))) {
            await pool.execute(`ALTER TABLE email_delivery_logs ADD COLUMN \`${col}\` ${def}`);
        }
    }
    // 8. Extend payments with bank_charges and TDS metadata
    const payCols = [
        ['bank_charges', 'DECIMAL(12, 2) NOT NULL DEFAULT 0.00 AFTER amount'],
        ['tds_deducted', 'BOOLEAN NOT NULL DEFAULT FALSE AFTER bank_charges'],
        ['tds_amount', 'DECIMAL(12, 2) NOT NULL DEFAULT 0.00 AFTER tds_deducted'],
        ['tds_details', 'VARCHAR(255) NULL AFTER tds_amount'],
    ];
    for (const [col, def] of payCols) {
        if (!(await hasColumn('payments', col))) {
            await pool.execute(`ALTER TABLE payments ADD COLUMN \`${col}\` ${def}`);
        }
    }
    // 9. New tables
    await pool.execute(`
    CREATE TABLE IF NOT EXISTS customer_emails (
      id INT AUTO_INCREMENT PRIMARY KEY,
      organization_id INT NOT NULL,
      customer_id INT NOT NULL,
      email VARCHAR(255) NOT NULL,
      label VARCHAR(100) NULL,
      is_primary BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
      UNIQUE KEY uq_ce_org_cust_email (organization_id, customer_id, email),
      INDEX idx_ce_cust (customer_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
    await pool.execute(`
    CREATE TABLE IF NOT EXISTS invoice_reminder_schedules (
      id INT AUTO_INCREMENT PRIMARY KEY,
      organization_id INT NOT NULL,
      invoice_id INT NOT NULL UNIQUE,
      is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      recipient_emails_json JSON NOT NULL,
      cc_emails_json JSON NULL,
      bcc_emails_json JSON NULL,
      last_sent_at DATETIME NULL,
      next_reminder_at DATETIME NULL,
      reminders_sent_count INT NOT NULL DEFAULT 0,
      locked_at DATETIME NULL,
      locked_by VARCHAR(100) NULL,
      last_error TEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
      INDEX idx_irs_due (is_enabled, next_reminder_at),
      INDEX idx_irs_org (organization_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
    await pool.execute(`
    CREATE TABLE IF NOT EXISTS invoice_share_links (
      id INT AUTO_INCREMENT PRIMARY KEY,
      organization_id INT NOT NULL,
      invoice_id INT NOT NULL,
      token_hash VARCHAR(64) NOT NULL UNIQUE,
      visibility ENUM('PUBLIC', 'PRIVATE') NOT NULL DEFAULT 'PUBLIC',
      expires_at DATETIME NULL,
      is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
      revoked_at DATETIME NULL,
      access_count INT NOT NULL DEFAULT 0,
      last_accessed_at DATETIME NULL,
      created_by_id INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
      FOREIGN KEY (created_by_id) REFERENCES users(id) ON DELETE SET NULL,
      INDEX idx_isl_inv (invoice_id),
      INDEX idx_isl_org (organization_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
    await pool.execute(`
    CREATE TABLE IF NOT EXISTS payment_drafts (
      id INT AUTO_INCREMENT PRIMARY KEY,
      organization_id INT NOT NULL,
      invoice_id INT NOT NULL,
      amount DECIMAL(12, 2) NOT NULL,
      payment_date DATE NOT NULL,
      payment_method ENUM('BANK_TRANSFER', 'UPI', 'CASH', 'CHEQUE', 'CARD', 'OTHER') NOT NULL DEFAULT 'BANK_TRANSFER',
      reference_number VARCHAR(100) NULL,
      bank_charges DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      tds_deducted BOOLEAN NOT NULL DEFAULT FALSE,
      tds_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      tds_details VARCHAR(255) NULL,
      notes TEXT NULL,
      send_thank_you BOOLEAN NOT NULL DEFAULT TRUE,
      recipient_emails_json JSON NULL,
      status ENUM('DRAFT', 'CONVERTED') NOT NULL DEFAULT 'DRAFT',
      converted_payment_id INT NULL,
      created_by_id INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
      FOREIGN KEY (created_by_id) REFERENCES users(id) ON DELETE SET NULL,
      INDEX idx_pd_org_inv (organization_id, invoice_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
    await pool.execute(`
    CREATE TABLE IF NOT EXISTS payment_attachments (
      id INT AUTO_INCREMENT PRIMARY KEY,
      organization_id INT NOT NULL,
      payment_id INT NULL,
      payment_draft_id INT NULL,
      original_name VARCHAR(255) NOT NULL,
      stored_name VARCHAR(255) NOT NULL,
      mime_type VARCHAR(120) NOT NULL,
      file_size INT NOT NULL,
      storage_path VARCHAR(500) NOT NULL,
      uploaded_by_id INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE CASCADE,
      FOREIGN KEY (payment_draft_id) REFERENCES payment_drafts(id) ON DELETE CASCADE,
      FOREIGN KEY (uploaded_by_id) REFERENCES users(id) ON DELETE SET NULL,
      INDEX idx_pa_pay (payment_id),
      INDEX idx_pa_draft (payment_draft_id),
      INDEX idx_pa_org (organization_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
    await pool.execute(`
    CREATE TABLE IF NOT EXISTS expenses (
      id INT AUTO_INCREMENT PRIMARY KEY,
      organization_id INT NOT NULL,
      expense_date DATE NOT NULL,
      category VARCHAR(100) NOT NULL DEFAULT 'General',
      vendor_name VARCHAR(255) NULL,
      description VARCHAR(500) NOT NULL,
      amount DECIMAL(12, 2) NOT NULL,
      payment_method ENUM('BANK_TRANSFER', 'UPI', 'CASH', 'CHEQUE', 'CARD', 'OTHER') NOT NULL DEFAULT 'BANK_TRANSFER',
      reference_number VARCHAR(100) NULL,
      notes TEXT NULL,
      created_by_id INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (created_by_id) REFERENCES users(id) ON DELETE SET NULL,
      INDEX idx_exp_org_date (organization_id, expense_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
    await pool.execute(`
    CREATE TABLE IF NOT EXISTS debit_notes (
      id INT AUTO_INCREMENT PRIMARY KEY,
      organization_id INT NOT NULL,
      debit_note_number VARCHAR(100) NOT NULL,
      invoice_id INT NOT NULL,
      customer_id INT NOT NULL,
      issue_date DATE NOT NULL,
      reason VARCHAR(500) NOT NULL,
      subtotal DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      tax_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      grand_total DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      items_json JSON NOT NULL,
      status ENUM('ISSUED', 'CANCELLED') NOT NULL DEFAULT 'ISSUED',
      created_by_id INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (invoice_id) REFERENCES invoices(id),
      FOREIGN KEY (customer_id) REFERENCES customers(id),
      FOREIGN KEY (created_by_id) REFERENCES users(id) ON DELETE SET NULL,
      UNIQUE KEY uq_dn_org_num (organization_id, debit_note_number),
      INDEX idx_dn_org_inv (organization_id, invoice_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
    logger_1.logger.info('V4 migration completed successfully.');
}
if (require.main === module) {
    runV4Migration()
        .then(() => {
        console.log('V4 Migration completed.');
        process.exit(0);
    })
        .catch((err) => {
        console.error('V4 Migration failed:', err);
        process.exit(1);
    });
}
