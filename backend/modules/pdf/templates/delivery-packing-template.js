"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderDeliveryOrPackingHtml = renderDeliveryOrPackingHtml;
const quotation_template_1 = require("./quotation-template");
function escapeHtml(val) {
    return String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}
function formatDate(dStr) {
    if (!dStr)
        return '';
    const d = new Date(dStr);
    if (Number.isNaN(d.getTime()))
        return String(dStr);
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}
function renderDeliveryOrPackingHtml(data) {
    const { kind, invoice, company, customer } = data;
    const title = kind === 'DELIVERY_NOTE' ? 'DELIVERY NOTE' : 'PACKING SLIP';
    const logoDataUri = company.logo_data_uri || (0, quotation_template_1.getBase64Logo)(company.logo_path);
    const items = invoice.items || [];
    const totalQty = items.reduce((s, it) => s + Number(it.quantity || 0), 0);
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${title} - ${escapeHtml(invoice.invoice_number)}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm 16mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 9.5pt; color: #111827; line-height: 1.4; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px; }
    .comp-wrap { display: flex; gap: 12px; align-items: flex-start; }
    .logo { max-height: 54px; max-width: 110px; object-fit: contain; }
    .comp-name { font-size: 13pt; font-weight: 700; color: #0f172a; }
    .comp-addr { font-size: 8.5pt; color: #4b5563; }
    .doc-title { font-size: 18pt; font-weight: 800; color: #0f172a; letter-spacing: 0.04em; text-align: right; }
    .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px; }
    .box { border: 1px solid #cbd5e1; border-radius: 4px; padding: 10px 12px; }
    .box-title { font-size: 8pt; font-weight: 700; text-transform: uppercase; color: #64748b; margin-bottom: 4px; }
    .meta-row { display: flex; justify-content: space-between; font-size: 9pt; margin-bottom: 2px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 8px; font-size: 9pt; }
    th { background: #f8fafc; font-weight: 700; text-align: left; }
    .text-center { text-align: center; }
    .text-right { text-align: right; }
    .footer-sign { display: flex; justify-content: space-between; margin-top: 36px; padding-top: 12px; }
    .sig-box { width: 220px; border-top: 1px solid #64748b; padding-top: 5px; font-size: 8.5pt; text-align: center; color: #374151; }
  </style>
</head>
<body>
  <div class="header">
    <div class="comp-wrap">
      ${logoDataUri ? `<img src="${logoDataUri}" class="logo" alt="Logo" />` : ''}
      <div>
        <div class="comp-name">${escapeHtml(company.legal_name || company.display_name)}</div>
        <div class="comp-addr">
          ${escapeHtml(company.address_line1 || '')}${company.address_line2 ? ', ' + escapeHtml(company.address_line2) : ''}<br/>
          ${escapeHtml(company.city || '')} ${escapeHtml(company.state || '')} ${escapeHtml(company.pincode || '')}<br/>
          ${company.phone1 ? 'Ph: ' + escapeHtml(company.phone1) : ''} ${company.email ? ' | ' + escapeHtml(company.email) : ''}
        </div>
      </div>
    </div>
    <div class="doc-title">${title}</div>
  </div>

  <div class="meta-grid">
    <div class="box">
      <div class="box-title">${kind === 'DELIVERY_NOTE' ? 'Deliver To' : 'Ship / Pack For'}</div>
      <div style="font-weight:700;">${escapeHtml(customer.name || invoice.customer_name)}</div>
      <div>${escapeHtml(customer.delivery_address || customer.billing_address || invoice.customer_address || '')}</div>
      <div>${escapeHtml(customer.city || '')} ${escapeHtml(customer.state || '')} ${escapeHtml(customer.pincode || '')}</div>
      ${customer.phone ? `<div>Phone: ${escapeHtml(customer.phone)}</div>` : ''}
    </div>
    <div class="box">
      <div class="box-title">Document Details</div>
      <div class="meta-row"><span>Invoice #:</span><strong>${escapeHtml(invoice.invoice_number)}</strong></div>
      <div class="meta-row"><span>Date:</span><span>${formatDate(invoice.issue_date)}</span></div>
      ${invoice.po_number ? `<div class="meta-row"><span>PO / Order #:</span><span>${escapeHtml(invoice.po_number)}</span></div>` : ''}
      <div class="meta-row"><span>Total Items:</span><strong>${items.length} (${totalQty.toFixed(2)} units)</strong></div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width:7%;" class="text-center">#</th>
        <th style="width:55%;">Item &amp; Description</th>
        <th style="width:14%;" class="text-center">Code / HSN</th>
        <th style="width:12%;" class="text-center">Unit</th>
        <th style="width:12%;" class="text-right">Quantity</th>
      </tr>
    </thead>
    <tbody>
      ${items
        .map((it, idx) => `
        <tr>
          <td class="text-center">${idx + 1}</td>
          <td>
            <div style="font-weight:600;">${escapeHtml(it.item_name || it.description)}</div>
            ${it.item_name && it.description && it.item_name !== it.description ? `<div style="font-size:8pt;color:#4b5563;">${escapeHtml(it.description)}</div>` : ''}
          </td>
          <td class="text-center">${escapeHtml(it.item_code || it.hsn_sac || '-')}</td>
          <td class="text-center">${escapeHtml(it.unit || 'Nos')}</td>
          <td class="text-right"><strong>${Number(it.quantity || 0).toFixed(2)}</strong></td>
        </tr>`)
        .join('')}
    </tbody>
  </table>

  <div class="footer-sign">
    <div class="sig-box">Receiver's Signature &amp; Stamp</div>
    <div class="sig-box">For ${escapeHtml(company.legal_name || company.display_name)}<br/>Authorized Signatory</div>
  </div>
</body>
</html>`;
}
