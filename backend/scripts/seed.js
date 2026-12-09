"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.runSeed = runSeed;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const database_1 = require("../config/database");
const logger_1 = require("../utils/logger");
const number_to_words_1 = require("../utils/number-to-words");
async function runSeed() {
    const pool = (0, database_1.getDbPool)();
    logger_1.logger.info('Starting seed process for Sedna Technologies database...');
    // 1. Seed Initial Users
    const passwordAdmin = await bcryptjs_1.default.hash('SednaAdmin@2026!', 10);
    const passwordSales = await bcryptjs_1.default.hash('SednaSales@2026!', 10);
    const passwordAccounts = await bcryptjs_1.default.hash('SednaAccounts@2026!', 10);
    await pool.execute(`INSERT INTO users (email, password_hash, name, role, is_active)
     VALUES 
      ('admin@sednainfosystems.com', ?, 'Administrator', 'ADMIN', TRUE),
      ('sales@sednainfosystems.com', ?, 'Sales Executive', 'SALES', TRUE),
      ('accounts@sednainfosystems.com', ?, 'Accounts Officer', 'ACCOUNTS', TRUE)
     ON DUPLICATE KEY UPDATE 
      name = VALUES(name), role = VALUES(role), password_hash = VALUES(password_hash);`, [passwordAdmin, passwordSales, passwordAccounts]);
    logger_1.logger.info('Users seeded (Admin, Sales, Accounts).');
    // 2. Seed Company Profile
    const [existingProfiles] = await pool.execute('SELECT id FROM company_profiles LIMIT 1');
    if (existingProfiles.length === 0) {
        await pool.execute(`INSERT INTO company_profiles (
        legal_name, display_name, tagline, logo_path,
        address_line1, address_line2, area, city, state, state_code, country, pincode,
        phone1, phone2, phone3, email, website, business_type,
        signatory_name, signatory_designation,
        default_quotation_title, default_intro, default_closing, default_note,
        default_payment_terms, default_validity_days, currency,
        quotation_number_pattern, invoice_number_pattern, default_quotation_mode
      ) VALUES (
        'Sedna Technologies', 'Sedna Technologies', '#START #SUSTAIN #SUCCEED', '/uploads/logo.png',
        'B-317, Jai Industrial Estate', 'Phase-1, MIDC', 'Dombivli E', 'Thane', 'Maharashtra', '27', 'India', '421203',
        '9421830074', '8425043894', '9920432160', 'info@sednainfosystems.com', 'https://www.sednainfosystems.com/index.html', 'Private / Partnership',
        'Ashish Yadav', 'Authorized Signatory',
        'DIGITAL MARKETING & GOOGLE BUSINESS PROFILE QUOTATION',
        'We are pleased to submit our quotation for Digital Marketing and Google Business Profile services to help strengthen your business\\'s online presence and local visibility.',
        'Thank you for considering Sedna Technologies. We look forward to building a long-term business relationship and helping your business grow digitally.',
        'GST, if applicable, will be charged extra. Google Business Profile verification is subject to Google\\'s verification process.',
        'Payment terms: 50% advance upon confirmation, 50% upon delivery/completion.',
        30, 'INR',
        'GL|{sequence}|{MM-YY}', 'INV/{FY}/{sequence}', 'PACKAGE'
      )`);
        logger_1.logger.info('Company profile seeded from Q-508.docx reference.');
    }
    // 3. Seed Document Sequences
    await pool.execute(`INSERT INTO document_sequences (sequence_type, prefix, \`separator\`, current_number, padding, pattern, \`year_month\`, financial_year)
     VALUES 
      ('QUOTATION', 'GL', '|', 508, 3, 'GL|{sequence}|{MM-YY}', '10-26', '2026-27'),
      ('INVOICE', 'INV', '/', 1000, 4, 'INV/{FY}/{sequence}', '10-26', '2026-27')
     ON DUPLICATE KEY UPDATE 
      prefix = VALUES(prefix);`);
    logger_1.logger.info('Document sequences initialized.');
    // 4. Seed Standard Products / Services (Itemized catalog)
    await pool.execute(`INSERT INTO products_services (code, name, description, category, unit, hsn_sac, default_price, tax_rate)
     VALUES 
      ('SRV-WEB', 'Website Development & Design', 'Custom responsive modern business website', 'Web Development', 'Nos', '998313', 25000.00, 18.00),
      ('SRV-APP', 'Mobile Application Development', 'Native / Cross-platform iOS & Android mobile app', 'Mobile Apps', 'Nos', '998313', 45000.00, 18.00),
      ('SRV-DM-MONTH', 'Monthly Digital Marketing Retainer', 'Social media creatives, regular posting, and ad management', 'Digital Marketing', 'Month', '998314', 15000.00, 18.00),
      ('SRV-SEO', 'Search Engine Optimization (SEO)', 'Keyword research, on-page optimization, and backlink building', 'SEO', 'Month', '998314', 10000.00, 18.00),
      ('SRV-WHATSAPP', 'Bulk WhatsApp Messaging Campaign', 'Verified transactional and promotional messaging credits', 'Marketing', 'Campaign', '998314', 5000.00, 18.00)
     ON DUPLICATE KEY UPDATE name = VALUES(name);`);
    logger_1.logger.info('Catalog products/services seeded.');
    // 5. Seed Packages from Q-508.docx
    const [pkg1Rows] = await pool.execute('SELECT id FROM service_packages WHERE code = ?', ['PKG-BDM-1YR']);
    let pkg1Id;
    if (pkg1Rows.length === 0) {
        const [res1] = await pool.execute(`INSERT INTO service_packages (code, title, description, duration, duration_unit, price, price_basis, note, is_demo)
       VALUES ('PKG-BDM-1YR', 'Basic Digital Marketing Package', 'Comprehensive social media creative design and posting', '1 Year', 'Year', 15000.00, 'per year', 'GST, if applicable, will be charged extra.', TRUE)`);
        pkg1Id = res1.insertId;
        const deliverables1 = [
            '40 Social Media Creative Designs',
            '10 Reels Creation',
            'Facebook Account Posting',
            'Instagram Account Posting',
        ];
        for (let i = 0; i < deliverables1.length; i++) {
            await pool.execute('INSERT INTO package_deliverables (package_id, deliverable_text, sort_order) VALUES (?, ?, ?)', [pkg1Id, deliverables1[i], i + 1]);
        }
    }
    else {
        pkg1Id = pkg1Rows[0].id;
    }
    const [pkg2Rows] = await pool.execute('SELECT id FROM service_packages WHERE code = ?', ['PKG-GBP-3MO']);
    let pkg2Id;
    if (pkg2Rows.length === 0) {
        const [res2] = await pool.execute(`INSERT INTO service_packages (code, title, description, duration, duration_unit, price, price_basis, note, is_demo)
       VALUES ('PKG-GBP-3MO', 'Google Business Profile (GBP) Package', 'Local search visibility and business profile setup', '3 Months', 'Month', 9000.00, 'for 3 months', 'Google Business Profile verification is subject to Google\\'s verification process.', TRUE)`);
        pkg2Id = res2.insertId;
        const deliverables2 = [
            'Google Business Profile Setup & Verification',
            'Complete Profile Optimization',
            'Local Search SEO',
            'Business Information & Category Optimization',
            'Local Online Visibility Improvement',
        ];
        for (let i = 0; i < deliverables2.length; i++) {
            await pool.execute('INSERT INTO package_deliverables (package_id, deliverable_text, sort_order) VALUES (?, ?, ?)', [pkg2Id, deliverables2[i], i + 1]);
        }
    }
    else {
        pkg2Id = pkg2Rows[0].id;
    }
    logger_1.logger.info('Service packages seeded.');
    // 6. Seed Demo Customer: Kumkum mattresses
    const [custRows] = await pool.execute('SELECT id FROM customers WHERE customer_code = ?', ['CUST-508']);
    let customerId;
    if (custRows.length === 0) {
        const [custRes] = await pool.execute(`INSERT INTO customers (
        customer_code, customer_type, name, contact_person, email, phone, billing_address, city, state, country, notes
      ) VALUES (
        'CUST-508', 'BUSINESS', 'Kumkum mattresses', 'Store Manager', 'contact@kumkummattresses.example.com', '9421830074',
        'Dombivali East.', 'Dombivli', 'Maharashtra', 'India', 'Reference demo customer from Q-508.docx'
      )`);
        customerId = custRes.insertId;
    }
    else {
        customerId = custRows[0].id;
    }
    logger_1.logger.info('Demo customer seeded.');
    // 7. Seed Demo Quotation (GL|508| 10-26) matching Q-508.docx
    const [quoteRows] = await pool.execute('SELECT id FROM quotations WHERE quotation_number = ?', ['GL|508| 10-26']);
    if (quoteRows.length === 0) {
        const [adminUser] = await pool.execute("SELECT id FROM users WHERE email = 'admin@sednainfosystems.com'");
        const adminId = adminUser[0]?.id || 1;
        const [compProfile] = await pool.execute('SELECT * FROM company_profiles LIMIT 1');
        const compSnapshot = compProfile[0] || {};
        const [custProfile] = await pool.execute('SELECT * FROM customers WHERE id = ?', [customerId]);
        const custSnapshot = custProfile[0] || {};
        const [qRes] = await pool.execute(`INSERT INTO quotations (
        quotation_number, revision_number, customer_id, document_date, customer_facing_date, valid_until,
        quotation_title, subject, salutation, greeting, introductory_text,
        mode, subtotal, discount_amount, taxable_amount, tax_amount, grand_total, amount_in_words,
        currency, notes, closing_text, from_representative, from_mobile,
        signatory_name, signatory_company, signatory_phone,
        status, is_demo, customer_snapshot, company_snapshot, created_by_id
      ) VALUES (
        'GL|508| 10-26', 1, ?, '2026-10-23', '23 October 2026', '2026-11-22',
        'DIGITAL MARKETING & GOOGLE BUSINESS PROFILE QUOTATION',
        'Basic Digital Marketing(Brand Awareness) & Google Business Profile Set Up & Local SEO',
        'Dear Sir,', 'Greetings from Sedna Technologies!',
        'We are pleased to submit our quotation for Digital Marketing and Google Business Profile services to help strengthen your business\\'s online presence and local visibility.',
        'PACKAGE', 24000.00, 0.00, 24000.00, 0.00, 24000.00, ?,
        'INR',
        'GST, if applicable, will be charged extra. Google Business Profile verification is subject to Google\\'s verification process.',
        'Thank you for considering Sedna Technologies. We look forward to building a long-term business relationship and helping your business grow digitally.',
        'Sedna Technologies', '9421830074',
        'Ashish Yadav', 'Sedna Technologies', '9421830074',
        'ACCEPTED', TRUE, ?, ?, ?
      )`, [
            customerId,
            (0, number_to_words_1.numberToIndianWords)(24000),
            JSON.stringify(custSnapshot),
            JSON.stringify(compSnapshot),
            adminId,
        ]);
        const quotationId = qRes.insertId;
        // Package 1: Basic Digital Marketing Package
        const [qp1Res] = await pool.execute(`INSERT INTO quotation_packages (
        quotation_id, sequence_number, heading, duration, duration_unit, services_included_label,
        package_price, price_basis, sort_order
      ) VALUES (
        ?, 1, '1. Basic Digital Marketing Package', '1 Year', 'Year', 'Services Included:',
        15000.00, 'per year', 1
      )`, [quotationId]);
        const qp1Id = qp1Res.insertId;
        const b1 = [
            '40 Social Media Creative Designs',
            '10 Reels Creation',
            'Facebook Account Posting',
            'Instagram Account Posting',
        ];
        for (let i = 0; i < b1.length; i++) {
            await pool.execute('INSERT INTO quotation_package_items (quotation_package_id, deliverable_text, sort_order) VALUES (?, ?, ?)', [qp1Id, b1[i], i + 1]);
        }
        // Package 2: Google Business Profile (GBP) Package
        const [qp2Res] = await pool.execute(`INSERT INTO quotation_packages (
        quotation_id, sequence_number, heading, duration, duration_unit, services_included_label,
        package_price, price_basis, sort_order
      ) VALUES (
        ?, 2, '2. Google Business Profile (GBP) Package', '3 Months', 'Month', 'Services Included:',
        9000.00, 'for 3 months', 2
      )`, [quotationId]);
        const qp2Id = qp2Res.insertId;
        const b2 = [
            'Google Business Profile Setup & Verification',
            'Complete Profile Optimization',
            'Local Search SEO',
            'Business Information & Category Optimization',
            'Local Online Visibility Improvement',
        ];
        for (let i = 0; i < b2.length; i++) {
            await pool.execute('INSERT INTO quotation_package_items (quotation_package_id, deliverable_text, sort_order) VALUES (?, ?, ?)', [qp2Id, b2[i], i + 1]);
        }
        logger_1.logger.info('Reference quotation GL|508| 10-26 demo fixture created.');
    }
    logger_1.logger.info('Database seed completed successfully!');
}
if (require.main === module) {
    runSeed()
        .then(() => {
        console.log('Seed completed.');
        process.exit(0);
    })
        .catch((err) => {
        console.error('Seed failed:', err);
        process.exit(1);
    });
}
