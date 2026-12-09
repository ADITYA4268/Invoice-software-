"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderInvoiceHtml = renderInvoiceHtml;
const quotation_template_1 = require("./quotation-template");
function isPackageItem(it) {
    const code = String(it?.item_code || '').trim().toUpperCase();
    const unit = String(it?.unit || '').trim().toLowerCase();
    const desc = String(it?.description || '');
    return code.startsWith('PKG') || unit === 'package' || /services included\s*:/i.test(desc);
}
function getInvoiceItemTitle(it) {
    const stripSeq = (val) => val.replace(/^\s*(?:\d+[.)]\s*)+/, '').trim();
    const name = String(it?.item_name || '').trim();
    if (name) {
        return isPackageItem(it) ? stripSeq(name) || name : name;
    }
    const desc = String(it?.description || '').trim();
    if (/services included\s*:/i.test(desc)) {
        const firstLine = desc.split(/\r?\n/)[0]?.trim();
        if (firstLine && !/^services included\s*:/i.test(firstLine)) {
            return stripSeq(firstLine) || firstLine;
        }
    }
    return isPackageItem(it) ? stripSeq(desc) || desc : desc;
}
function shouldShowInvoiceItemDescription(it) {
    const desc = String(it?.description || '').trim();
    if (!desc)
        return false;
    if (isPackageItem(it))
        return false;
    return desc !== String(it?.item_name || '').trim();
}
function renderInvoiceHtml(data) {
    const { invoice, company, customer } = data;
    const logoDataUri = (0, quotation_template_1.getBase64Logo)(company.logo_path);
    const formatInr = (num) => {
        return Number(num || 0).toLocaleString('en-IN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });
    };
    const formatDate = (dStr) => {
        if (!dStr)
            return '';
        const d = new Date(dStr);
        const day = String(d.getDate()).padStart(2, '0');
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const year = d.getFullYear();
        return `${day}/${month}/${year}`;
    };
    const items = invoice.items || [];
    const isGstInvoice = invoice.invoice_type === 'TAX_INVOICE' &&
        company?.is_gst_registered !== false &&
        company?.is_gst_registered !== 0;
    const isIntraState = Number(invoice.cgst_amount || 0) > 0 ||
        Number(invoice.sgst_amount || 0) > 0 ||
        (!invoice.igst_amount && (invoice.place_of_supply || '').includes('27'));
    const paidAmount = Number(invoice.amount_paid || invoice.paid_amount || 0);
    const balanceDue = Number(invoice.balance_due !== undefined ? invoice.balance_due : invoice.grand_total - paidAmount);
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${invoice.invoice_type === 'TAX_INVOICE' ? 'TAX INVOICE' : 'INVOICE'} - ${invoice.invoice_number}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 14mm 16mm 14mm 16mm;
      @bottom-right {
        content: counter(page);
        font-family: 'Segoe UI', Arial, sans-serif;
        font-size: 8.5pt;
        color: #4b5563;
      }
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 9pt;
      line-height: 1.4;
      color: #111827;
      background: #ffffff;
    }

    @media screen {
      body {
        padding: 34px 36px 28px 42px;
      }
    }

    /* Header */
    .header-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 12px;
    }

    .header-table td {
      vertical-align: top;
    }

    .supplier-info-cell {
      width: 65%;
    }

    .logo-and-details {
      display: flex;
      align-items: flex-start;
      gap: 16px;
    }

    .doc-logo {
      max-width: 130px;
      max-height: 65px;
      object-fit: contain;
    }

    .comp-name {
      font-size: 13.5pt;
      font-weight: 700;
      color: #000000;
      margin-bottom: 2px;
    }

    .comp-lines {
      font-size: 8.5pt;
      color: #1f2937;
      line-height: 1.35;
    }

    .comp-gstin {
      font-size: 8.5pt;
      font-weight: 600;
      color: #111827;
      margin-top: 2px;
    }

    .doc-title-cell {
      width: 35%;
      text-align: right;
    }

    .main-doc-title {
      font-size: 18pt;
      font-weight: 700;
      letter-spacing: 0.5px;
      color: #000000;
      text-transform: uppercase;
      margin-top: 50px;
    }

    /* Meta Grid Box */
    .meta-box-table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #9ca3af;
      margin-bottom: 10px;
      font-size: 8.5pt;
    }

    .meta-box-table td {
      padding: 5px 8px;
      vertical-align: top;
    }

    .meta-left-col {
      width: 50%;
      border-right: 1px solid #9ca3af;
    }

    .meta-right-col {
      width: 50%;
    }

    .meta-line {
      display: flex;
      margin-bottom: 2px;
    }

    .meta-label {
      width: 110px;
      color: #374151;
    }

    .meta-sep {
      width: 12px;
      text-align: center;
    }

    .meta-val {
      font-weight: 600;
      color: #000000;
      flex: 1;
    }

    /* Bill To Box */
    .bill-to-box {
      border: 1px solid #9ca3af;
      margin-bottom: 10px;
      font-size: 8.5pt;
    }

    .bill-to-head {
      background-color: #ffffff;
      padding: 4px 8px;
      font-weight: 700;
      color: #111827;
      border-bottom: 1px solid #e5e7eb;
    }

    .bill-to-body {
      padding: 6px 8px;
      line-height: 1.35;
    }

    .customer-name {
      font-size: 9.5pt;
      font-weight: 700;
      color: #000000;
      margin-bottom: 1px;
    }

    /* Items Table */
    .items-table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #9ca3af;
      margin-bottom: 10px;
      font-size: 8.5pt;
    }

    .items-table th, .items-table td {
      border: 1px solid #9ca3af;
      padding: 5px 6px;
    }

    .items-table th {
      background-color: #f9fafb;
      font-weight: 700;
      color: #111827;
      text-align: center;
      font-size: 8pt;
    }

    .th-sub {
      border-top: 1px solid #9ca3af;
      font-weight: 600;
      font-size: 7.5pt;
    }

    .items-table td {
      vertical-align: top;
    }

    .text-center { text-align: center; }
    .text-right { text-align: right; }
    .text-left { text-align: left; }

    .item-title {
      font-weight: 700;
      color: #000000;
    }

    .item-description {
      color: #4b5563;
      font-size: 8pt;
      margin-top: 2px;
      line-height: 1.3;
    }

    .item-badge-add {
      display: inline-block;
      font-size: 6.5pt;
      font-weight: 700;
      background: #fef3c7;
      color: #92400e;
      border: 1px solid #fde68a;
      padding: 1px 4px;
      border-radius: 2px;
      margin-bottom: 2px;
      text-transform: uppercase;
    }

    /* Bottom Section */
    .bottom-table {
      width: 100%;
      border-collapse: collapse;
    }

    .bottom-table td {
      vertical-align: top;
    }

    .bottom-left-cell {
      width: 56%;
      padding-right: 12px;
    }

    .bottom-right-cell {
      width: 44%;
    }

    .section-title {
      font-size: 8.5pt;
      font-weight: 600;
      color: #374151;
      margin-bottom: 2px;
    }

    .words-block {
      margin-bottom: 12px;
    }

    .words-val {
      font-size: 9pt;
      font-weight: 700;
      font-style: italic;
      color: #000000;
      line-height: 1.35;
    }

    .notes-block {
      margin-bottom: 14px;
      font-size: 8.5pt;
      line-height: 1.35;
    }

    .terms-block {
      font-size: 8.5pt;
      line-height: 1.4;
      color: #1f2937;
    }

    .bank-details-box {
      font-size: 10.5pt;
      line-height: 1.5;
      color: #111827;
      font-weight: 500;
      margin-top: 3px;
    }

    .bank-title {
      font-size: 11pt;
      font-weight: 700;
      color: #111827;
      margin-bottom: 3px;
    }

    /* Calculation Table */
    .calc-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 8.5pt;
      margin-bottom: 24px;
    }

    .calc-table td {
      padding: 3px 0;
    }

    .calc-label {
      text-align: right;
      padding-right: 16px;
      color: #374151;
    }

    .calc-val {
      text-align: right;
      font-weight: 600;
      color: #111827;
      width: 95px;
    }

    .total-row td {
      border-top: 1px solid #9ca3af;
      padding-top: 4px;
      font-size: 9.5pt;
      font-weight: 700;
      color: #000000;
    }

    .paid-val {
      color: #dc2626;
      font-weight: 600;
    }

    .balance-due-row td {
      border-top: 1px solid #e5e7eb;
      padding-top: 4px;
      font-size: 9.5pt;
      font-weight: 700;
      color: #000000;
    }

    /* Signature Box */
    .signatory-wrap {
      text-align: right;
      margin-top: 16px;
    }

    .sig-company {
      font-size: 8.5pt;
      font-weight: 600;
      color: #111827;
      margin-bottom: 45px;
    }

    .sig-line-wrap {
      display: inline-block;
      text-align: center;
      width: 190px;
    }

    .sig-line {
      border-top: 1px solid #6b7280;
      padding-top: 4px;
      font-size: 8pt;
      color: #374151;
    }
  </style>
</head>
<body>

  <!-- Top Header Table -->
  <table class="header-table">
    <tr>
      <td class="supplier-info-cell">
        <div class="logo-and-details">
          ${logoDataUri ? `<img src="${logoDataUri}" class="doc-logo" alt="Sedna Logo" />` : ''}
          <div>
            <div class="comp-name">${company.legal_name || 'Sedna Technologies'}</div>
            <div class="comp-lines">
              ${company.address_line1 || ''}<br>
              ${company.address_line2 ? `${company.address_line2}<br>` : ''}
              ${company.city || ''} ${company.state || ''} ${company.pincode || ''}<br>
              ${company.country || 'India'}
            </div>
            ${isGstInvoice && company.gstin ? `<div class="comp-gstin">GSTIN ${company.gstin}</div>` : ''}
          </div>
        </div>
      </td>
      <td class="doc-title-cell">
        <div class="main-doc-title">${invoice.invoice_type === 'TAX_INVOICE' ? 'TAX INVOICE' : 'INVOICE'}</div>
      </td>
    </tr>
  </table>

  <!-- Metadata Box -->
  <table class="meta-box-table">
    <tr>
      <td class="meta-left-col">
        <div class="meta-line">
          <span class="meta-label">#</span>
          <span class="meta-sep">:</span>
          <span class="meta-val">${invoice.invoice_number}</span>
        </div>
        <div class="meta-line">
          <span class="meta-label">Invoice Date</span>
          <span class="meta-sep">:</span>
          <span class="meta-val">${formatDate(invoice.issue_date || invoice.created_at)}</span>
        </div>
        <div class="meta-line">
          <span class="meta-label">Terms</span>
          <span class="meta-sep">:</span>
          <span class="meta-val">${invoice.payment_terms || 'Due on Receipt'}</span>
        </div>
        <div class="meta-line">
          <span class="meta-label">Due Date</span>
          <span class="meta-sep">:</span>
          <span class="meta-val">${formatDate(invoice.due_date || invoice.issue_date)}</span>
        </div>
        ${invoice.source_quotation_number
        ? `
        <div class="meta-line">
          <span class="meta-label">Ref Quotation</span>
          <span class="meta-sep">:</span>
          <span class="meta-val">${invoice.source_quotation_number}</span>
        </div>`
        : ''}
      </td>
      <td class="meta-right-col">
        <div class="meta-line">
          <span class="meta-label">Place Of Supply</span>
          <span class="meta-sep">:</span>
          <span class="meta-val">${invoice.place_of_supply || 'Maharashtra (27)'}</span>
        </div>
        ${invoice.po_number
        ? `
        <div class="meta-line">
          <span class="meta-label">PO Number</span>
          <span class="meta-sep">:</span>
          <span class="meta-val">${invoice.po_number}</span>
        </div>`
        : ''}
      </td>
    </tr>
  </table>

  <!-- Bill To Box -->
  <div class="bill-to-box">
    <div class="bill-to-head">Bill To</div>
    <div class="bill-to-body">
      <div class="customer-name">${customer.name || invoice.customer_name}</div>
      ${customer.gstin || invoice.customer_gstin ? `<div>GSTIN ${customer.gstin || invoice.customer_gstin}</div>` : ''}
      ${customer.billing_address || invoice.customer_address ? `<div>${(customer.billing_address || invoice.customer_address).replace(/\n/g, ', ')}</div>` : ''}
    </div>
  </div>

  <!-- Items Table -->
  <table class="items-table">
    <thead>
      ${!isGstInvoice
        ? `
        <tr>
          <th style="width: 5%;">#</th>
          <th class="text-left" style="width: 55%;">Item &amp; Description</th>
          <th style="width: 12%;">Qty</th>
          <th class="text-right" style="width: 14%;">Rate</th>
          <th class="text-right" style="width: 14%;">Amount</th>
        </tr>
      `
        : isIntraState
            ? `
        <tr>
          <th rowspan="2" style="width: 4%;">#</th>
          <th rowspan="2" class="text-left" style="width: 33%;">Item &amp; Description</th>
          <th rowspan="2" style="width: 9%;">HSN<br>/SAC</th>
          <th rowspan="2" style="width: 8%;">Qty</th>
          <th rowspan="2" class="text-right" style="width: 11%;">Rate</th>
          <th colspan="2" style="width: 13%;">CGST</th>
          <th colspan="2" style="width: 13%;">SGST</th>
          <th rowspan="2" class="text-right" style="width: 9%;">Amount</th>
        </tr>
        <tr>
          <th class="th-sub" style="width: 5%;">%</th>
          <th class="th-sub text-right" style="width: 8%;">Amt</th>
          <th class="th-sub" style="width: 5%;">%</th>
          <th class="th-sub text-right" style="width: 8%;">Amt</th>
        </tr>
      `
            : `
        <tr>
          <th rowspan="2" style="width: 5%;">#</th>
          <th rowspan="2" class="text-left" style="width: 40%;">Item &amp; Description</th>
          <th rowspan="2" style="width: 10%;">HSN/SAC</th>
          <th rowspan="2" style="width: 8%;">Qty</th>
          <th rowspan="2" class="text-right" style="width: 12%;">Rate</th>
          <th colspan="2" style="width: 15%;">IGST</th>
          <th rowspan="2" class="text-right" style="width: 10%;">Amount</th>
        </tr>
        <tr>
          <th class="th-sub" style="width: 6%;">%</th>
          <th class="th-sub text-right" style="width: 9%;">Amt</th>
        </tr>
      `}
    </thead>
    <tbody>
      ${items
        .map((it, idx) => `
        <tr>
          <td class="text-center">${idx + 1}</td>
          <td class="text-left">
            ${it.item_source === 'ADDITIONAL' ? '<span class="item-badge-add">ADDITIONAL ITEM</span><br>' : ''}
            <div class="item-title">${getInvoiceItemTitle(it)}</div>
            ${shouldShowInvoiceItemDescription(it) ? `<div class="item-description">${String(it.description).replace(/\n/g, '<br>')}</div>` : ''}
          </td>
          ${isGstInvoice ? `<td class="text-center">${it.hsn_sac || '-'}</td>` : ''}
          <td class="text-center">
            ${Number(it.quantity).toFixed(2)}<br>
            <span style="font-size: 7.5pt; color: #4b5563;">${it.unit || 'pcs'}</span>
          </td>
          <td class="text-right">${formatInr(it.unit_price)}</td>
          ${!isGstInvoice
        ? ''
        : isIntraState
            ? `
            <td class="text-center">${it.cgst_rate || 9}%</td>
            <td class="text-right">${formatInr(it.cgst_amount)}</td>
            <td class="text-center">${it.sgst_rate || 9}%</td>
            <td class="text-right">${formatInr(it.sgst_amount)}</td>
          `
            : `
            <td class="text-center">${it.igst_rate || 18}%</td>
            <td class="text-right">${formatInr(it.igst_amount)}</td>
          `}
          <td class="text-right">${formatInr(it.taxable_amount || (it.quantity * it.unit_price))}</td>
        </tr>
      `)
        .join('')}
    </tbody>
  </table>

  <!-- Bottom Split Section -->
  <table class="bottom-table">
    <tr>
      <td class="bottom-left-cell">
        <div class="words-block">
          <div class="section-title">Total In Words</div>
          <div class="words-val">Indian Rupee ${(invoice.grand_total_in_words || invoice.amount_in_words || '').replace(/Rupees\s*/i, '').replace(/\s*Only/i, '')} Only</div>
        </div>

        <div class="notes-block">
          <div class="section-title">Notes</div>
          <div>${invoice.notes || 'Thanks for your business.'}</div>
        </div>

        <div class="terms-block">
          <div class="section-title">Terms &amp; Conditions</div>
          <div class="bank-details-box">
            <div class="bank-title">Bank Details:</div>
            ${company.bank_name ? `<div>${company.bank_name}</div>` : ''}
            ${company.account_number ? `<div>A/c No: ${company.account_number}</div>` : ''}
            <div>A/c Name: ${company.account_holder || company.legal_name || 'Sedna Technologies'}</div>
            ${company.ifsc ? `<div>IFSC: ${company.ifsc}</div>` : ''}
            ${isGstInvoice && company.gstin ? `<div>GST IN No: ${company.gstin} State: ${company.state || 'Maharashtra'} Code: ${company.state_code || '27'}</div>` : ''}
          </div>
        </div>
      </td>

      <td class="bottom-right-cell">
        <table class="calc-table">
          <tr>
            <td class="calc-label">Sub Total</td>
            <td class="calc-val">${formatInr(invoice.subtotal)}</td>
          </tr>
          ${!isGstInvoice
        ? ''
        : isIntraState
            ? `
            <tr>
              <td class="calc-label">CGST9 (9%)</td>
              <td class="calc-val">${formatInr(invoice.cgst_amount)}</td>
            </tr>
            <tr>
              <td class="calc-label">SGST9 (9%)</td>
              <td class="calc-val">${formatInr(invoice.sgst_amount)}</td>
            </tr>
          `
            : `
            <tr>
              <td class="calc-label">IGST18 (18%)</td>
              <td class="calc-val">${formatInr(invoice.igst_amount)}</td>
            </tr>
          `}
          ${invoice.round_off && Number(invoice.round_off) !== 0
        ? `
            <tr>
              <td class="calc-label">Round Off</td>
              <td class="calc-val">${invoice.round_off > 0 ? '+' : ''}${formatInr(invoice.round_off)}</td>
            </tr>
          `
        : ''}
          <tr class="total-row">
            <td class="calc-label">Total</td>
            <td class="calc-val">&#8377;${formatInr(invoice.grand_total)}</td>
          </tr>
          <tr>
            <td class="calc-label">Payment Made</td>
            <td class="calc-val paid-val">(-) ${formatInr(paidAmount)}</td>
          </tr>
          <tr class="balance-due-row">
            <td class="calc-label">Balance Due</td>
            <td class="calc-val">&#8377;${formatInr(balanceDue)}</td>
          </tr>
        </table>

        <div class="signatory-wrap">
          <div class="sig-company">For ${company.legal_name || 'Sedna Technologies'}</div>
          <div class="sig-line-wrap">
            <div class="sig-line">Authorized Signature</div>
          </div>
        </div>
      </td>
    </tr>
  </table>

</body>
</html>`;
}
