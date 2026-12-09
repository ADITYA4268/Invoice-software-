# Sedna Technologies — Quotation, Invoice & PDF Management System

A production-grade internal business system built for **SEDNA TECHNOLOGIES** (website: [sednainfosystems.com](https://www.sednainfosystems.com)) to create, save, manage, revise, issue, preview, download, print, and track professional quotations and statutory invoices as PDFs.

The core quotation template faithfully reproduces the visual character and layout of the official reference quotation **`Q-508.docx`**.

---

## 🚀 Technology Stack

- **Frontend**: Angular 21 (TypeScript strict mode, Standalone components, Reactive forms, RxJS, SCSS with Navy `#0d2238` and Gold `#d97706` design tokens)
- **Backend**: Node.js v24 + Express.js + TypeScript (CommonJS target, centralized error handling, Zod runtime validation, bcrypt password hashing)
- **Database**: MySQL 8.x / MariaDB (DECIMAL precision for all currency/tax calculations, foreign keys, transaction locks, UTC timestamping)
- **PDF Engine**: Puppeteer-Core with Microsoft Edge (`msedge.exe`) generating pixel-perfect A4 documents with keep-together page-break rules.

---

## 📋 Features Implemented

1. **Faithful Quotation Template (Mode A — Package Style & Mode B — Itemized)**:
   - Matches `Q-508.docx` layout with embedded official SEDNA logo (`#START #SUSTAIN #SUCCEED`).
   - Top-right company details, document metadata row (`Doc. No: GL|508| 10-26`, `Date: 23-10-26`), centered uppercase bold title, From/To blocks, greeting, intro, package sections with duration and deliverable bullets, price summary table, GST note, closing message, and signatory block.
   - Smart CSS page-break rules preventing headings and deliverable bullets from awkward page splits.
   - In-app Live PDF Preview modal + direct PDF download with clean formatted filenames.

2. **Quotation Lifecycle & Workflow**:
   - Status transitions: `DRAFT` ➔ `SENT` ➔ `ACCEPTED` / `REJECTED` / `EXPIRED` ➔ `CONVERTED`.
   - Single-click revision tracking (preserving version history without mutating historical snapshots).
   - Document duplication into a new draft.
   - Conversion of accepted quotations directly into statutory Tax Invoices with idempotency checks.

3. **Tax Invoice Management & Statutory Fields**:
   - Sequential, atomic invoice numbering (`INV-YYYY-XXXX`).
   - Automatic GST calculation distinguishing CGST + SGST (Intra-state) and IGST (Inter-state) using supplier/place-of-supply state codes (e.g. Maharashtra 27).
   - Authoritative backend financial calculations (DECIMAL precision, rounding rules, amount in words conversion in Indian numbering: Lakhs/Crores).
   - Immutable snapshotting of company, customer, items, and tax rates at time of issuance.

4. **Payment Ledger & Balance Tracking**:
   - Tracks partial and full customer payments with validation against outstanding balance.
   - Payment methods supported: Bank Transfer (NEFT/RTGS/IMPS), UPI / QR, Cheque, Cash, Card, Other.
   - Status updates: `UNPAID` ➔ `PARTIALLY_PAID` ➔ `PAID`.
   - Complete payment audit ledger per invoice and organization-wide.

5. **Customer & Catalog Management**:
   - Customers directory with search, active/inactive toggle, and real-time duplicate detection warning.
   - Service Packages catalog with ordered deliverable bullet items.
   - Products & Line Items catalog with HSN/SAC codes and default GST rates.

6. **Executive Dashboard & Business Registers**:
   - Real-time KPIs: Invoiced values, collections, outstanding balances, overdue counts, quotation conversion rate.
   - Filterable Registers: Quotation Register, Invoice Register, Customer Ledger Summary, Payment Collections, and Overdue Reports with CSV export.

7. **Role-Based Security & Administrable Settings**:
   - Roles: `ADMIN`, `SALES`, `ACCOUNTS`.
   - Administrable Company Profile pre-filled from website and `Q-508.docx`, with live preview of header block.
   - User account management for team member creation and access control.

---

## 🔑 Default Credentials (Demo Fixture)

| Role | Email | Password |
|---|---|---|
| **Admin** | `admin@sednainfosystems.com` | `SednaAdmin@2026!` |
| **Sales** | `sales@sednainfosystems.com` | `SednaSales@2026!` |
| **Accounts** | `accounts@sednainfosystems.com` | `SednaAccounts@2026!` |

---

## 🛠️ Getting Started & Installation

### Prerequisites
- Node.js v18+ (tested on Node v24)
- MySQL 8.x or MariaDB (running on port 3306)
- Microsoft Edge or Google Chrome (for headless PDF generation)

### 1. Database Setup
```bash
# Verify MySQL is running on port 3306
# Update backend/.env with your MySQL credentials:
# DB_HOST=localhost
# DB_USER=root
# DB_PASSWORD=
# DB_NAME=sedna_quotation_invoice
# DB_PORT=3306

cd backend
npm install
npm run migrate   # Runs migrations to create all 18 tables
npm run seed      # Seeds default users, company profile, catalog, and Q-508 demo
```

### 2. Backend Startup & Testing
```bash
cd backend
npm test          # Runs 14 comprehensive unit/integration tests (all passing)
npm start         # Starts backend API on http://localhost:5000/api/v1
```

### 3. Frontend Startup
```bash
cd frontend
npm install
npm run build     # Verifies production Angular bundle compile
npm start         # Starts Angular dev server on http://localhost:4200
```

---

## 📄 Reference Document Source
- Original reference quotation: `docs/reference/Q-508.docx`
- Extracted official logo: `docs/reference/extracted/image1.png`
- Detailed reference notes: `docs/reference/README.md`
