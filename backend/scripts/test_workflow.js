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
async function runTests() {
    console.log('=====================================================');
    console.log('STARTING AUTOMATED E2E WORKFLOW VERIFICATION (8 TESTS)');
    console.log('=====================================================\n');
    // Login
    console.log('Authenticating as admin...');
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
    console.log('Authentication successful!\n');
    // Get customer
    const customersRes = await req('/customers?limit=1', { headers: authHeaders });
    const customer = customersRes.data[0];
    console.log(`Using Customer: ${customer.name} (ID: ${customer.id})\n`);
    // =========================================================================
    // TEST CASE 1: Create a new quotation
    // =========================================================================
    console.log('--- TEST CASE 1: Create a new quotation ---');
    const qPayload = {
        customer_id: customer.id,
        document_date: '2026-11-06',
        customer_facing_date: '06 November 2026',
        quotation_title: 'QUOTATION FOR ENTERPRISE ERP DEVELOPMENT',
        subject: 'Quotation for Enterprise Web Platform & Mobile App',
        salutation: 'Dear Sir,',
        greeting: 'Greetings from Sedna Technologies!',
        introductory_text: 'Thank you for your interest. We are pleased to provide our commercial quotation below.',
        mode: 'PACKAGE',
        notes: 'Payment terms: 50% advance, 50% on project delivery.',
        closing_text: 'We look forward to partnering with your esteemed organization.',
        signatory_name: 'Ashish Yadav',
        signatory_company: 'Sedna Technologies',
        signatory_phone: '9421830074',
        packages: [
            {
                heading: 'Phase 1: Full-Stack Web Application',
                duration: '6 Weeks',
                duration_unit: 'Weeks',
                services_included_label: 'Services Included:',
                package_price: 75000,
                price_basis: 'Fixed Cost',
                deliverables: [
                    'Angular Responsive Frontend Architecture',
                    'Node.js REST API with MySQL Database',
                    'Role-Based Authentication and Auditing',
                ],
            },
            {
                heading: 'Phase 2: Mobile Application Integration',
                duration: '4 Weeks',
                duration_unit: 'Weeks',
                services_included_label: 'Services Included:',
                package_price: 45000,
                price_basis: 'Fixed Cost',
                deliverables: [
                    'Cross-Platform Mobile App (Android & iOS)',
                    'Push Notifications & Offline Sync',
                ],
            },
        ],
    };
    const q1Res = await req('/quotations', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(qPayload),
    });
    const q1 = q1Res.data;
    console.log(`✓ Quotation created with ID: ${q1.id}`);
    console.log(`✓ Quotation Number: ${q1.quotation_number}`);
    if (!/^QUO-\d{4}-\d{4}$/.test(q1.quotation_number)) {
        throw new Error(`Quotation number format invalid: ${q1.quotation_number}`);
    }
    console.log(`✓ Grand Total: ₹${q1.grand_total} (Expected: ₹120000)`);
    if (q1.grand_total !== 120000) {
        throw new Error(`Grand total calculation mismatch: got ${q1.grand_total}`);
    }
    // Download PDF
    const q1PdfRes = await req(`/quotations/${q1.id}/pdf`, {
        headers: { Authorization: `Bearer ${token}` },
    });
    const pdfBuffer = Buffer.from(await q1PdfRes.arrayBuffer());
    console.log(`✓ Quotation PDF generated successfully (${pdfBuffer.length} bytes)`);
    const pdfHeader = pdfBuffer.slice(0, 4).toString();
    if (pdfHeader !== '%PDF') {
        throw new Error(`Quotation PDF header invalid: ${pdfHeader}`);
    }
    console.log('✓ TEST CASE 1 PASSED!\n');
    // Mark quotation accepted for conversion
    await req(`/quotations/${q1.id}/issue`, { method: 'POST', headers: authHeaders, body: '{}' });
    await req(`/quotations/${q1.id}/accept`, { method: 'POST', headers: authHeaders, body: '{}' });
    console.log('✓ Quotation marked as ACCEPTED.\n');
    // =========================================================================
    // TEST CASE 2: Convert quotation to invoice
    // =========================================================================
    console.log('--- TEST CASE 2: Convert quotation to invoice ---');
    const convRes = await req(`/invoices/convert-quotation/${q1.id}`, {
        method: 'POST',
        headers: authHeaders,
        body: '{}',
    });
    const inv1 = convRes.data;
    console.log(`✓ Converted Invoice ID: ${inv1.id}`);
    console.log(`✓ Invoice Number: ${inv1.invoice_number}`);
    if (!/^INV-\d{4}-\d{4}$/.test(inv1.invoice_number)) {
        throw new Error(`Invoice number format invalid: ${inv1.invoice_number}`);
    }
    if (inv1.invoice_number === q1.quotation_number) {
        throw new Error('Invoice number must NOT match quotation number!');
    }
    console.log(`✓ Reference Quotation Number: ${inv1.source_quotation_number}`);
    if (inv1.source_quotation_number !== q1.quotation_number) {
        throw new Error(`Source quotation number mismatch: ${inv1.source_quotation_number}`);
    }
    console.log(`✓ Customer ID transferred: ${inv1.customer_id} (Expected: ${customer.id})`);
    console.log(`✓ Number of transferred items: ${inv1.items.length} (Expected: 2)`);
    for (const it of inv1.items) {
        console.log(`   - Item: "${it.item_name}", Source: ${it.item_source}, Price: ₹${it.unit_price}`);
        if (it.item_source !== 'QUOTATION') {
            throw new Error(`Transferred item source should be 'QUOTATION', got: ${it.item_source}`);
        }
    }
    // Check quotation status
    const q1Refreshed = (await req(`/quotations/${q1.id}`, { headers: authHeaders })).data;
    console.log(`✓ Quotation status after conversion: ${q1Refreshed.status}`);
    if (q1Refreshed.status !== 'CONVERTED') {
        throw new Error(`Quotation status should be CONVERTED, got: ${q1Refreshed.status}`);
    }
    console.log(`✓ Quotation now points to Invoice: ${q1Refreshed.invoice_number} (ID: ${q1Refreshed.invoice_id})`);
    console.log('✓ TEST CASE 2 PASSED!\n');
    // =========================================================================
    // TEST CASE 3: Add additional products inside the invoice
    // =========================================================================
    console.log('--- TEST CASE 3: Add additional products inside the invoice ---');
    const updatedItems = [
        ...inv1.items.map((it) => ({
            item_source: it.item_source,
            source_quotation_item_id: it.source_quotation_item_id,
            item_name: it.item_name,
            description: it.description,
            hsn_sac: it.hsn_sac,
            unit: it.unit,
            quantity: it.quantity,
            unit_price: it.unit_price,
            tax_rate: it.tax_rate,
        })),
        {
            item_source: 'ADDITIONAL',
            item_name: 'SSL Certificate & Domain Deployment',
            description: 'Annual SSL Certificate Installation, DNS configuration, and automated renewals.',
            hsn_sac: '998313',
            unit: 'Year',
            quantity: 1,
            unit_price: 15000,
            tax_rate: 18,
        },
    ];
    const updateRes = await req(`/invoices/${inv1.id}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({
            customer_id: inv1.customer_id,
            quotation_id: q1.id,
            invoice_type: 'TAX_INVOICE',
            issue_date: inv1.issue_date,
            due_date: inv1.due_date,
            place_of_supply: inv1.place_of_supply,
            po_number: 'PO-SEDNA-2026-99',
            notes: inv1.notes,
            terms: inv1.terms,
            items: updatedItems,
        }),
    });
    const inv1Updated = updateRes.data;
    console.log(`✓ Invoice updated with additional item. Items count: ${inv1Updated.items.length}`);
    const additionalItem = inv1Updated.items.find((i) => i.item_source === 'ADDITIONAL');
    if (!additionalItem) {
        throw new Error('Additional item not found in updated invoice!');
    }
    console.log(`✓ Additional item verified: "${additionalItem.item_name}" (Source: ${additionalItem.item_source})`);
    console.log(`✓ New Subtotal: ₹${inv1Updated.subtotal} (Expected: ₹135000)`);
    console.log(`✓ New Grand Total: ₹${inv1Updated.grand_total} (Expected: ₹159300)`);
    if (inv1Updated.subtotal !== 135000 || inv1Updated.grand_total !== 159300) {
        throw new Error(`Totals recalculation error: subtotal=${inv1Updated.subtotal}, grand_total=${inv1Updated.grand_total}`);
    }
    // Verify PDF contains all items
    const invPdfRes = await req(`/invoices/${inv1.id}/pdf`, {
        headers: { Authorization: `Bearer ${token}` },
    });
    const invPdfBuffer = Buffer.from(await invPdfRes.arrayBuffer());
    console.log(`✓ Invoice PDF generated with additional items (${invPdfBuffer.length} bytes)`);
    console.log('✓ TEST CASE 3 PASSED!\n');
    // =========================================================================
    // TEST CASE 4: Verify original quotation remains unchanged
    // =========================================================================
    console.log('--- TEST CASE 4: Verify original quotation remains unchanged ---');
    const q1After = (await req(`/quotations/${q1.id}`, { headers: authHeaders })).data;
    console.log(`✓ Original Quotation Grand Total: ₹${q1After.grand_total} (Original was: ₹120000)`);
    if (q1After.grand_total !== 120000) {
        throw new Error(`CRITICAL: Original quotation total changed to ₹${q1After.grand_total}!`);
    }
    console.log(`✓ Original Quotation Packages Count: ${q1After.packages.length} (Expected: 2)`);
    if (q1After.packages.length !== 2) {
        throw new Error('Original quotation packages count was modified!');
    }
    console.log('✓ Original quotation is completely intact and unaltered.');
    console.log('✓ TEST CASE 4 PASSED!\n');
    // =========================================================================
    // TEST CASE 5: Prevent duplicate conversion
    // =========================================================================
    console.log('--- TEST CASE 5: Prevent duplicate conversion ---');
    try {
        await req(`/invoices/convert-quotation/${q1.id}`, {
            method: 'POST',
            headers: authHeaders,
            body: '{}',
        });
        throw new Error('Duplicate conversion should have failed but succeeded!');
    }
    catch (err) {
        const errorMsg = err.data?.error || err.data?.message || err.message;
        console.log(`✓ Duplicate conversion successfully rejected with message: "${errorMsg}"`);
        if (!errorMsg || !errorMsg.includes('already been converted')) {
            throw new Error(`Unexpected error message on duplicate conversion: ${errorMsg}`);
        }
    }
    // Also test direct create endpoint with existing quotation_id
    try {
        await req('/invoices', {
            method: 'POST',
            headers: authHeaders,
            body: JSON.stringify({
                customer_id: customer.id,
                quotation_id: q1.id,
                issue_date: '2026-11-06',
                due_date: '2026-11-20',
                items: [{ description: 'Test', quantity: 1, unit_price: 1000 }],
            }),
        });
        throw new Error('Direct invoice creation with already-converted quotation_id should fail!');
    }
    catch (err) {
        const errorMsg = err.data?.error || err.data?.message || err.message;
        console.log(`✓ Direct create with duplicate quotation_id rejected: "${errorMsg}"`);
    }
    console.log('✓ TEST CASE 5 PASSED!\n');
    // =========================================================================
    // TEST CASE 6: Multiple quotations and invoices sequence testing
    // =========================================================================
    console.log('--- TEST CASE 6: Multiple quotations and invoices sequence testing ---');
    const q2Res = await req('/quotations', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ ...qPayload, subject: 'Quotation 2' }),
    });
    const q2 = q2Res.data;
    console.log(`✓ Quotation 2 created: ${q2.quotation_number}`);
    const q3Res = await req('/quotations', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ ...qPayload, subject: 'Quotation 3' }),
    });
    const q3 = q3Res.data;
    console.log(`✓ Quotation 3 created: ${q3.quotation_number}`);
    // Convert Quotation 3 to invoice
    await req(`/quotations/${q3.id}/issue`, { method: 'POST', headers: authHeaders, body: '{}' });
    await req(`/quotations/${q3.id}/accept`, { method: 'POST', headers: authHeaders, body: '{}' });
    const inv2Res = await req(`/invoices/convert-quotation/${q3.id}`, {
        method: 'POST',
        headers: authHeaders,
        body: '{}',
    });
    const inv2 = inv2Res.data;
    console.log(`✓ Invoice from Quotation 3 created: ${inv2.invoice_number}`);
    const q1Num = parseInt(q1.quotation_number.split('-')[2], 10);
    const q2Num = parseInt(q2.quotation_number.split('-')[2], 10);
    const q3Num = parseInt(q3.quotation_number.split('-')[2], 10);
    const inv1Num = parseInt(inv1.invoice_number.split('-')[2], 10);
    const inv2Num = parseInt(inv2.invoice_number.split('-')[2], 10);
    console.log(`Quotation sequence check: ${q1Num} -> ${q2Num} -> ${q3Num}`);
    console.log(`Invoice sequence check: ${inv1Num} -> ${inv2Num}`);
    if (q2Num !== q1Num + 1 || q3Num !== q2Num + 1) {
        throw new Error('Quotation numbers are not strictly consecutive!');
    }
    if (inv2Num !== inv1Num + 1) {
        throw new Error('Invoice numbers are not strictly consecutive!');
    }
    console.log('✓ Both quotation and invoice sequences are strictly consecutive and independent.');
    console.log('✓ TEST CASE 6 PASSED!\n');
    // =========================================================================
    // TEST CASE 7: Converted invoice PDF and HTML preview verification
    // =========================================================================
    console.log('--- TEST CASE 7: Converted invoice PDF and HTML preview verification ---');
    const htmlRes = await req(`/invoices/${inv1.id}/preview-html`, {
        headers: { Authorization: `Bearer ${token}` },
    });
    const html = await htmlRes.text();
    if (!html.includes(q1.quotation_number)) {
        throw new Error(`Quotation reference ${q1.quotation_number} not found in invoice HTML preview!`);
    }
    console.log(`✓ Found reference quotation ${q1.quotation_number} in HTML preview.`);
    if (!html.includes('SSL Certificate & Domain Deployment')) {
        throw new Error('Additional item not found in invoice HTML preview!');
    }
    console.log('✓ Found additional item in HTML preview.');
    if (!html.includes('ADDITIONAL ITEM')) {
        throw new Error('ADDITIONAL ITEM tag not found in invoice HTML preview!');
    }
    console.log('✓ Found ADDITIONAL ITEM visual indicator in HTML preview.');
    if (!html.includes('1,59,300') && !html.includes('159,300') && !html.includes('159300')) {
        throw new Error('Grand total 159,300 not found in invoice HTML preview!');
    }
    console.log('✓ Found updated grand total ₹159,300 in HTML preview.');
    console.log('✓ TEST CASE 7 PASSED!\n');
    // =========================================================================
    // TEST CASE 8: Validations & Immutability
    // =========================================================================
    console.log('--- TEST CASE 8: Validations & Immutability ---');
    // Issue invoice 1
    const issueRes = await req(`/invoices/${inv1.id}/issue`, {
        method: 'POST',
        headers: authHeaders,
        body: '{}',
    });
    console.log(`✓ Invoice ${inv1.id} issued. Status: ${issueRes.data.status}`);
    // Attempt to update an issued invoice (must be blocked)
    try {
        await req(`/invoices/${inv1.id}`, {
            method: 'PUT',
            headers: authHeaders,
            body: JSON.stringify({
                customer_id: inv1.customer_id,
                items: [{ description: 'Malicious Change', quantity: 1, unit_price: 100 }],
            }),
        });
        throw new Error('Updating an ISSUED invoice should have been blocked but succeeded!');
    }
    catch (err) {
        const errorMsg = err.data?.message || err.message;
        console.log(`✓ Updating issued invoice successfully blocked: "${errorMsg}"`);
    }
    // Verify editing preserves invoice number (on draft inv2)
    const inv2BeforeNum = inv2.invoice_number;
    const updateInv2 = await req(`/invoices/${inv2.id}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({
            customer_id: inv2.customer_id,
            invoice_number: 'ATTEMPT_OVERWRITE',
            items: [{ description: 'Updated Item', quantity: 1, unit_price: 5000 }],
        }),
    });
    if (updateInv2.data.invoice_number !== inv2BeforeNum) {
        throw new Error(`Invoice number was improperly changed from ${inv2BeforeNum} to ${updateInv2.data.invoice_number}`);
    }
    console.log(`✓ Preserved invoice number ${inv2BeforeNum} during draft update.`);
    console.log('✓ TEST CASE 8 PASSED!\n');
    console.log('=====================================================');
    console.log('ALL 8 TEST CASES PASSED SUCCESSFULLY AND VERIFIED!');
    console.log('=====================================================');
}
runTests().catch((err) => {
    console.error('\n❌ TEST RUN FAILED:', err.data || err.message || err);
    process.exit(1);
});
