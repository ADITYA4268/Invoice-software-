"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderPaymentReceiptHtml = renderPaymentReceiptHtml;
const quotation_template_1 = require("./quotation-template");
const number_to_words_1 = require("../../../utils/number-to-words");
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
function formatDateDdMmYyyy(dStr) {
    if (!dStr)
        return '';
    const d = new Date(dStr);
    if (isNaN(d.getTime()))
        return escapeHtml(String(dStr));
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
}
function formatDateTime(dStr) {
    if (!dStr)
        return '';
    const d = new Date(dStr);
    if (isNaN(d.getTime()))
        return '';
    return d.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
    });
}
function formatPaymentMethod(method) {
    if (!method)
        return 'Bank Transfer';
    const map = {
        BANK_TRANSFER: 'Bank Transfer (NEFT / RTGS / IMPS)',
        UPI: 'UPI',
        CASH: 'Cash',
        CHEQUE: 'Cheque',
        CARD: 'Card',
        OTHER: 'Other',
    };
    return map[method.toUpperCase()] || escapeHtml(method.replace(/_/g, ' '));
}
function renderPaymentReceiptHtml(data) {
    const { payment, invoice, customer, company } = data;
    const logoDataUri = company?.logo_data_uri || (0, quotation_template_1.getBase64Logo)(company?.logo_path);
    const isReversed = String(payment.status || '').toUpperCase() === 'REVERSED';
    const hasSnapshots = payment.invoice_total_snapshot !== null &&
        payment.invoice_total_snapshot !== undefined &&
        payment.balance_after_snapshot !== null &&
        payment.balance_after_snapshot !== undefined;
    let badgeLabel = 'PAYMENT RECORDED';
    let statusDescription = 'Recorded Payment';
    let badgeClass = 'badge-partial';
    if (isReversed) {
        badgeLabel = 'REVERSED / VOID';
        statusDescription = 'REVERSED / VOID';
        badgeClass = 'badge-void';
    }
    else if (hasSnapshots) {
        const balanceAfter = Number(payment.balance_after_snapshot);
        const paidBefore = Number(payment.paid_before_snapshot || 0);
        if (balanceAfter <= 0) {
            if (paidBefore > 0) {
                badgeLabel = 'FULL AND FINAL PAYMENT RECEIVED';
                statusDescription = 'Full & Final Settlement (PAID)';
            }
            else {
                badgeLabel = 'FULL PAYMENT RECEIVED';
                statusDescription = 'Full Payment Received (PAID)';
            }
            badgeClass = 'badge-full';
        }
        else {
            badgeLabel = 'PARTIAL PAYMENT RECEIVED';
            statusDescription = 'Partial Payment (PARTIALLY PAID)';
            badgeClass = 'badge-partial';
        }
    }
    const companyLegal = company?.legal_name || company?.company_name || 'Sedna Technologies';
    const companyDisplay = company?.display_name || companyLegal;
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
    const customerName = customer?.name || customer?.customer_name || 'Valued Customer';
    const customerAddressParts = [
        customer?.billing_address,
        [customer?.city, customer?.state, customer?.pincode].filter(Boolean).join(', '),
        customer?.country && customer?.country !== 'India' ? customer?.country : '',
    ].filter((p) => Boolean(p && String(p).trim()));
    const txRef = payment.transaction_reference || payment.reference_number || '';
    const paymentAmount = Number(payment.amount || 0);
    const amountWords = `Indian ${(0, number_to_words_1.numberToIndianWords)(paymentAmount)}`;
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Payment Receipt - ${escapeHtml(payment.payment_number)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 11mm 14mm 11mm 14mm;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 9pt;
      line-height: 1.42;
      color: #0f172a;
      background: #ffffff;
      position: relative;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .receipt-sheet {
      position: relative;
      width: 100%;
    }

    /* Top Accent Ribbon */
    .brand-ribbon {
      height: 5px;
      background: linear-gradient(90deg, #0d2238 0%, #0d2238 72%, #d97706 72%, #d97706 100%);
      border-radius: 2px;
      margin-bottom: 14px;
    }

    /* Diagonal Watermark for Reversed / Void Receipts */
    .void-watermark {
      position: fixed;
      top: 44%;
      left: 50%;
      transform: translate(-50%, -50%) rotate(-32deg);
      font-size: 56pt;
      font-weight: 900;
      letter-spacing: 6px;
      color: rgba(220, 38, 38, 0.14);
      border: 6px solid rgba(220, 38, 38, 0.18);
      padding: 12px 34px;
      border-radius: 12px;
      text-transform: uppercase;
      white-space: nowrap;
      pointer-events: none;
      z-index: 50;
    }

    .void-banner {
      background: #fef2f2;
      border: 1.5px solid #dc2626;
      border-left: 5px solid #dc2626;
      border-radius: 6px;
      padding: 9px 12px;
      margin-bottom: 12px;
      color: #991b1b;
      font-size: 8.5pt;
    }

    .void-banner strong {
      color: #7f1d1d;
      display: block;
      font-size: 9.5pt;
      margin-bottom: 2px;
    }

    /* Header Section */
    .header-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 14px;
      padding-bottom: 12px;
      border-bottom: 1.5px solid #e2e8f0;
    }

    .header-table td {
      vertical-align: top;
      padding-bottom: 12px;
    }

    .company-cell {
      width: 58%;
    }

    .company-brand-wrap {
      display: flex;
      align-items: flex-start;
      gap: 14px;
    }

    .doc-logo {
      max-width: 128px;
      max-height: 54px;
      object-fit: contain;
      flex-shrink: 0;
    }

    .company-name {
      font-size: 13.5pt;
      font-weight: 800;
      color: #0d2238;
      margin-bottom: 2px;
      letter-spacing: -0.2px;
    }

    .company-meta {
      font-size: 8pt;
      color: #334155;
      line-height: 1.38;
    }

    .company-gstin {
      margin-top: 3px;
      font-weight: 700;
      color: #0d2238;
      font-size: 8pt;
    }

    .title-cell {
      width: 42%;
      text-align: right;
    }

    .doc-heading {
      font-size: 19pt;
      font-weight: 800;
      color: #0d2238;
      letter-spacing: 0.6px;
      text-transform: uppercase;
      line-height: 1.1;
      margin-bottom: 6px;
    }

    .receipt-num-tag {
      display: inline-block;
      font-family: 'Consolas', 'Courier New', monospace;
      font-size: 10pt;
      font-weight: 700;
      color: #0d2238;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      padding: 3px 10px;
      border-radius: 5px;
      margin-bottom: 7px;
    }

    .status-badge {
      display: inline-block;
      font-size: 7.5pt;
      font-weight: 800;
      letter-spacing: 0.45px;
      padding: 4px 10px;
      border-radius: 4px;
      text-transform: uppercase;
    }

    .badge-partial {
      background: #fef3c7;
      color: #92400e;
      border: 1px solid #f59e0b;
    }

    .badge-full {
      background: #dcfce7;
      color: #166534;
      border: 1px solid #22c55e;
    }

    .badge-void {
      background: #fee2e2;
      color: #991b1b;
      border: 1px solid #ef4444;
    }

    /* Two-column Identification + Customer Box */
    .info-grid {
      width: 100%;
      border-collapse: separate;
      border-spacing: 12px 0;
      margin: 0 -12px 13px -12px;
      width: calc(100% + 24px);
    }

    .info-card {
      width: 50%;
      vertical-align: top;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      overflow: hidden;
      background: #ffffff;
    }

    .card-header {
      background: #0d2238;
      color: #ffffff;
      font-size: 8pt;
      font-weight: 700;
      letter-spacing: 0.6px;
      text-transform: uppercase;
      padding: 6px 10px;
      border-bottom: 2px solid #d97706;
    }

    .card-body {
      padding: 9px 11px;
      font-size: 8.5pt;
      color: #1e293b;
      line-height: 1.42;
    }

    .customer-name {
      font-size: 10pt;
      font-weight: 700;
      color: #0d2238;
      margin-bottom: 3px;
    }

    .id-table {
      width: 100%;
      border-collapse: collapse;
    }

    .id-table td {
      padding: 2.5px 0;
      font-size: 8.5pt;
      vertical-align: top;
    }

    .id-label {
      width: 44%;
      color: #475569;
      font-weight: 600;
    }

    .id-val {
      width: 56%;
      color: #0f172a;
      font-weight: 700;
      text-align: right;
    }

    /* Section Headings */
    .section-title {
      font-size: 8.5pt;
      font-weight: 800;
      color: #0d2238;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      border-left: 3.5px solid #d97706;
      padding-left: 8px;
      margin-bottom: 7px;
    }

    /* Payment Details Table */
    .details-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 13px;
      border: 1px solid #cbd5e1;
      font-size: 8.5pt;
    }

    .details-table th {
      background: #f8fafc;
      color: #0d2238;
      font-weight: 700;
      text-align: left;
      padding: 6px 10px;
      border-bottom: 1.5px solid #cbd5e1;
      font-size: 8pt;
      text-transform: uppercase;
      letter-spacing: 0.35px;
    }

    .details-table td {
      padding: 6.5px 10px;
      border-bottom: 1px solid #e2e8f0;
      color: #1e293b;
    }

    .details-table tr:last-child td {
      border-bottom: none;
    }

    .particular-col {
      width: 38%;
      font-weight: 600;
      color: #334155;
    }

    .value-col {
      width: 62%;
      font-weight: 600;
      color: #0f172a;
    }

    .highlight-amt {
      font-size: 10.5pt;
      font-weight: 800;
      color: #0d2238;
    }

    .strikethrough {
      text-decoration: line-through;
      color: #991b1b;
    }

    /* Financial Summary Section */
    .summary-layout {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 12px;
    }

    .summary-layout td {
      vertical-align: top;
    }

    .words-cell {
      width: 46%;
      padding-right: 14px;
    }

    .amount-callout {
      background: #0d2238;
      color: #ffffff;
      border-radius: 6px;
      padding: 11px 14px;
      margin-bottom: 10px;
      border-bottom: 3px solid #d97706;
    }

    .amount-callout.is-void {
      background: #7f1d1d;
      border-bottom-color: #ef4444;
    }

    .callout-label {
      font-size: 7.5pt;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: #cbd5e1;
      font-weight: 600;
      margin-bottom: 3px;
    }

    .callout-value {
      font-size: 16pt;
      font-weight: 800;
      color: #ffffff;
      letter-spacing: -0.2px;
    }

    .words-box {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 8px 10px;
    }

    .words-label {
      font-size: 7.5pt;
      font-weight: 700;
      text-transform: uppercase;
      color: #475569;
      margin-bottom: 3px;
    }

    .words-text {
      font-size: 8.5pt;
      font-weight: 700;
      color: #0d2238;
      line-height: 1.35;
    }

    .ledger-summary-cell {
      width: 54%;
    }

    .summary-table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #cbd5e1;
      font-size: 8.5pt;
    }

    .summary-table th {
      background: #f8fafc;
      color: #0d2238;
      text-align: left;
      padding: 6px 10px;
      border-bottom: 1.5px solid #cbd5e1;
      font-size: 8pt;
      text-transform: uppercase;
    }

    .summary-table td {
      padding: 6px 10px;
      border-bottom: 1px solid #e2e8f0;
    }

    .summary-table td.amt-cell {
      text-align: right;
      font-weight: 700;
      font-family: 'Consolas', 'Courier New', monospace;
      font-size: 9pt;
      white-space: nowrap;
    }

    .summary-current-row td {
      background: #fffbeb;
      font-weight: 800;
      color: #0d2238;
      border-top: 1px solid #fcd34d;
      border-bottom: 1px solid #fcd34d;
    }

    .summary-balance-row td {
      background: #f1f5f9;
      font-weight: 800;
      color: #0d2238;
      border-top: 1.5px solid #94a3b8;
      font-size: 9pt;
    }

    .legacy-note {
      padding: 7px 10px;
      font-size: 7.8pt;
      color: #475569;
      background: #f8fafc;
      font-style: italic;
    }

    /* Notes & Acknowledgement */
    .notes-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 5px;
      padding: 7px 10px;
      margin-bottom: 11px;
      font-size: 8.2pt;
      color: #334155;
    }

    .ack-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 8px;
      padding-top: 10px;
      border-top: 1px solid #cbd5e1;
      page-break-inside: avoid;
    }

    .ack-table td {
      vertical-align: bottom;
      padding-top: 10px;
    }

    .ack-left {
      width: 60%;
      padding-right: 16px;
      font-size: 8.2pt;
      color: #334155;
      line-height: 1.45;
    }

    .ack-statement {
      font-weight: 600;
      color: #0d2238;
      margin-bottom: 5px;
    }

    .recorded-meta {
      font-size: 7.8pt;
      color: #475569;
    }

    .sig-right {
      width: 40%;
      text-align: right;
    }

    .sig-company {
      font-size: 8.5pt;
      font-weight: 700;
      color: #0d2238;
      margin-bottom: 26px;
    }

    .sig-line {
      display: inline-block;
      border-top: 1px solid #64748b;
      padding-top: 4px;
      min-width: 175px;
      text-align: center;
      font-size: 8pt;
      font-weight: 600;
      color: #334155;
    }

    .sig-sub {
      font-size: 7.3pt;
      color: #64748b;
      margin-top: 2px;
    }

    .doc-footer {
      margin-top: 14px;
      padding-top: 8px;
      border-top: 1px solid #cbd5e1;
      text-align: center;
      font-size: 7.5pt;
      color: #64748b;
      line-height: 1.4;
      page-break-inside: avoid;
    }

    .doc-footer strong {
      color: #0d2238;
    }
  </style>
</head>
<body>
  <div class="receipt-sheet">
    ${isReversed ? '<div class="void-watermark">REVERSED / VOID</div>' : ''}

    <div class="brand-ribbon"></div>

    <!-- Header -->
    <table class="header-table">
      <tr>
        <td class="company-cell">
          <div class="company-brand-wrap">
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
          <div class="doc-heading">PAYMENT RECEIPT</div>
          <div class="receipt-num-tag">${escapeHtml(payment.payment_number)}</div><br>
          <span class="status-badge ${badgeClass}">${escapeHtml(badgeLabel)}</span>
        </td>
      </tr>
    </table>

    ${isReversed
        ? `
      <div class="void-banner">
        <strong>VOID TRANSACTION NOTICE — THIS PAYMENT HAS BEEN REVERSED</strong>
        This transaction (${escapeHtml(payment.payment_number)}) was reversed${payment.reversed_at ? ` on ${escapeHtml(formatDateTime(payment.reversed_at))}` : ''}${payment.reversal_reason ? ` &bull; Reason: ${escapeHtml(payment.reversal_reason)}` : ''}.
        This document is retained for audit reference only and does not constitute valid proof of an active payment.
      </div>
    `
        : ''}

    <!-- Received From & Receipt Identification -->
    <table class="info-grid">
      <tr>
        <td class="info-card">
          <div class="card-header">Received From</div>
          <div class="card-body">
            <div class="customer-name">${escapeHtml(customerName)}</div>
            ${customer?.contact_person ? `<div>Attn: ${escapeHtml(customer.contact_person)}</div>` : ''}
            ${customerAddressParts.length > 0
        ? `<div>${customerAddressParts.map((part) => escapeMultiline(part)).join('<br>')}</div>`
        : ''}
            ${customer?.phone ? `<div>Phone: ${escapeHtml(customer.phone)}</div>` : ''}
            ${customer?.email ? `<div>Email: ${escapeHtml(customer.email)}</div>` : ''}
            ${customer?.gstin ? `<div><strong>GSTIN: ${escapeHtml(customer.gstin)}</strong></div>` : ''}
          </div>
        </td>
        <td class="info-card">
          <div class="card-header">Receipt Identification</div>
          <div class="card-body">
            <table class="id-table">
              <tr>
                <td class="id-label">Receipt Number</td>
                <td class="id-val">${escapeHtml(payment.payment_number)}</td>
              </tr>
              <tr>
                <td class="id-label">Receipt Date</td>
                <td class="id-val">${escapeHtml(formatDateDdMmYyyy(payment.payment_date))}</td>
              </tr>
              <tr>
                <td class="id-label">Invoice Number</td>
                <td class="id-val">${escapeHtml(invoice.invoice_number)}</td>
              </tr>
              <tr>
                <td class="id-label">Invoice Date</td>
                <td class="id-val">${escapeHtml(formatDateDdMmYyyy(invoice.issue_date))}</td>
              </tr>
              <tr>
                <td class="id-label">Payment Status</td>
                <td class="id-val">${escapeHtml(statusDescription)}</td>
              </tr>
            </table>
          </div>
        </td>
      </tr>
    </table>

    <!-- Payment Details Table -->
    <div class="section-title">Payment Details</div>
    <table class="details-table">
      <thead>
        <tr>
          <th>Particular</th>
          <th>Details</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="particular-col">Payment Amount</td>
          <td class="value-col highlight-amt ${isReversed ? 'strikethrough' : ''}">
            ${formatInr(paymentAmount)}
          </td>
        </tr>
        <tr>
          <td class="particular-col">Payment Date</td>
          <td class="value-col">${escapeHtml(formatDateDdMmYyyy(payment.payment_date))}</td>
        </tr>
        <tr>
          <td class="particular-col">Payment Method</td>
          <td class="value-col">${formatPaymentMethod(payment.payment_method)}</td>
        </tr>
        ${txRef
        ? `
          <tr>
            <td class="particular-col">Transaction Reference</td>
            <td class="value-col">${escapeHtml(txRef)}</td>
          </tr>
        `
        : ''}
        <tr>
          <td class="particular-col">Invoice Reference</td>
          <td class="value-col">${escapeHtml(invoice.invoice_number)}</td>
        </tr>
        <tr>
          <td class="particular-col">Payment Receipt Number</td>
          <td class="value-col">${escapeHtml(payment.payment_number)}</td>
        </tr>
      </tbody>
    </table>

    <!-- Amount Summary & Words -->
    <div class="section-title">Amount Summary</div>
    <table class="summary-layout">
      <tr>
        <td class="words-cell">
          <div class="amount-callout ${isReversed ? 'is-void' : ''}">
            <div class="callout-label">${isReversed ? 'Voided Transaction Amount' : 'Current Payment Received'}</div>
            <div class="callout-value ${isReversed ? 'strikethrough' : ''}">${formatInr(paymentAmount)}</div>
          </div>
          <div class="words-box">
            <div class="words-label">Amount in Words</div>
            <div class="words-text">${escapeHtml(amountWords)}</div>
          </div>
        </td>
        <td class="ledger-summary-cell">
          <table class="summary-table">
            <thead>
              <tr>
                <th>Invoice Payment Breakdown</th>
                <th style="text-align: right;">Amount (${escapeHtml(invoice.currency || 'INR')})</th>
              </tr>
            </thead>
            <tbody>
              ${hasSnapshots
        ? `
                <tr>
                  <td>Previous Amount Paid</td>
                  <td class="amt-cell">${formatInr(payment.paid_before_snapshot)}</td>
                </tr>
                <tr class="summary-current-row">
                  <td>Current Payment Received</td>
                  <td class="amt-cell ${isReversed ? 'strikethrough' : ''}">${formatInr(paymentAmount)}</td>
                </tr>
                <tr>
                  <td>Total Amount Paid After This Transaction</td>
                  <td class="amt-cell">${formatInr(payment.paid_after_snapshot)}</td>
                </tr>
                <tr class="summary-balance-row">
                  <td>Remaining Outstanding Balance</td>
                  <td class="amt-cell">${formatInr(payment.balance_after_snapshot)}</td>
                </tr>
              `
        : `
                <tr class="summary-current-row">
                  <td>Current Payment Received</td>
                  <td class="amt-cell ${isReversed ? 'strikethrough' : ''}">${formatInr(paymentAmount)}</td>
                </tr>
                <tr>
                  <td colspan="2" class="legacy-note">
                    Historical cumulative paid and remaining balance snapshot was not captured for this earlier record.
                  </td>
                </tr>
              `}
            </tbody>
          </table>
        </td>
      </tr>
    </table>

    ${payment.notes
        ? `
      <div class="notes-box">
        <strong>Payment Notes / Remarks:</strong> ${escapeMultiline(payment.notes)}
      </div>
    `
        : ''}

    <!-- Acknowledgement & Signatory -->
    <table class="ack-table">
      <tr>
        <td class="ack-left">
          <div class="ack-statement">
            ${isReversed
        ? 'Notice: This receipt corresponds to a reversed payment transaction and is marked VOID.'
        : 'Received with thanks. This receipt acknowledges the payment received against the invoice mentioned above.'}
          </div>
          <div class="recorded-meta">
            ${payment.recorded_by_name ? `Recorded By: <strong>${escapeHtml(payment.recorded_by_name)}</strong>` : ''}
            ${payment.created_at ? ` &bull; Recorded On: ${escapeHtml(formatDateTime(payment.created_at))}` : ''}
            <br>This is a computer-generated payment receipt.
          </div>
        </td>
        <td class="sig-right">
          <div class="sig-company">For ${escapeHtml(companyDisplay)}</div>
          <div class="sig-line">
            ${escapeHtml(company?.signatory_name || 'Authorized Signatory')}
            <div class="sig-sub">${escapeHtml(company?.signatory_designation || 'Authorized Representative')}</div>
          </div>
        </td>
      </tr>
    </table>

    <!-- Footer -->
    <div class="doc-footer">
      <strong>${escapeHtml(companyLegal)}</strong>
      ${company?.city ? ` &bull; ${escapeHtml(company.city)}${company?.state ? `, ${escapeHtml(company.state)}` : ''}` : ''}
      ${companyPhones ? ` &bull; Tel: ${escapeHtml(companyPhones)}` : ''}
      ${company?.email ? ` &bull; ${escapeHtml(company.email)}` : ''}
      ${company?.website ? ` &bull; ${escapeHtml(company.website)}` : ''}
    </div>
  </div>
</body>
</html>`;
}
