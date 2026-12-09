"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DebitNoteService = void 0;
const database_1 = require("../../config/database");
const numbering_1 = require("../../utils/numbering");
const invoice_service_1 = require("./invoice.service");
const company_service_1 = require("../company/company.service");
const quotation_template_1 = require("../pdf/templates/quotation-template");
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
class DebitNoteService {
    static async listForInvoice(invoiceId, organizationId) {
        await invoice_service_1.InvoiceService.getById(invoiceId, organizationId);
        return (0, database_1.query)(`SELECT dn.*, u.name as created_by_name
       FROM debit_notes dn
       LEFT JOIN users u ON dn.created_by_id = u.id
       WHERE dn.invoice_id = ? AND dn.organization_id = ?
       ORDER BY dn.id DESC`, [invoiceId, organizationId]);
    }
    static async getById(id, organizationId) {
        const rows = await (0, database_1.query)(`SELECT dn.*, i.invoice_number, i.invoice_type, c.name as customer_name, c.billing_address as customer_address, c.gstin as customer_gstin
       FROM debit_notes dn
       JOIN invoices i ON dn.invoice_id = i.id
       JOIN customers c ON dn.customer_id = c.id
       WHERE dn.id = ? AND dn.organization_id = ?`, [id, organizationId]);
        if (rows.length === 0) {
            throw { statusCode: 404, isOperational: true, message: 'Debit note not found.' };
        }
        const dn = rows[0];
        if (typeof dn.items_json === 'string') {
            try {
                dn.items = JSON.parse(dn.items_json);
            }
            catch {
                dn.items = [];
            }
        }
        else {
            dn.items = dn.items_json || [];
        }
        return dn;
    }
    static async createFromInvoice(params) {
        const invoice = await invoice_service_1.InvoiceService.getById(params.invoiceId, params.organizationId);
        if (invoice.status === 'CANCELLED') {
            throw { statusCode: 400, isOperational: true, message: 'Cannot create a debit note for a cancelled invoice.' };
        }
        if (!params.reason || !params.reason.trim()) {
            throw { statusCode: 400, isOperational: true, message: 'Reason is required for a debit note.' };
        }
        if (!Array.isArray(params.items) || params.items.length === 0) {
            throw { statusCode: 400, isOperational: true, message: 'At least one line item is required.' };
        }
        const company = await company_service_1.CompanyService.getProfile(params.organizationId);
        const isGst = invoice.invoice_type === 'TAX_INVOICE' && Boolean(company.is_gst_registered);
        const issueDateObj = params.issueDate ? new Date(params.issueDate) : new Date();
        const issueDateStr = issueDateObj.toISOString().split('T')[0];
        let subtotal = 0;
        let taxAmount = 0;
        const normalizedItems = params.items.map((it) => {
            const qty = Number(it.quantity || 1);
            const price = Number(it.unit_price || 0);
            const lineSub = round2(qty * price);
            const rate = isGst ? Number(it.tax_rate ?? 18) : 0;
            const lineTax = round2((lineSub * rate) / 100);
            subtotal = round2(subtotal + lineSub);
            taxAmount = round2(taxAmount + lineTax);
            return {
                description: String(it.description || '').trim(),
                quantity: qty,
                unit_price: price,
                tax_rate: rate,
                tax_amount: lineTax,
                line_total: round2(lineSub + lineTax),
            };
        });
        const grandTotal = round2(subtotal + taxAmount);
        const dnId = await (0, database_1.withTransaction)(async (conn) => {
            const dnNumber = await (0, numbering_1.generateNextDocumentNumber)(conn, 'DEBIT_NOTE', issueDateObj, params.organizationId);
            const [res] = await conn.execute(`INSERT INTO debit_notes
         (organization_id, debit_note_number, invoice_id, customer_id, issue_date, reason, subtotal, tax_amount, grand_total, items_json, status, created_by_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ISSUED', ?)`, [
                params.organizationId,
                dnNumber,
                invoice.id,
                invoice.customer_id,
                issueDateStr,
                params.reason.trim(),
                subtotal,
                taxAmount,
                grandTotal,
                JSON.stringify(normalizedItems),
                params.userId,
            ]);
            await conn.execute(`INSERT INTO audit_logs (organization_id, user_id, action, entity_type, entity_id, new_values)
         VALUES (?, ?, 'CREATE_DEBIT_NOTE', 'INVOICE', ?, ?)`, [
                params.organizationId,
                params.userId,
                invoice.id,
                JSON.stringify({ debit_note_id: res.insertId, debit_note_number: dnNumber, grand_total: grandTotal }),
            ]);
            return res.insertId;
        });
        return this.getById(dnId, params.organizationId);
    }
    static async renderHtml(id, organizationId) {
        const dn = await this.getById(id, organizationId);
        const company = await company_service_1.CompanyService.getProfile(organizationId);
        const logoUri = (0, quotation_template_1.getBase64Logo)(company.logo_path);
        const isGst = dn.invoice_type === 'TAX_INVOICE' && Boolean(company.is_gst_registered);
        return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>DEBIT NOTE - ${dn.debit_note_number}</title>
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 10pt; color: #111827; padding: 24px; }
    .hdr { display: flex; justify-content: space-between; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px; }
    .logo { max-height: 48px; }
    .title { font-size: 18pt; font-weight: 800; }
    table { width: 100%; border-collapse: collapse; margin-top: 14px; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 9px; font-size: 9.5pt; }
    th { background: #f8fafc; text-align: left; }
    .text-right { text-align: right; }
  </style>
</head>
<body>
  <div class="hdr">
    <div>
      ${logoUri ? `<img src="${logoUri}" class="logo" />` : ''}
      <div style="font-weight:700;font-size:12pt;">${company.legal_name}</div>
      ${isGst && company.gstin ? `<div>GSTIN: ${company.gstin}</div>` : ''}
    </div>
    <div style="text-align:right;">
      <div class="title">DEBIT NOTE</div>
      <div><strong>${dn.debit_note_number}</strong></div>
      <div>Ref Invoice: ${dn.invoice_number}</div>
      <div>Date: ${String(dn.issue_date).substring(0, 10)}</div>
    </div>
  </div>
  <div style="margin-bottom:12px;">
    <strong>Bill To:</strong> ${dn.customer_name}<br/>
    <span>${dn.customer_address || ''}</span><br/>
    <strong>Reason:</strong> ${dn.reason}
  </div>
  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>Description</th>
        <th class="text-right">Qty</th>
        <th class="text-right">Rate</th>
        ${isGst ? '<th class="text-right">Tax</th>' : ''}
        <th class="text-right">Total</th>
      </tr>
    </thead>
    <tbody>
      ${(dn.items || []).map((it, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td>${it.description}</td>
          <td class="text-right">${Number(it.quantity).toFixed(2)}</td>
          <td class="text-right">₹${Number(it.unit_price).toFixed(2)}</td>
          ${isGst ? `<td class="text-right">₹${Number(it.tax_amount).toFixed(2)} (${it.tax_rate}%)</td>` : ''}
          <td class="text-right"><strong>₹${Number(it.line_total).toFixed(2)}</strong></td>
        </tr>
      `).join('')}
    </tbody>
  </table>
  <div style="text-align:right;margin-top:14px;font-size:11pt;">
    <div>Subtotal: ₹${Number(dn.subtotal).toFixed(2)}</div>
    ${isGst ? `<div>Tax: ₹${Number(dn.tax_amount).toFixed(2)}</div>` : ''}
    <div style="font-size:13pt;font-weight:700;margin-top:4px;">Grand Total: ₹${Number(dn.grand_total).toFixed(2)}</div>
  </div>
</body>
</html>`;
    }
}
exports.DebitNoteService = DebitNoteService;
