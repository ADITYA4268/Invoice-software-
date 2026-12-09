"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = require("../config/database");
async function seedAdditionalPackages() {
    console.log('Connecting to database to seed additional service packages...');
    const pool = (0, database_1.getDbPool)();
    const packagesToAdd = [
        {
            code: 'PKG-EWP-FULL',
            title: 'Enterprise Web Platform & Portal Package',
            description: 'Custom modern responsive web application with backend API and admin dashboard',
            duration: '6 Months',
            duration_unit: 'Month',
            price: 75000.0,
            price_basis: 'Fixed Project',
            note: 'Hosting and domain charges billed separately at actuals. 18% GST extra.',
            sort_order: 3,
            deliverables: [
                'Custom Responsive Angular / React High-Performance Web Architecture',
                'Secure Node.js Microservices REST API & MariaDB Schema Design',
                'Administrative Executive Console with Role-Based Access Control (RBAC)',
                'SSL Encryption, Enterprise Security Hardening & Zero-Downtime Deployment',
                '6 Months Priority Bug Fixes, Code Warranty & Maintenance Support',
            ],
        },
        {
            code: 'PKG-ERP-AUTO',
            title: 'Enterprise Cloud ERP & Business Automation Suite',
            description: 'End-to-end quotation, tax invoicing, payment tracking, and GST reporting solution',
            duration: '1 Year',
            duration_unit: 'Year',
            price: 120000.0,
            price_basis: 'Annual License',
            note: 'Includes automated weekly backups and on-site training sessions for office personnel.',
            sort_order: 4,
            deliverables: [
                'Complete Quotation, Tax Invoicing & Collections Payment Ledger System',
                'Single-Click Instant PDF Document Generator with QR Code & Corporate Branding',
                'Customer Directory, GSTIN State Matching & Real-Time Financial Telemetry',
                'Automated Database Snapshots, Cloud Server Hosting & Disaster Recovery',
                'Dedicated Technical Account Manager & 24/7 SLA Priority Response',
            ],
        },
        {
            code: 'PKG-AI-BOT',
            title: 'Custom AI Assistant & Conversational Bot Package',
            description: 'Generative AI customer support and lead capture assistant trained on company documents',
            duration: '3 Months',
            duration_unit: 'Month',
            price: 35000.0,
            price_basis: 'Setup & 3 Months Support',
            note: 'LLM API consumption tokens billed directly by provider based on usage.',
            sort_order: 5,
            deliverables: [
                'Enterprise RAG Knowledge Base Vector Embeddings for Company Catalog & Policies',
                'WhatsApp Business Cloud API & Website Interactive Floating Chatbot Widget',
                'Automated Inbound Lead Qualification & CRM Webhook Instant Notification',
                'Human Executive Takeover Desk with Full Real-Time Conversation History',
                'Continuous Bi-Weekly Accuracy Auditing & Response Prompt Fine-Tuning',
            ],
        },
    ];
    for (const pkg of packagesToAdd) {
        const [existing] = await pool.execute('SELECT id FROM service_packages WHERE code = ?', [pkg.code]);
        let pkgId;
        if (existing.length === 0) {
            const [res] = await pool.execute(`INSERT INTO service_packages (
          code, title, description, duration, duration_unit, price, price_basis, note, sort_order, is_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)`, [
                pkg.code,
                pkg.title,
                pkg.description,
                pkg.duration,
                pkg.duration_unit,
                pkg.price,
                pkg.price_basis,
                pkg.note,
                pkg.sort_order,
            ]);
            pkgId = res.insertId;
            console.log(`✓ Inserted package: ${pkg.title} (ID: ${pkgId}, Code: ${pkg.code})`);
            for (let i = 0; i < pkg.deliverables.length; i++) {
                await pool.execute('INSERT INTO package_deliverables (package_id, deliverable_text, sort_order) VALUES (?, ?, ?)', [pkgId, pkg.deliverables[i], i + 1]);
            }
            console.log(`  → Added ${pkg.deliverables.length} deliverables for ${pkg.code}`);
        }
        else {
            pkgId = existing[0].id;
            console.log(`Package ${pkg.code} already exists (ID: ${pkgId}), updating...`);
            await pool.execute(`UPDATE service_packages SET
          title = ?, description = ?, duration = ?, duration_unit = ?, price = ?,
          price_basis = ?, note = ?, sort_order = ?, is_active = TRUE
         WHERE id = ?`, [
                pkg.title,
                pkg.description,
                pkg.duration,
                pkg.duration_unit,
                pkg.price,
                pkg.price_basis,
                pkg.note,
                pkg.sort_order,
                pkgId,
            ]);
            // Refresh deliverables
            await pool.execute('DELETE FROM package_deliverables WHERE package_id = ?', [pkgId]);
            for (let i = 0; i < pkg.deliverables.length; i++) {
                await pool.execute('INSERT INTO package_deliverables (package_id, deliverable_text, sort_order) VALUES (?, ?, ?)', [pkgId, pkg.deliverables[i], i + 1]);
            }
            console.log(`  → Updated ${pkg.deliverables.length} deliverables for ${pkg.code}`);
        }
    }
    // List all packages currently in database
    const [all] = await pool.execute('SELECT id, code, title, duration, price, price_basis FROM service_packages ORDER BY sort_order ASC, id ASC');
    console.log('\nAll Packages in Catalog now:');
    console.table(all);
    process.exit(0);
}
seedAdditionalPackages().catch((err) => {
    console.error('Error seeding packages:', err);
    process.exit(1);
});
