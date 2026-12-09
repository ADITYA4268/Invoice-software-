"use strict";
const BASE_URL = 'http://localhost:5000/api/v1';
async function req(endpoint, options = {}) {
    const url = `${BASE_URL}${endpoint}`;
    const res = await fetch(url, options);
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
        const data = await res.json();
        if (!res.ok) {
            throw { status: res.status, data };
        }
        return data;
    }
    if (!res.ok) {
        const text = await res.text();
        throw { status: res.status, text };
    }
    return res;
}
async function seedTestData() {
    console.log('--- CREATING REALISTIC TEST ENTRIES ---');
    // 1. Authenticate as Admin
    console.log('Logging in as admin...');
    const loginRes = await req('/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            email: 'admin@sednainfosystems.com',
            password: 'SednaAdmin@2026!',
        }),
    });
    const token = loginRes.data.token;
    const authHeaders = {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
    };
    // 2. Fetch Customers
    const custRes = await req('/customers', { headers: authHeaders });
    const customers = custRes.data;
    if (!customers || customers.length === 0) {
        throw new Error('No customers found in database');
    }
    const cust1 = customers[0]; // aditya
    const cust2 = customers[1] || customers[0]; // second customer
    console.log(`Using Customer 1: ${cust1.name} (ID: ${cust1.id})`);
    console.log(`Using Customer 2: ${cust2.name} (ID: ${cust2.id})`);
    // =========================================================================
    // ENTRY 1: Quotation 1 -> Accepted -> Converted to Invoice -> Partial Payment
    // =========================================================================
    console.log('\nCreating Quotation 1 (QUO-2026-0001)...');
    const q1Payload = {
        customer_id: cust1.id,
        document_date: '2026-11-20',
        customer_facing_date: '20 November 2026',
        quotation_title: 'COMMERCIAL PROPOSAL FOR CLOUD ERP PLATFORM',
        subject: 'Cloud ERP Architecture & Executive Analytics Portal',
        salutation: 'Dear Sir,',
        greeting: 'Greetings from Sedna Technologies!',
        introductory_text: 'Thank you for your interest. We are pleased to provide our commercial quotation for the enterprise ERP system.',
        mode: 'PACKAGE',
        notes: 'Payment terms: 30% advance on signing, 40% on milestone beta release, 30% on final go-live.',
        closing_text: 'We look forward to delivering a world-class platform for your business.',
        signatory_name: 'Ashish Yadav',
        signatory_company: 'Sedna Technologies',
        signatory_phone: '9421830074',
        packages: [
            {
                heading: 'Phase 1: Cloud ERP Backend Architecture & DB Cluster',
                duration: '6 Weeks',
                duration_unit: 'Weeks',
                services_included_label: 'Services Included:',
                package_price: 75000,
                price_basis: 'Fixed Cost',
                deliverables: [
                    'High-throughput Node.js microservices with MySQL cluster replication',
                    'Automated CI/CD deployment pipelines & zero-downtime containerization',
                    'Role-based access control (RBAC) & cryptographic audit logging'
                ],
            },
            {
                heading: 'Phase 2: Responsive Angular Web Portal & Executive Dashboards',
                duration: '4 Weeks',
                duration_unit: 'Weeks',
                services_included_label: 'Services Included:',
                package_price: 45000,
                price_basis: 'Fixed Cost',
                deliverables: [
                    'Modern responsive glassmorphic UI matching enterprise guidelines',
                    'Interactive analytics, metrics charts, and real-time revenue telemetry',
                    'One-click PDF document generation & live document preview'
                ],
            },
        ],
    };
    const q1Res = await req('/quotations', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(q1Payload),
    });
    const q1 = q1Res.data;
    console.log(`✓ Created Quotation 1: ${q1.quotation_number} (ID: ${q1.id}) - Total: ₹${q1.grand_total}`);
    // Mark Quotation 1 as ISSUED then ACCEPTED
    await req(`/quotations/${q1.id}/issue`, { method: 'POST', headers: authHeaders, body: '{}' });
    await req(`/quotations/${q1.id}/accept`, { method: 'POST', headers: authHeaders, body: '{}' });
    console.log(`✓ Quotation 1 status updated to ACCEPTED`);
    // Convert Quotation 1 into Tax Invoice 1
    console.log('\nConverting Quotation 1 into Invoice 1 (INV-2026-0001)...');
    const convRes = await req(`/invoices/convert-quotation/${q1.id}`, {
        method: 'POST',
        headers: authHeaders,
        body: '{}',
    });
    const inv1 = convRes.data;
    console.log(`✓ Converted into Invoice: ${inv1.invoice_number} (ID: ${inv1.id})`);
    // Add additional item to Invoice 1 (SSL Security & Annual Hosting)
    const inv1UpdatePayload = {
        customer_id: inv1.customer_id,
        issue_date: '2026-11-22',
        due_date: '2026-12-07',
        place_of_supply: 'Maharashtra (27)',
        payment_terms: 'Due within 15 days',
        po_number: 'PO-2026-ERP-01',
        notes: 'Thank you for your business. Please remit payments as per terms.',
        items: [
            ...inv1.items.map((it) => ({
                item_source: it.item_source,
                source_quotation_item_id: it.source_quotation_item_id,
                item_name: it.item_name || it.description,
                description: it.description,
                hsn_sac: it.hsn_sac || '998313',
                quantity: Number(it.quantity),
                unit_price: Number(it.unit_price),
                tax_rate: 18,
            })),
            {
                item_source: 'ADDITIONAL',
                item_name: 'SSL Wildcard Security & Annual Cloud Infrastructure',
                description: 'Multi-domain SSL encryption and managed cloud hosting maintenance',
                hsn_sac: '998315',
                quantity: 1,
                unit_price: 15000,
                tax_rate: 18,
            },
        ],
    };
    const inv1UpdatedRes = await req(`/invoices/${inv1.id}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify(inv1UpdatePayload),
    });
    const inv1Updated = inv1UpdatedRes.data;
    console.log(`✓ Invoice 1 updated with additional items - Total: ₹${inv1Updated.grand_total}`);
    // Issue Invoice 1
    await req(`/invoices/${inv1.id}/issue`, {
        method: 'POST',
        headers: authHeaders,
    });
    console.log(`✓ Invoice 1 issued! Status: ISSUED`);
    // Record Partial Payment for Invoice 1
    console.log('\nRecording Partial Payment for Invoice 1 (PAY-2026-0001)...');
    const pay1Res = await req('/payments', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
            invoice_id: inv1.id,
            amount: 50000,
            payment_date: '2026-11-23',
            payment_method: 'BANK_TRANSFER',
            reference_number: 'HDFC9842103847',
            notes: 'Initial 30% mobilization advance received via NEFT',
        }),
    });
    console.log(`✓ Payment recorded for Invoice 1: ID ${pay1Res.data.paymentId} - Amount: ₹50,000`);
    // =========================================================================
    // ENTRY 2: Quotation 2 (QUO-2026-0002) - Digital Marketing -> Accepted
    // =========================================================================
    console.log('\nCreating Quotation 2 (QUO-2026-0002)...');
    const q2Payload = {
        customer_id: cust2.id,
        document_date: '2026-11-23',
        customer_facing_date: '23 November 2026',
        quotation_title: 'DIGITAL MARKETING & GOOGLE BUSINESS PROFILE PROPOSAL',
        subject: 'Local SEO & Content Authority Growth Campaign',
        salutation: 'Dear Team,',
        greeting: 'Greetings from Sedna Technologies!',
        introductory_text: 'We are pleased to submit our commercial proposal for local visibility, Google Business optimization, and search engine ranking.',
        mode: 'PACKAGE',
        notes: 'Billing cycle: Monthly recurring or advance quarterly discount.',
        closing_text: 'Thanking you and assuring you of our best professional services.',
        signatory_name: 'Ashish Yadav',
        signatory_company: 'Sedna Technologies',
        signatory_phone: '9421830074',
        packages: [
            {
                heading: 'Package 1: Local SEO & Google Business Profile 360 Optimization',
                duration: '3 Months',
                duration_unit: 'Months',
                services_included_label: 'Services Included:',
                package_price: 25000,
                price_basis: 'per quarter',
                deliverables: [
                    'Google Business Profile category audit, geotagged photos, and verified citations',
                    'Local 3-Pack map ranking optimization and review collection workflow',
                    'Monthly search intent analytics and competitor keyword tracking'
                ],
            },
            {
                heading: 'Package 2: High-Authority Content & Backlink Outreach',
                duration: '3 Months',
                duration_unit: 'Months',
                services_included_label: 'Services Included:',
                package_price: 20000,
                price_basis: 'per quarter',
                deliverables: [
                    '6 high-authority technical blog articles crafted for organic search',
                    'Domain authority building with verified niche business listings',
                    'Conversion tracking setup via Google Analytics 4 (GA4)'
                ],
            },
        ],
    };
    const q2Res = await req('/quotations', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(q2Payload),
    });
    const q2 = q2Res.data;
    console.log(`✓ Created Quotation 2: ${q2.quotation_number} (ID: ${q2.id}) - Total: ₹${q2.grand_total}`);
    // Mark Quotation 2 as ISSUED then ACCEPTED
    await req(`/quotations/${q2.id}/issue`, { method: 'POST', headers: authHeaders, body: '{}' });
    await req(`/quotations/${q2.id}/accept`, { method: 'POST', headers: authHeaders, body: '{}' });
    console.log(`✓ Quotation 2 status updated to ACCEPTED`);
    // =========================================================================
    // ENTRY 3: Direct Tax Invoice 2 (INV-2026-0002) - IT Infrastructure & Support -> Paid
    // =========================================================================
    console.log('\nCreating Direct Tax Invoice 2 (INV-2026-0002)...');
    const inv2Payload = {
        customer_id: cust2.id,
        issue_date: '2026-11-24',
        due_date: '2026-12-09',
        place_of_supply: 'Maharashtra (27)',
        payment_terms: 'Immediate upon delivery',
        po_number: 'PO-INFRA-8839',
        notes: 'Statutory Tax Invoice for IT support & security infrastructure.',
        items: [
            {
                item_source: 'ADDITIONAL',
                item_name: 'Annual Managed IT Infrastructure & Network Support',
                description: 'Comprehensive 24/7 workstation monitoring, router firewall configuration, and backup verification',
                hsn_sac: '998313',
                quantity: 1,
                unit_price: 30000,
                tax_rate: 18,
            },
            {
                item_source: 'ADDITIONAL',
                item_name: 'Endpoint Anti-Ransomware & Cloud Backup Licenses',
                description: 'Annual corporate endpoint security suite licenses for 10 users',
                hsn_sac: '997331',
                quantity: 10,
                unit_price: 1500,
                tax_rate: 18,
            },
        ],
    };
    const inv2Res = await req('/invoices', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(inv2Payload),
    });
    const inv2 = inv2Res.data;
    console.log(`✓ Created Direct Invoice 2: ${inv2.invoice_number} (ID: ${inv2.id}) - Total: ₹${inv2.grand_total}`);
    // Issue Invoice 2
    await req(`/invoices/${inv2.id}/issue`, {
        method: 'POST',
        headers: authHeaders,
    });
    console.log(`✓ Invoice 2 issued! Status: ISSUED`);
    // Record Full Payment for Invoice 2
    console.log('\nRecording Full Payment for Invoice 2 (PAY-2026-0002)...');
    const pay2Res = await req('/payments', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
            invoice_id: inv2.id,
            amount: inv2.grand_total,
            payment_date: '2026-11-25',
            payment_method: 'UPI',
            reference_number: 'UPI/234918239012/GPay',
            notes: 'Full invoice amount settled via instant UPI payment',
        }),
    });
    console.log(`✓ Payment recorded for Invoice 2: ID ${pay2Res.data.paymentId} - Amount: ₹${inv2.grand_total}`);
    // =========================================================================
    // ENTRY 4: Quotation 3 (QUO-2026-0003) - AI Automation & Chatbot -> Draft
    // =========================================================================
    console.log('\nCreating Quotation 3 (QUO-2026-0003 - Draft)...');
    const q3Payload = {
        customer_id: cust1.id,
        document_date: '2026-11-25',
        customer_facing_date: '25 November 2026',
        quotation_title: 'PROPOSAL FOR AI CUSTOMER AGENT AUTOMATION',
        subject: 'Enterprise AI Assistant & Knowledge Base RAG Solution',
        salutation: 'Dear Sir,',
        greeting: 'Greetings from Sedna Technologies!',
        introductory_text: 'Thank you for your inquiry regarding enterprise AI customer support automation. We are pleased to provide this draft proposal for your evaluation.',
        mode: 'PACKAGE',
        notes: 'Draft proposal subject to technical scope finalization.',
        closing_text: 'We are available for a detailed technical walkthrough at your convenience.',
        signatory_name: 'Ashish Yadav',
        signatory_company: 'Sedna Technologies',
        signatory_phone: '9421830074',
        packages: [
            {
                heading: 'Custom Conversational AI & WhatsApp Business API Integration',
                duration: '5 Weeks',
                duration_unit: 'Weeks',
                services_included_label: 'Services Included:',
                package_price: 60000,
                price_basis: 'Fixed Cost',
                deliverables: [
                    'Domain-specific knowledge base vector embeddings with RAG pipeline',
                    'Automated lead qualification and CRM sync via Webhook API',
                    'Human agent handover console with full chat history'
                ],
            },
        ],
    };
    const q3Res = await req('/quotations', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(q3Payload),
    });
    const q3 = q3Res.data;
    console.log(`✓ Created Quotation 3: ${q3.quotation_number} (ID: ${q3.id}) - Status: ${q3.status} - Total: ₹${q3.grand_total}`);
    console.log('\n=============================================');
    console.log('REALISTIC TEST ENTRIES CREATED SUCCESSFULLY!');
    console.log('=============================================');
}
seedTestData().catch(err => {
    console.error('Failed to seed test data:', err);
    process.exit(1);
});
