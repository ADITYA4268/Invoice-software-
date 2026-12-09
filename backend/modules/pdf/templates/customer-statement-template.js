"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderCustomerStatementHtml = renderCustomerStatementHtml;
const quotation_template_1 = require("./quotation-template");
function escapeHtml(val) {
    if (val === null || val === undefined)
        return '';
    return String(val)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
function escapeMultiline(val) {
    return escapeHtml(val).replace(/\r?\n/g, '<br>');
}
function formatInr(num) {
    return ('₹' +
        Number(num || 0).toLocaleString('en-IN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        }));
}
function formatDateDdMmYyyy(val) {
    if (!val)
        return '-';
    if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val.trim())) {
        const [y, m, d] = val.trim().split('-');
        return `${d}/${m}/${y}`;
    }
    const d = new Date(val);
    if (isNaN(d.getTime()))
        return escapeHtml(String(val));
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
}
function renderCustomerStatementHtml(data) {
    const { customer, company, period, quotations, invoices, summary } = data;
    const logoDataUri = company?.logo_data_uri || (0, quotation_template_1.getBase64Logo)(company?.logo_path);
    const companyLegal = company?.legal_name || company?.company_name || 'Sedna Technologies';
    const companyAddressParts = [
        company?.address_line1,
        company?.address_line2,
        company?.area,
        [company?.city, company?.state, company?.pincode].filter(Boolean).join(', '),
        company?.country,
    ].filter((p) => Boolean(p && String(p).trim()));
    const companyPhones = [company?.phone1 || company?.phone, company?.phone2]
        .filter((p) => Boolean(p && String(p).trim()))
        .join(' / ');
    const customerName = customer?.name || 'Customer';
    const customerAddressParts = [
        customer?.billing_address,
        [customer?.city, customer?.state, customer?.pincode].filter(Boolean).join(', '),
        customer?.country && customer?.country !== 'India' ? customer?.country : '',
    ].filter((p) => Boolean(p && String(p).trim()));
    const generatedDate = formatDateDdMmYyyy(new Date());
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Customer Statement - ${escapeHtml(customerName)} (${escapeHtml(period.periodLabel)})</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm 13mm 15mm 13mm;
      @bottom-right {
        content: "Page " counter(page) " of " counter(pages);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
        font-size: 8pt;
        color: #64748b;
      }
      @bottom-left {
        content: "Sedna Technologies — Customer Statement";
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
        font-size: 8pt;
        color: #64748b;
      }
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 8.5pt;
      line-height: 1.4;
      color: #0f172a;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .brand-ribbon {
      height: 5px;
      background: linear-gradient(90deg, #0d2238 0%, #0d2238 72%, #d97706 72%, #d97706 100%);
      border-radius: 2px;
      margin-bottom: 12px;
    }

    .header-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 12px;
      border-bottom: 1.5px solid #cbd5e1;
    }

    .header-table td {
      vertical-align: top;
      padding-bottom: 10px;
    }

    .company-cell {
      width: 60%;
    }

    .company-wrap {
      display: flex;
      align-items: flex-start;
      gap: 12px;
    }

    .doc-logo {
      max-width: 120px;
      max-height: 48px;
      object-fit: contain;
      flex-shrink: 0;
    }

    .company-name {
      font-size: 13pt;
      font-weight: 800;
      color: #0d2238;
      margin-bottom: 2px;
    }

    .company-meta {
      font-size: 7.8pt;
      color: #334155;
      line-height: 1.35;
    }

    .company-gstin {
      font-size: 7.8pt;
      font-weight: 700;
      color: #0d2238;
      margin-top: 2px;
    }

    .title-cell {
      width: 40%;
      text-align: right;
    }

    .doc-heading {
      font-size: 17pt;
      font-weight: 800;
      color: #0d2238;
      letter-spacing: 0.4px;
      text-transform: uppercase;
      line-height: 1.15;
      margin-bottom: 6px;
    }

    .period-pill {
      display: inline-block;
      background: #fef3c7;
      color: #92400e;
      border: 1px solid #f59e0b;
      font-size: 8pt;
      font-weight: 700;
      padding: 3px 9px;
      border-radius: 4px;
      margin-bottom: 4px;
    }

    .gen-date {
      font-size: 7.5pt;
      color: #475569;
    }

    /* Info + Summary Cards */
    .meta-grid {
      width: 100%;
      border-collapse: separate;
      border-spacing: 10px 0;
      margin: 0 -10px 12px -10px;
      width: calc(100% + 20px);
    }

    .meta-card {
      width: 50%;
      vertical-align: top;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      overflow: hidden;
    }

    .card-hdr {
      background: #0d2238;
      color: #ffffff;
      font-size: 7.8pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      padding: 5px 10px;
      border-bottom: 2px solid #d97706;
    }

    .card-body {
      padding: 8px 10px;
      font-size: 8.2pt;
      line-height: 1.4;
      color: #1e293b;
    }

    .cust-name {
      font-size: 9.8pt;
      font-weight: 700;
      color: #0d2238;
      margin-bottom: 2px;
    }

    .cust-code {
      font-size: 7.8pt;
      color: #475569;
      font-weight: 600;
      margin-bottom: 3px;
    }

    .summary-pair {
      width: 100%;
      border-collapse: collapse;
    }

    .summary-pair td {
      padding: 2.5px 0;
      font-size: 8.2pt;
    }

    .sum-label {
      color: #475569;
      font-weight: 600;
    }

    .sum-val {
      text-align: right;
      font-weight: 700;
      color: #0d2238;
      font-family: 'Consolas', 'Courier New', monospace;
    }

    .sum-divider td {
      border-top: 1px dashed #cbd5e1;
      padding-top: 5px;
      margin-top: 3px;
    }

    .acct-note {
      margin-top: 6px;
      font-size: 7.2pt;
      color: #64748b;
      font-style: italic;
    }

    /* Sections & Tables */
    .section-hdr {
      font-size: 9.5pt;
      font-weight: 800;
      color: #0d2238;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      border-left: 3.5px solid #d97706;
      padding-left: 8px;
      margin: 12px 0 6px 0;
      page-break-after: avoid;
    }

    .doc-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 12px;
      border: 1px solid #cbd5e1;
      font-size: 7.9pt;
    }

    .doc-table thead {
      display: table-header-group;
    }

    .doc-table th {
      background: #0d2238;
      color: #ffffff;
      font-weight: 700;
      text-align: left;
      padding: 6px 6px;
      font-size: 7.4pt;
      text-transform: uppercase;
      letter-spacing: 0.3px;
      border: 1px solid #1e3a5f;
      white-space: nowrap;
    }

    .doc-table td {
      padding: 5.5px 6px;
      border: 1px solid #e2e8f0;
      vertical-align: top;
      color: #1e293b;
      word-break: break-word;
    }

    .doc-table tbody tr:nth-child(even) td {
      background: #f8fafc;
    }

    .doc-table tbody tr {
      page-break-inside: avoid;
      break-inside: avoid;
    }

    .doc-table tfoot td {
      background: #f1f5f9;
      font-weight: 800;
      color: #0d2238;
      border-top: 1.5px solid #94a3b8;
      padding: 6px;
      font-size: 8.1pt;
    }

    .text-right {
      text-align: right !important;
      white-space: nowrap;
    }

    .text-center {
      text-align: center !important;
      white-space: nowrap;
    }

    .mono {
      font-family: 'Consolas', 'Courier New', monospace;
      font-weight: 700;
      color: #0d2238;
      white-space: nowrap;
    }

    .status-chip {
      display: inline-block;
      padding: 1.5px 6px;
      border-radius: 3px;
      font-size: 7pt;
      font-weight: 700;
      text-transform: uppercase;
      background: #e2e8f0;
      color: #334155;
      white-space: nowrap;
    }

    .status-paid, .status-accepted, .status-converted {
      background: #dcfce7;
      color: #166534;
    }

    .status-partially_paid, .status-sent {
      background: #fef3c7;
      color: #92400e;
    }

    .status-unpaid, .status-overdue, .status-cancelled, .status-rejected {
      background: #fee2e2;
      color: #991b1b;
    }

    .empty-section {
      border: 1px dashed #cbd5e1;
      border-radius: 5px;
      padding: 10px 12px;
      text-align: center;
      font-size: 8pt;
      color: #64748b;
      background: #f8fafc;
      margin-bottom: 12px;
    }
  </style>
</head>
<body>
  <div class="brand-ribbon"></div>

  <!-- Company Header -->
  <table class="header-table">
    <tr>
      <td class="company-cell">
        <div class="company-wrap">
          ${logoDataUri ? `<img src="${logoDataUri}" alt="${escapeHtml(companyLegal)}" class="doc-logo" />` : ''}
          <div>
            <div class="company-name">${escapeHtml(companyLegal)}</div>
            <div class="company-meta">
              ${companyAddressParts.map((line) => escapeHtml(line)).join('<br>')}
              ${companyPhones ? `<br>Phone: ${escapeHtml(companyPhones)}` : ''}
              ${company?.email ? `<br>Email: ${escapeHtml(company.email)}` : ''}
              ${company?.website ? ` | Web: ${escapeHtml(company.website)}` : ''}
            </div>
            ${company?.gstin ? `<div class="company-gstin">GSTIN: ${escapeHtml(company.gstin)}</div>` : ''}
          </div>
        </div>
      </td>
      <td class="title-cell">
        <div class="doc-heading">CUSTOMER STATEMENT</div>
        <div class="period-pill">Period: ${escapeHtml(period.periodLabel)}</div>
        <div class="gen-date">Generated on: ${escapeHtml(generatedDate)}</div>
      </td>
    </tr>
  </table>

  <!-- Customer Info & Statement Summary -->
  <table class="meta-grid">
    <tr>
      <td class="meta-card">
        <div class="card-hdr">Customer Particulars</div>
        <div class="card-body">
          <div class="cust-name">${escapeHtml(customerName)}</div>
          ${customer?.customer_code ? `<div class="cust-code">Customer Code: ${escapeHtml(customer.customer_code)}</div>` : ''}
          ${customer?.contact_person ? `<div>Attn: ${escapeHtml(customer.contact_person)}</div>` : ''}
          ${customerAddressParts.length > 0
        ? `<div>${customerAddressParts.map((part) => escapeMultiline(part)).join('<br>')}</div>`
        : ''}
          ${customer?.phone ? `<div>Phone: ${escapeHtml(customer.phone)}</div>` : ''}
          ${customer?.email ? `<div>Email: ${escapeHtml(customer.email)}</div>` : ''}
          ${customer?.gstin ? `<div><strong>GSTIN: ${escapeHtml(customer.gstin)}</strong></div>` : ''}
        </div>
      </td>
      <td class="meta-card">
        <div class="card-hdr">Statement Summary</div>
        <div class="card-body">
          <table class="summary-pair">
            <tr>
              <td class="sum-label">Reporting Period</td>
              <td class="sum-val">${escapeHtml(period.periodLabel)}</td>
            </tr>
            <tr>
              <td class="sum-label">Total Quotations</td>
              <td class="sum-val">${summary.totalQuotations}</td>
            </tr>
            <tr>
              <td class="sum-label">Total Quotation Amount</td>
              <td class="sum-val">${formatInr(summary.totalQuotationAmount)}</td>
            </tr>
            <tr class="sum-divider">
              <td class="sum-label">Total Invoices</td>
              <td class="sum-val">${summary.totalInvoices}</td>
            </tr>
            <tr>
              <td class="sum-label">Total Invoice Amount</td>
              <td class="sum-val">${formatInr(summary.totalInvoiceAmount)}</td>
            </tr>
          </table>
          <div class="acct-note">
            Note: Quotation totals and invoice totals are reported separately; quotations do not represent billed obligations.
          </div>
        </div>
      </td>
    </tr>
  </table>

  <!-- Section A: Quotations -->
  <div class="section-hdr">Section A — Quotations (${summary.totalQuotations})</div>
  ${quotations.length === 0
        ? `<div class="empty-section">No quotation records found for this customer in the selected reporting period.</div>`
        : `
    <table class="doc-table">
      <thead>
        <tr>
          <th style="width: 4%;">#</th>
          <th style="width: 15%;">Quotation No</th>
          <th style="width: 10%;">Date</th>
          <th style="width: 28%;">Title / Reference</th>
          <th class="text-right" style="width: 11%;">Amount</th>
          <th class="text-right" style="width: 10%;">Tax</th>
          <th class="text-right" style="width: 12%;">Total</th>
          <th class="text-center" style="width: 10%;">Status</th>
        </tr>
      </thead>
      <tbody>
        ${quotations
            .map((q, idx) => `
          <tr>
            <td class="text-center">${idx + 1}</td>
            <td class="mono">${escapeHtml(q.quotation_number)}</td>
            <td>${escapeHtml(formatDateDdMmYyyy(q.document_date))}</td>
            <td>
              <strong>${escapeHtml(q.quotation_title || '-')}</strong>
              ${q.subject && q.subject !== q.quotation_title ? `<br><span style="color:#475569;font-size:7.4pt;">${escapeHtml(q.subject)}</span>` : ''}
            </td>
            <td class="text-right mono">${formatInr(q.subtotal)}</td>
            <td class="text-right mono">${formatInr(q.tax_amount)}</td>
            <td class="text-right mono">${formatInr(q.grand_total)}</td>
            <td class="text-center"><span class="status-chip status-${escapeHtml(String(q.status || '').toLowerCase())}">${escapeHtml(q.status)}</span></td>
          </tr>
        `)
            .join('')}
      </tbody>
      <tfoot>
        <tr>
          <td colspan="4" class="text-right">Quotations Total (${summary.totalQuotations})</td>
          <td class="text-right mono">${formatInr(summary.totalQuotationSubtotal)}</td>
          <td class="text-right mono">${formatInr(summary.totalQuotationTax)}</td>
          <td class="text-right mono">${formatInr(summary.totalQuotationAmount)}</td>
          <td></td>
        </tr>
      </tfoot>
    </table>
  `}

  <!-- Section B: Invoices -->
  <div class="section-hdr">Section B — Invoices (${summary.totalInvoices})</div>
  ${invoices.length === 0
        ? `<div class="empty-section">No invoice records found for this customer in the selected reporting period.</div>`
        : `
    <table class="doc-table">
      <thead>
        <tr>
          <th style="width: 4%;">#</th>
          <th style="width: 15%;">Invoice No</th>
          <th style="width: 10%;">Date</th>
          <th style="width: 24%;">Reference / PO</th>
          <th class="text-right" style="width: 12%;">Taxable Amt</th>
          <th class="text-right" style="width: 11%;">Tax (GST)</th>
          <th class="text-right" style="width: 13%;">Total</th>
          <th class="text-center" style="width: 11%;">Status</th>
        </tr>
      </thead>
      <tbody>
        ${invoices
            .map((inv, idx) => `
          <tr>
            <td class="text-center">${idx + 1}</td>
            <td class="mono">${escapeHtml(inv.invoice_number)}</td>
            <td>${escapeHtml(formatDateDdMmYyyy(inv.issue_date))}</td>
            <td>
              ${inv.source_quotation_number
            ? `Quote: ${escapeHtml(inv.source_quotation_number)}`
            : inv.po_number
                ? `PO: ${escapeHtml(inv.po_number)}`
                : escapeHtml(inv.invoice_type || 'Tax Invoice')}
            </td>
            <td class="text-right mono">${formatInr(inv.taxable_amount)}</td>
            <td class="text-right mono">${formatInr(inv.total_tax_amount)}</td>
            <td class="text-right mono">${formatInr(inv.grand_total)}</td>
            <td class="text-center"><span class="status-chip status-${escapeHtml(String(inv.payment_status || inv.status || '').toLowerCase())}">${escapeHtml(inv.payment_status || inv.status)}</span></td>
          </tr>
        `)
            .join('')}
      </tbody>
      <tfoot>
        <tr>
          <td colspan="4" class="text-right">Invoices Total (${summary.totalInvoices})</td>
          <td class="text-right mono">${formatInr(summary.totalInvoiceTaxable)}</td>
          <td class="text-right mono">${formatInr(summary.totalInvoiceTax)}</td>
          <td class="text-right mono">${formatInr(summary.totalInvoiceAmount)}</td>
          <td></td>
        </tr>
      </tfoot>
    </table>
  `}
</body>
</html>`;
}
