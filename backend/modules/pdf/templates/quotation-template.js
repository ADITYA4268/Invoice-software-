"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getBase64Logo = getBase64Logo;
exports.renderQuotationHtml = renderQuotationHtml;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
function cleanPackageHeading(heading) {
    return String(heading || '').replace(/^\s*(?:\d+[.)]\s*)+/, '').trim();
}
function getBase64Logo(logoPath) {
    try {
        let target = logoPath;
        if (!target || !fs_1.default.existsSync(target)) {
            target = path_1.default.resolve(__dirname, '../../../../uploads/logo.png');
        }
        if (!fs_1.default.existsSync(target)) {
            target = path_1.default.resolve(__dirname, '../../../../docs/reference/extracted/image1.png');
        }
        if (fs_1.default.existsSync(target)) {
            const buffer = fs_1.default.readFileSync(target);
            return `data:image/png;base64,${buffer.toString('base64')}`;
        }
    }
    catch (err) {
        // Fallback
    }
    return '';
}
function renderQuotationHtml(data) {
    const { quotation, company, customer } = data;
    const logoDataUri = company.logo_data_uri || getBase64Logo(company.logo_path);
    // Format currency
    const formatInr = (num) => {
        return '₹' + Number(num || 0).toLocaleString('en-IN');
    };
    // Format date
    const formatDateFull = (dStr) => {
        if (!dStr)
            return '';
        const d = new Date(dStr);
        const day = String(d.getDate()).padStart(2, '0');
        const month = d.toLocaleString('en-US', { month: 'short' });
        const year = d.getFullYear();
        return `${day} ${month} ${year}`;
    };
    const isPackageMode = quotation.mode === 'PACKAGE';
    const packages = quotation.packages || [];
    const items = quotation.items || [];
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${quotation.quotation_title || 'Commercial Proposal'} - ${quotation.quotation_number}${quotation.version_label ? ' (' + quotation.version_label + ')' : ''}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm 14mm 12mm 14mm;
      @bottom-right {
        content: counter(page) " of " counter(pages);
        font-family: 'Plus Jakarta Sans', 'Inter', -apple-system, sans-serif;
        font-size: 8pt;
        color: #94a3b8;
      }
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: 'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 9pt;
      line-height: 1.5;
      color: #1e293b;
      background: #ffffff;
      padding: 20px 24px;
    }

    /* Top Brand Ribbon */
    .top-ribbon {
      height: 4px;
      background: linear-gradient(90deg, #10b981 0%, #0d2238 100%);
      border-radius: 2px;
      margin-bottom: 16px;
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

    .logo-cell {
      width: 42%;
      text-align: left;
    }

    .logo-img {
      max-width: 165px;
      max-height: 48px;
      object-fit: contain;
      margin-bottom: 4px;
    }

    .company-cell {
      width: 58%;
      text-align: right;
      font-size: 8pt;
      line-height: 1.4;
      color: #475569;
    }

    .company-name {
      font-size: 13pt;
      font-weight: 800;
      color: #0d2238;
      letter-spacing: 0.3px;
      margin-bottom: 2px;
    }

    .company-tagline {
      font-size: 7.5pt;
      font-weight: 800;
      color: #f59e0b;
      letter-spacing: 1px;
      margin-bottom: 3px;
    }

    .divider {
      height: 1px;
      background: #e2e8f0;
      margin: 10px 0 14px 0;
    }

    /* Document Metadata Table */
    .meta-box {
      width: 100%;
      border: 1px solid #cbd5e1;
      background-color: #f8fafc;
      border-radius: 8px;
      margin-bottom: 14px;
      overflow: hidden;
    }

    .meta-table {
      width: 100%;
      border-collapse: collapse;
    }

    .meta-table td {
      padding: 8px 12px;
      border-right: 1px solid #e2e8f0;
      vertical-align: top;
    }

    .meta-table td:last-child {
      border-right: none;
    }

    .meta-lbl {
      color: #64748b;
      font-weight: 700;
      font-size: 7pt;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      margin-bottom: 2px;
    }

    .meta-val {
      font-size: 9pt;
      font-weight: 800;
      color: #0d2238;
    }

    .doc-badge-pill {
      display: inline-block;
      font-size: 7pt;
      font-weight: 800;
      padding: 2px 7px;
      border-radius: 9999px;
      background: #eff6ff;
      color: #2563eb;
      border: 1px solid #bfdbfe;
      text-transform: uppercase;
    }

    /* Proposal Banner */
    .proposal-banner {
      background: linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%);
      border: 1px solid #a7f3d0;
      border-radius: 8px;
      padding: 10px 14px;
      margin-bottom: 14px;
      text-align: center;
    }

    .proposal-subtitle {
      font-size: 7.5pt;
      font-weight: 800;
      letter-spacing: 0.9px;
      color: #059669;
      text-transform: uppercase;
      margin-bottom: 2px;
    }

    .proposal-title {
      font-size: 11pt;
      font-weight: 800;
      color: #0d2238;
      text-transform: uppercase;
      letter-spacing: 0.4px;
    }

    /* Parties Section */
    .parties-table {
      width: 100%;
      border-collapse: separate;
      border-spacing: 12px 0;
      margin: 0 -12px 14px -12px;
    }

    .party-card {
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 10px 14px;
      font-size: 8.5pt;
      line-height: 1.45;
      vertical-align: top;
      background: #ffffff;
    }

    .client-card {
      border-left: 3.5px solid #10b981;
    }

    .vendor-card {
      border-left: 3.5px solid #0d2238;
    }

    .party-header {
      font-size: 7pt;
      font-weight: 800;
      color: #64748b;
      letter-spacing: 0.6px;
      margin-bottom: 4px;
      text-transform: uppercase;
    }

    .party-name {
      font-size: 10.5pt;
      font-weight: 800;
      color: #0d2238;
      margin-bottom: 3px;
    }

    /* Subject & Greeting */
    .subject-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-left: 3.5px solid #f59e0b;
      padding: 8px 12px;
      border-radius: 6px;
      font-size: 9pt;
      margin-bottom: 12px;
    }

    .subject-tag {
      font-weight: 800;
      color: #b45309;
      margin-right: 6px;
    }

    .greeting-block {
      margin-bottom: 14px;
      font-size: 9pt;
      line-height: 1.5;
      color: #334155;
    }

    /* Packages */
    .package-card {
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      margin-bottom: 14px;
      page-break-inside: avoid;
      break-inside: avoid;
      overflow: hidden;
    }

    .package-header {
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
      padding: 8px 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .package-heading {
      font-size: 10pt;
      font-weight: 800;
      color: #0d2238;
    }

    .package-duration {
      font-size: 7.5pt;
      font-weight: 800;
      color: #2563eb;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      padding: 2px 8px;
      border-radius: 9999px;
    }

    .package-body {
      padding: 10px 14px;
      background: #ffffff;
    }

    .package-deliverables-title {
      font-size: 7.5pt;
      font-weight: 800;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 6px;
    }

    .package-bullets {
      list-style: none;
      margin-left: 0;
    }

    .package-bullets li {
      font-size: 8.5pt;
      margin-bottom: 4px;
      line-height: 1.4;
      color: #334155;
      position: relative;
      padding-left: 18px;
    }

    .package-bullets li::before {
      content: "✔";
      position: absolute;
      left: 0;
      color: #10b981;
      font-weight: 800;
      font-size: 8pt;
    }

    .package-footer {
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
      padding: 8px 14px;
      text-align: right;
      font-size: 9pt;
      font-weight: 800;
      color: #0d2238;
    }

    /* Summary Table */
    .summary-section {
      margin: 16px 0;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    .summary-title {
      font-size: 10pt;
      font-weight: 800;
      color: #0d2238;
      margin-bottom: 6px;
    }

    .summary-table, .item-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 8.5pt;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      overflow: hidden;
    }

    .summary-table th, .item-table th {
      background-color: #0d2238;
      color: #ffffff;
      font-weight: 700;
      padding: 8px 12px;
      text-align: left;
      font-size: 8pt;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .summary-table td, .item-table td {
      border-bottom: 1px solid #e2e8f0;
      padding: 8px 12px;
      color: #334155;
      vertical-align: middle;
    }

    .amt-col, .text-right {
      text-align: right;
    }

    .text-center {
      text-align: center;
    }

    .total-row {
      font-weight: 800;
      background-color: #f8fafc;
    }

    /* Notes Box */
    .notes-box {
      background: #fffbeb;
      border: 1px solid #fde68a;
      border-radius: 8px;
      padding: 10px 14px;
      font-size: 8pt;
      line-height: 1.45;
      color: #92400e;
      margin-top: 14px;
      page-break-inside: avoid;
    }

    /* Signatory Section */
    .signatory-table {
      width: 100%;
      margin-top: 24px;
      page-break-inside: avoid;
    }

    .signatory-box {
      text-align: center;
      font-size: 8.5pt;
    }

    .sig-comp {
      font-weight: 800;
      color: #0d2238;
      margin-bottom: 35px;
      font-size: 9pt;
    }

    .sig-line {
      width: 180px;
      border-top: 1px solid #0d2238;
      margin: 0 auto 4px auto;
    }

    .sig-name {
      font-weight: 800;
      color: #0d2238;
    }
  </style>
</head>
<body>

  <!-- Top Brand Ribbon -->
  <div class="top-ribbon"></div>

  <!-- Header Table -->
  <table class="header-table">
    <tr>
      <td class="logo-cell">
        ${logoDataUri ? `<img src="${logoDataUri}" alt="Logo" class="logo-img">` : `<div class="company-name" style="font-size: 16pt;">SEDNA</div>`}
      </td>
      <td class="company-cell">
        <div class="company-name">${company.company_name || 'Sedna Technologies'}</div>
        <div class="company-tagline">#START &bull; #SUSTAIN &bull; #SUCCEED</div>
        <div>${company.registered_address || 'B 308 / 317, Jai Estate, Phase 1, MIDC, Dombivli (E) Maharashtra 421202'}</div>
        <div>Phone: ${company.phone || '9421830074'} | Email: ${company.email || 'info@sednainfosystems.com'}</div>
        <div>Web: ${company.website || 'www.sednainfosystems.com'} | GSTIN: ${company.gstin || '27ABWPN8632L1ZP'}</div>
      </td>
    </tr>
  </table>

  <div class="divider"></div>

  <!-- Document Meta Grid -->
  <div class="meta-box">
    <table class="meta-table">
      <tr>
        <td style="width: 28%;">
          <div class="meta-lbl">Document Number</div>
          <div class="meta-val" style="color: #0d2238; font-family: monospace;">
            ${quotation.quotation_number}
            ${quotation.version_label ? `<div style="font-family: 'Plus Jakarta Sans', sans-serif; font-size: 7.5pt; font-weight: 700; color: #164DAB; margin-top: 2px;">${quotation.version_label}</div>` : ''}
          </div>
        </td>
        <td style="width: 24%;">
          <div class="meta-lbl">Quotation Date</div>
          <div class="meta-val">${formatDateFull(quotation.document_date)}</div>
        </td>
        <td style="width: 24%;">
          <div class="meta-lbl">Validity Period</div>
          <div class="meta-val">${quotation.validity_period ? quotation.validity_period + ' Days' : 'Valid for 30 Days'}</div>
        </td>
        <td style="width: 24%;">
          <div class="meta-lbl">Status</div>
          <div class="doc-badge-pill">${quotation.status || 'COMMERCIAL PROPOSAL'}</div>
        </td>
      </tr>
    </table>
  </div>

  <!-- Subject -->
  <div class="subject-box">
    <span class="subject-tag">SUBJECT:</span>
    <strong>${quotation.subject || quotation.quotation_title}</strong>
  </div>

  <!-- Greeting & Introduction -->
  <div class="greeting-block">
    <div style="font-weight: 800; margin-bottom: 2px;">${quotation.salutation || 'Dear Sir / Madam,'}</div>
    <div style="color: #059669; font-weight: 700; margin-bottom: 4px;">${quotation.greeting || 'Greetings from Sedna Technologies!'}</div>
    <div>${quotation.introductory_text || 'Thank you for your interest. We are pleased to provide our commercial quotation below.'}</div>
  </div>

  ${isPackageMode
        ? `
    <!-- Packages Scope -->
    ${packages
            .map((pkg, pIdx) => `
      <div class="package-card">
        <div class="package-header">
          <div class="package-heading">${pIdx + 1}. ${cleanPackageHeading(pkg.heading)}</div>
          ${pkg.duration ? `<div class="package-duration">${pkg.duration}</div>` : ''}
        </div>
        <div class="package-body">
          <div class="package-deliverables-title">${pkg.services_included_label || 'Services Included:'}</div>
          <ul class="package-bullets">
            ${(pkg.deliverables || []).map((d) => `<li>${typeof d === 'string' ? d : d.deliverable_text}</li>`).join('')}
          </ul>
          ${pkg.description ? `<div style="margin-top: 8px; padding-top: 6px; border-top: 1px dashed #e2e8f0; font-size: 8.5pt; color: #475569; line-height: 1.45;">${String(pkg.description).replace(/\n/g, '<br/>')}</div>` : ''}
        </div>
        <div class="package-footer">
          Package Price: <strong>${formatInr(pkg.package_price)}/-</strong> ${pkg.price_basis ? `<span style="font-size: 8pt; color: #64748b; font-weight: 500;">(${pkg.price_basis})</span>` : ''}
        </div>
      </div>
    `)
            .join('')}

    <!-- Summary Table -->
    <div class="summary-section">
      <div class="summary-title">Price Summary</div>
      <table class="summary-table">
        <thead>
          <tr>
            <th style="width: 8%;">#</th>
            <th style="width: 67%;">Description</th>
            <th class="amt-col" style="width: 25%;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${packages
            .map((pkg, idx) => `
            <tr>
              <td class="text-center">${idx + 1}</td>
              <td><strong>${cleanPackageHeading(pkg.heading)}</strong> ${pkg.duration ? '- ' + pkg.duration : ''}</td>
              <td class="amt-col font-bold"><strong>${formatInr(pkg.package_price)}</strong></td>
            </tr>
          `)
            .join('')}
          <tr class="total-row">
            <td colspan="2" class="amt-col" style="font-weight: 800; font-size: 9pt;">Total Package Value:</td>
            <td class="amt-col" style="font-size: 11pt; font-weight: 800; color: #0d2238;">${formatInr(quotation.grand_total)}/-</td>
          </tr>
        </tbody>
      </table>
    </div>
  `
        : `
    <!-- Itemized Table -->
    <div class="summary-section">
      <table class="item-table">
        <thead>
          <tr>
            <th style="width: 6%;">#</th>
            <th>Description of Goods / Services</th>
            <th class="text-center" style="width: 14%;">HSN/SAC</th>
            <th class="text-center" style="width: 10%;">Qty</th>
            <th class="text-right" style="width: 15%;">Rate (₹)</th>
            <th class="text-right" style="width: 15%;">Amount (₹)</th>
          </tr>
        </thead>
        <tbody>
          ${items
            .map((it, idx) => `
            <tr>
              <td class="text-center">${idx + 1}</td>
              <td><strong>${it.description}</strong></td>
              <td class="text-center">${it.hsn_sac || '-'}</td>
              <td class="text-center">${it.quantity} ${it.unit || 'Nos'}</td>
              <td class="text-right">${formatInr(it.unit_price)}</td>
              <td class="text-right"><strong>${formatInr(it.line_total)}</strong></td>
            </tr>
          `)
            .join('')}
          <tr class="total-row">
            <td colspan="5" class="text-right" style="font-weight: 800;">GRAND TOTAL:</td>
            <td class="text-right" style="font-size: 11pt; font-weight: 800; color: #0d2238;">${formatInr(quotation.grand_total)}/-</td>
          </tr>
        </tbody>
      </table>
    </div>
  `}

  <!-- Notes -->
  ${quotation.notes
        ? `
    <div class="notes-box">
      <strong>Commercial Terms & Notes:</strong><br>
      ${quotation.notes.replace(/\n/g, '<br>')}
    </div>
  `
        : ''}

  <!-- Closing -->
  <div style="margin: 14px 0 10px 0; font-size: 8.5pt; color: #475569;">
    ${quotation.closing_text || 'Thank you for considering Sedna Technologies. We look forward to building a long-term business relationship and helping your business grow digitally.'}
  </div>

  <!-- Signatory -->
  <table class="signatory-table">
    <tr>
      <td></td>
      <td style="width: 220px;">
        <div class="signatory-box">
          <div class="sig-comp">For Sedna Technologies</div>
          <div class="sig-line"></div>
          <div class="sig-name">${quotation.signatory_name || 'Ashish Yadav'}</div>
          <div>Authorized Signatory</div>
          <div style="color: #64748b; font-size: 8pt;">${quotation.signatory_company || 'Sedna Technologies'}</div>
          <div style="color: #059669; font-size: 8pt;">Mobile: ${quotation.signatory_phone || '9421830074'}</div>
        </div>
      </td>
    </tr>
  </table>

</body>
</html>`;
}
