import { Component, OnInit, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { Quotation, QuotationVersionSummary } from '../../core/models';

@Component({
  selector: 'app-quotation-detail',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    @if (quotation()) {
      <div class="detail-page">
        <!-- Top Action Bar -->
        <div class="detail-topbar">
          <div class="topbar-left">
            <a routerLink="/quotations" class="back-link">
              <i class="fa fa-arrow-left"></i> Back to Quotations
            </a>
            <div class="doc-title-row">
              <h1 class="doc-number">{{ quotation()!.quotation_number }}</h1>
              <span class="badge" [ngClass]="'badge-' + quotation()!.status.toLowerCase()">
                {{ quotation()!.status }}
              </span>
              @if (selectedVersionMeta()) {
                <span class="version-pill-badge">{{ selectedVersionMeta()!.version_label }}</span>
              } @else if (quotation()!.revision_number > 1) {
                <span class="rev-badge">Revision #{{ quotation()!.revision_number }}</span>
              }
              @if (quotation()!.is_demo) {
                <span class="demo-badge">Q-508 DEMO RECORD</span>
              }
            </div>
          </div>

          <div class="topbar-actions">
            @if (isViewingHistorical()) {
              <span class="readonly-pill">
                <i class="fa fa-lock"></i> Read-Only Snapshot
              </span>
              <button (click)="backToLatest()" class="btn btn-primary btn-sm">
                <i class="fa fa-rotate-left"></i>
                {{ quotation()!.status === 'DRAFT' ? 'Back to Current Draft' : 'Back to Latest' }}
              </button>
            } @else {
              <!-- Status Actions -->
              @if (quotation()!.status === 'DRAFT') {
                <a [routerLink]="['/quotations', quotation()!.id, 'edit']" class="btn btn-warning btn-sm">
                  <i class="fa fa-pen"></i> Edit Draft
                </a>
                <button (click)="issueQuotation()" class="btn btn-primary btn-sm">
                  <i class="fa fa-paper-plane"></i> Issue Quotation
                </button>
              }

              @if (quotation()!.status === 'SENT') {
                <button (click)="acceptQuotation()" class="btn btn-success btn-sm">
                  <i class="fa fa-check"></i> Mark Accepted
                </button>
                <button (click)="rejectQuotation()" class="btn btn-danger btn-sm">
                  <i class="fa fa-xmark"></i> Mark Rejected
                </button>
              }

              @if (quotation()!.status === 'ACCEPTED' && authService.currentUser()?.role !== 'SALES') {
                <button (click)="convertToInvoice()" class="btn btn-convert btn-sm">
                  <i class="fa fa-file-invoice-dollar"></i> Convert to Invoice
                </button>
              }

              @if (quotation()!.status === 'CONVERTED' && authService.currentUser()?.role !== 'SALES') {
                <button (click)="convertToInvoice()" class="btn btn-convert btn-sm">
                  <i class="fa fa-file-invoice"></i> Converted Invoice
                </button>
              }

              <button (click)="reviseQuotation()" class="btn btn-warning btn-sm" title="Create amendment revision">
                <i class="fa fa-code-branch"></i> Revise
              </button>
              <button (click)="duplicateQuotation()" class="btn btn-secondary btn-sm" title="Clone to new draft">
                <i class="fa fa-copy"></i> Duplicate
              </button>
            }
            <button (click)="printDocument()" class="btn btn-secondary btn-sm" [disabled]="printing() || loadingVersion()">
              <i class="fa fa-print"></i> {{ printing() ? 'Preparing...' : 'Print' }}
            </button>
            <button (click)="downloadPdf()" class="btn btn-info btn-sm" [disabled]="loadingVersion()">
              <i class="fa fa-download"></i> Download PDF
            </button>
          </div>
        </div>

        <!-- Version History Switcher Bar -->
        @if ((quotation()!.versions && quotation()!.versions!.length > 0)) {
          <div class="version-history-panel">
            <div class="vh-header">
              <div class="vh-title">
                <i class="fa fa-clock-rotate-left"></i>
                <span>Quotation Version History</span>
                <span class="vh-count">{{ quotation()!.versions!.length }} {{ quotation()!.versions!.length === 1 ? 'pushed version' : 'pushed versions' }}</span>
              </div>
              @if (loadingVersion()) {
                <span class="vh-loading"><i class="fa fa-spinner fa-spin"></i> Loading snapshot...</span>
              }
            </div>
            <div class="vh-tabs">
              @for (v of versionsChronological(); track v.id) {
                <button
                  type="button"
                  class="vh-tab"
                  [class.active]="selectedVersionId() === v.id"
                  (click)="selectVersion(v.id)">
                  <span class="vh-tab-label">{{ v.version_label }}</span>
                  <span class="vh-tab-meta">₹{{ v.grand_total | number:'1.0-0' }} &bull; {{ v.created_at | date:'dd MMM, HH:mm' }}</span>
                </button>
              }
              @if (quotation()!.status === 'DRAFT') {
                <button
                  type="button"
                  class="vh-tab vh-tab-draft"
                  [class.active]="selectedVersionId() === null"
                  (click)="selectVersion(null)">
                  <span class="vh-tab-label"><i class="fa fa-pen-to-square"></i> Current Draft (Unpushed)</span>
                  <span class="vh-tab-meta">₹{{ quotation()!.grand_total | number:'1.0-0' }} &bull; Working copy</span>
                </button>
              }
            </div>
            @if (isViewingHistorical() && selectedVersionMeta()) {
              <div class="vh-readonly-banner">
                <div>
                  <i class="fa fa-shield-halved"></i>
                  Viewing archived snapshot <strong>{{ selectedVersionMeta()!.version_label }}</strong>
                  (pushed {{ selectedVersionMeta()!.created_at | date:'dd MMM yyyy, HH:mm' }}). Historical versions are locked and cannot be edited or re-issued.
                </div>
                <button type="button" class="vh-back-btn" (click)="backToLatest()">
                  <i class="fa fa-rotate-left"></i>
                  {{ quotation()!.status === 'DRAFT' ? 'Back to Current Draft' : 'Back to Latest' }}
                </button>
              </div>
            }
          </div>
        }

        @if (quotation()!.status === 'CONVERTED' || quotation()!.invoice_id) {
          <div class="conversion-alert">
            <i class="fa fa-circle-check"></i>
            <div>
              <strong>Converted to Invoice:</strong>
              This quotation has been converted into official Tax Invoice
              <strong>{{ quotation()!.invoice_number || ('#' + quotation()!.invoice_id) }}</strong>.
            </div>
            @if (quotation()!.invoice_id) {
              <a [routerLink]="['/invoices', quotation()!.invoice_id]" class="alert-link">
                View Invoice &rarr;
              </a>
            } @else {
              <a routerLink="/invoices" class="alert-link">View Invoices Register &rarr;</a>
            }
          </div>
        }

        <!-- Modern Corporate Document Canvas -->
        <div class="document-canvas">
          <!-- Top Accent Ribbon -->
          <div class="canvas-top-ribbon"></div>

          <!-- Header Row -->
          <div class="doc-header">
            <div class="logo-box">
              <img src="/images/sedna-logo.png" alt="Sedna Technologies" class="doc-logo" />
            </div>
            <div class="company-box">
              <div class="comp-name">SEDNA TECHNOLOGIES</div>
              <div class="comp-tagline">#START #SUSTAIN #SUCCEED</div>
              <div class="comp-addr">B-317, Jai Industrial Estate, Phase-1, MIDC, Dombivli E, Thane 421203</div>
              <div class="comp-contact">
                <span><i class="fa fa-phone"></i> 9421830074 / 8425043894</span>
                <span class="sep">&bull;</span>
                <span><i class="fa fa-envelope"></i> info&#64;sednainfosystems.com</span>
              </div>
            </div>
          </div>

          <div class="doc-header-divider"></div>

          <!-- Document Meta Bar -->
          <div class="meta-strip">
            <div class="meta-item">
              <span class="meta-lbl">DOCUMENT NUMBER</span>
              <span class="meta-val font-mono">
                {{ displayedDoc()!.quotation_number }}
                @if (selectedVersionMeta()) {
                  <span class="meta-ver-tag">({{ selectedVersionMeta()!.version_label }})</span>
                }
              </span>
            </div>
            <div class="meta-item">
              <span class="meta-lbl">QUOTATION DATE</span>
              <span class="meta-val">{{ displayedDoc()!.customer_facing_date || (displayedDoc()!.document_date | date:'dd MMMM yyyy') }}</span>
            </div>
            <div class="meta-item">
              <span class="meta-lbl">VALIDITY PERIOD</span>
              <span class="meta-val">Valid for 30 Days</span>
            </div>
            <div class="meta-item">
              <span class="meta-lbl">CURRENT STATUS</span>
              <span class="meta-status" [ngClass]="'status-' + displayedDoc()!.status.toLowerCase()">
                {{ displayedDoc()!.status }}
              </span>
            </div>
          </div>

          <!-- Subject Banner -->
          <div class="subject-card">
            <span class="subject-tag">SUBJECT:</span>
            <span class="subject-content">{{ displayedDoc()!.subject }}</span>
          </div>

          <!-- Greetings & Intro Message -->
          <div class="letter-intro-box">
            <div class="salutation-line">{{ displayedDoc()!.salutation || 'Dear Sir / Madam,' }}</div>
            <div class="greeting-line">{{ displayedDoc()!.greeting || 'Greetings from Sedna Technologies!' }}</div>
            @if (displayedDoc()!.introductory_text) {
              <div class="intro-paragraph">{{ displayedDoc()!.introductory_text }}</div>
            }
          </div>

          <!-- Mode A: Package Deliverables -->
          @if (displayedDoc()!.mode === 'PACKAGE') {
            <div class="section-title-wrap">
              <h3 class="section-heading">
                <i class="fa fa-layer-group text-primary"></i> Proposed Packages & Scope of Work
              </h3>
              <p class="section-subtext">Comprehensive breakdown of deliverables and services included</p>
            </div>

            @for (pkg of displayedDoc()!.packages; track $index; let pIdx = $index) {
              <div class="package-card">
                <div class="package-header">
                  <div class="pkg-title-area">
                    <span class="pkg-index-badge">{{ pIdx + 1 }}</span>
                    <h4 class="pkg-name">{{ cleanPackageHeading(pkg.heading) }}</h4>
                  </div>
                  @if (pkg.duration) {
                    <div class="pkg-duration-pill">
                      <i class="fa fa-clock"></i> Duration: {{ pkg.duration }}
                    </div>
                  }
                </div>

                <div class="package-body">
                  <div class="deliverables-subtitle">
                    <i class="fa fa-list-check text-primary"></i>
                    {{ pkg.services_included_label || 'Services & Deliverables Included:' }}
                  </div>
                  <div class="deliverables-grid">
                    @for (d of pkg.deliverables; track $index) {
                      <div class="deliverable-item">
                        <i class="fa fa-circle-check checkmark-icon"></i>
                        <span class="deliv-text">{{ getDeliverableText(d) }}</span>
                      </div>
                    }
                  </div>
                  @if (pkg.description) {
                    <div style="margin-top: 12px; padding-top: 10px; border-top: 1px dashed #e2e8f0; font-size: 13px; color: #475569; line-height: 1.5; white-space: pre-line;">{{ pkg.description }}</div>
                  }
                </div>

                <div class="package-footer">
                  <span class="price-lbl">Package Investment:</span>
                  <span class="price-val">₹{{ pkg.package_price | number:'1.0-0' }}/-</span>
                  @if (pkg.price_basis) {
                    <span class="price-basis-tag">{{ pkg.price_basis }}</span>
                  }
                </div>
              </div>
            }

            <!-- Price Summary Table -->
            <div class="summary-wrapper">
              <h4 class="summary-head">
                <i class="fa fa-receipt text-primary"></i> Commercial Price Summary
              </h4>
              <div class="table-container">
                <table class="corporate-table">
                  <thead>
                    <tr>
                      <th style="width: 8%;">#</th>
                      <th style="width: 67%;">Service / Package Description</th>
                      <th style="width: 25%;" class="text-right">Investment (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (pkg of displayedDoc()!.packages; track $index; let idx = $index) {
                      <tr>
                        <td class="text-center font-mono">{{ idx + 1 }}</td>
                        <td>
                          <strong>{{ cleanPackageHeading(pkg.heading) }}</strong>
                          @if (pkg.duration) {
                            <span class="tbl-duration-tag">{{ pkg.duration }}</span>
                          }
                        </td>
                        <td class="text-right font-semibold">₹{{ pkg.package_price | number:'1.0-0' }}</td>
                      </tr>
                    }
                    <tr class="grand-total-row">
                      <td colspan="2" class="text-right font-bold total-title">TOTAL PACKAGE VALUE:</td>
                      <td class="text-right font-bold total-value">₹{{ displayedDoc()!.grand_total | number:'1.0-0' }}/-</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          } @else {
            <!-- Mode B: Itemized Table -->
            <div class="section-title-wrap">
              <h3 class="section-heading">
                <i class="fa fa-list-ol text-primary"></i> Itemized Commercial Breakdown
              </h3>
            </div>

            <div class="table-container mb-4">
              <table class="corporate-table">
                <thead>
                  <tr>
                    <th style="width: 6%;">#</th>
                    <th>Description of Goods / Services</th>
                    <th style="width: 14%;">HSN/SAC</th>
                    <th style="width: 10%;" class="text-center">Qty</th>
                    <th style="width: 16%;" class="text-right">Rate (₹)</th>
                    <th style="width: 18%;" class="text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  @for (it of displayedDoc()!.items; track $index; let idx = $index) {
                    <tr>
                      <td class="text-center font-mono">{{ idx + 1 }}</td>
                      <td><strong>{{ it.description }}</strong></td>
                      <td>{{ it.hsn_sac || '-' }}</td>
                      <td class="text-center">{{ it.quantity }} {{ it.unit || 'Nos' }}</td>
                      <td class="text-right">₹{{ it.unit_price | number:'1.0-0' }}</td>
                      <td class="text-right font-semibold">₹{{ it.line_total | number:'1.0-0' }}</td>
                    </tr>
                  }
                  <tr class="grand-total-row">
                    <td colspan="5" class="text-right font-bold total-title">GRAND TOTAL:</td>
                    <td class="text-right font-bold total-value">₹{{ displayedDoc()!.grand_total | number:'1.0-0' }}/-</td>
                  </tr>
                </tbody>
              </table>
            </div>
          }

          <!-- Note Block -->
          @if (displayedDoc()!.notes) {
            <div class="notes-card">
              <div class="notes-icon"><i class="fa fa-info-circle"></i></div>
              <div class="notes-text">
                <div class="notes-heading">Important Notes & Commercial Terms</div>
                <div class="notes-body">{{ displayedDoc()!.notes }}</div>
              </div>
            </div>
          }

          <!-- Closing Statement -->
          <div class="closing-paragraph">
            {{ displayedDoc()!.closing_text || 'Thank you for considering Sedna Technologies. We look forward to building a long-term business relationship and helping your business grow digitally.' }}
          </div>

          <!-- Professional Signatory Block -->
          <div class="signatory-section">
            <div class="signatory-box">
              <div class="sig-comp">For SEDNA TECHNOLOGIES</div>
              <div class="sig-space">
                <div class="sig-placeholder-line"></div>
              </div>
              <div class="sig-name">{{ displayedDoc()!.signatory_name || 'Ashish Yadav' }}</div>
              <div class="sig-title">Authorized Signatory</div>
              <div class="sig-company">{{ displayedDoc()!.signatory_company || 'Sedna Technologies' }}</div>
              <div class="sig-phone"><i class="fa fa-phone"></i> {{ displayedDoc()!.signatory_phone || '9421830074' }}</div>
            </div>
          </div>
        </div>
      </div>
    } @else {
      <div class="loading-state">
        <i class="fa fa-spinner fa-spin fa-2x"></i>
        <p>Loading quotation details...</p>
      </div>
    }
  `,
  styles: [`
    .detail-page {
      max-width: 1020px;
      margin: 0 auto;
      padding-bottom: 40px;
    }
    .detail-topbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 24px;
      flex-wrap: wrap;
      gap: 16px;
    }
    .back-link {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      color: var(--text-secondary);
      margin-bottom: 6px;
      text-decoration: none;
    }
    .back-link:hover {
      color: var(--primary-navy);
    }
    .doc-title-row {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .doc-number {
      font-size: 24px;
      font-weight: 800;
      color: var(--primary-navy);
      font-family: 'Consolas', monospace;
      letter-spacing: -0.5px;
    }
    .rev-badge {
      background: #eff6ff;
      color: #2563eb;
      font-size: 11px;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 4px;
      border: 1px solid #bfdbfe;
    }
    .demo-badge {
      background: #fef3c7;
      color: #b45309;
      font-size: 11px;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 4px;
      border: 1px solid #fde68a;
    }
    .topbar-actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .conversion-alert {
      background-color: #ecfdf5;
      border: 1px solid #a7f3d0;
      border-left: 5px solid #059669;
      padding: 14px 18px;
      border-radius: 8px;
      display: flex;
      align-items: center;
      gap: 12px;
      font-size: 14px;
      color: #065f46;
      margin-bottom: 24px;
    }
    .alert-link {
      font-weight: 700;
      color: #047857;
      margin-left: auto;
      text-decoration: none;
    }
    .alert-link:hover {
      text-decoration: underline;
    }

    /* Modern Corporate Document Canvas */
    .document-canvas {
      padding: 44px 52px;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      font-size: 14px;
      line-height: 1.55;
      color: #1e293b;
      background: #ffffff;
      border-radius: 12px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.05), 0 8px 10px -6px rgba(0, 0, 0, 0.02);
      position: relative;
    }
    .canvas-top-ribbon {
      height: 5px;
      background: linear-gradient(90deg, #1e3a8a 0%, #3b82f6 50%, #f59e0b 100%);
      border-radius: 12px 12px 0 0;
      margin: -44px -52px 32px -52px;
    }
    .doc-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
    }
    .doc-logo {
      max-width: 220px;
      max-height: 65px;
      object-fit: contain;
    }
    .company-box {
      text-align: right;
      font-size: 12.5px;
      line-height: 1.45;
      color: #475569;
    }
    .comp-name {
      font-size: 18px;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: 0.8px;
    }
    .comp-tagline {
      font-size: 11px;
      font-weight: 700;
      color: #2563eb;
      letter-spacing: 1px;
      margin-bottom: 2px;
    }
    .comp-addr {
      font-size: 12.5px;
    }
    .comp-contact {
      display: flex;
      gap: 6px;
      justify-content: flex-end;
      align-items: center;
      font-size: 12px;
      margin-top: 2px;
    }
    .comp-contact .sep {
      color: #cbd5e1;
    }
    .doc-header-divider {
      height: 2px;
      background: #e2e8f0;
      margin-bottom: 20px;
    }

    /* Meta Strip */
    .meta-strip {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 12px 18px;
      margin-bottom: 24px;
    }
    .meta-item {
      display: flex;
      flex-direction: column;
    }
    .meta-lbl {
      font-size: 10px;
      font-weight: 700;
      color: #64748b;
      letter-spacing: 0.5px;
      text-transform: uppercase;
      margin-bottom: 2px;
    }
    .meta-val {
      font-size: 13.5px;
      font-weight: 700;
      color: #0f172a;
    }
    .meta-status {
      display: inline-block;
      font-size: 11px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 4px;
      width: fit-content;
      text-transform: uppercase;
    }
    .status-draft { background: #f1f5f9; color: #475569; }
    .status-sent { background: #dbeafe; color: #1e40af; }
    .status-accepted { background: #dcfce7; color: #166534; }
    .status-converted { background: #ecfdf5; color: #047857; }
    .status-rejected { background: #fee2e2; color: #991b1b; }

    /* Title Banner */
    .title-banner {
      text-align: center;
      margin: 20px 0 24px 0;
      padding: 14px 20px;
      background: #f0f7ff;
      border-radius: 8px;
      border: 1px solid #dbeafe;
    }
    .title-category-pill {
      font-size: 10.5px;
      font-weight: 800;
      color: #2563eb;
      letter-spacing: 1.2px;
      text-transform: uppercase;
      display: block;
      margin-bottom: 4px;
    }
    .title-text {
      font-size: 17px;
      font-weight: 800;
      color: #1e3a8a;
      letter-spacing: 0.5px;
      margin: 0;
      text-transform: uppercase;
    }

    /* Parties 2-Column Grid */
    .parties-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
      margin-bottom: 20px;
    }
    .party-card {
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 16px 18px;
      background: #ffffff;
    }
    .client-card {
      border-left: 4px solid #2563eb;
    }
    .vendor-card {
      border-left: 4px solid #0f172a;
    }
    .party-card-head {
      font-size: 11px;
      font-weight: 800;
      color: #64748b;
      letter-spacing: 0.8px;
      margin-bottom: 6px;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .party-name {
      font-size: 16px;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 6px;
    }
    .party-row {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      font-size: 13px;
      color: #475569;
      margin-bottom: 4px;
    }
    .party-row i {
      color: #94a3b8;
      margin-top: 3px;
      font-size: 12px;
    }

    /* Subject Card */
    .subject-card {
      background: #f8fafc;
      border-left: 4px solid #f59e0b;
      border: 1px solid #e2e8f0;
      border-left-width: 4px;
      border-left-color: #f59e0b;
      padding: 12px 18px;
      border-radius: 6px;
      margin-bottom: 20px;
      display: flex;
      align-items: baseline;
      gap: 10px;
    }
    .subject-tag {
      font-size: 11.5px;
      font-weight: 800;
      color: #b45309;
      letter-spacing: 0.5px;
      white-space: nowrap;
    }
    .subject-content {
      font-size: 14px;
      font-weight: 600;
      color: #1e293b;
    }

    /* Intro Letter Box */
    .letter-intro-box {
      margin-bottom: 24px;
      font-size: 14px;
      color: #334155;
    }
    .salutation-line {
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 4px;
    }
    .greeting-line {
      font-weight: 600;
      color: #2563eb;
      margin-bottom: 8px;
    }
    .intro-paragraph {
      line-height: 1.6;
      color: #475569;
    }

    /* Packages Section */
    .section-title-wrap {
      margin: 28px 0 16px 0;
      border-bottom: 2px solid #f1f5f9;
      padding-bottom: 8px;
    }
    .section-heading {
      font-size: 16px;
      font-weight: 800;
      color: #0f172a;
      margin: 0;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .section-subtext {
      font-size: 12.5px;
      color: #64748b;
      margin: 3px 0 0 0;
    }
    .package-card {
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      margin-bottom: 20px;
      overflow: hidden;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
      background: #ffffff;
      transition: all 0.2s ease;
    }
    .package-card:hover {
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
    }
    .package-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
      padding: 12px 18px;
    }
    .pkg-title-area {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .pkg-index-badge {
      background: #1e3a8a;
      color: #ffffff;
      font-size: 12px;
      font-weight: 800;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .pkg-name {
      font-size: 15px;
      font-weight: 700;
      color: #0f172a;
      margin: 0;
    }
    .pkg-duration-pill {
      font-size: 12px;
      font-weight: 600;
      background: #eff6ff;
      color: #2563eb;
      padding: 4px 10px;
      border-radius: 20px;
      border: 1px solid #bfdbfe;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .package-body {
      padding: 16px 20px;
    }
    .deliverables-subtitle {
      font-size: 12px;
      font-weight: 700;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 12px;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .deliverables-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 8px;
    }
    .deliverable-item {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      font-size: 13.5px;
      color: #334155;
      line-height: 1.45;
    }
    .checkmark-icon {
      color: #10b981;
      font-size: 14px;
      margin-top: 3px;
      flex-shrink: 0;
    }
    .deliv-text {
      flex: 1;
    }
    .package-footer {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 8px;
      background: #f1f5f9;
      border-top: 1px solid #e2e8f0;
      padding: 10px 18px;
    }
    .price-lbl {
      font-size: 12.5px;
      font-weight: 600;
      color: #64748b;
    }
    .price-val {
      font-size: 16px;
      font-weight: 800;
      color: #0f172a;
    }
    .price-basis-tag {
      font-size: 12px;
      color: #64748b;
    }

    /* Summary Wrapper & Corporate Table */
    .summary-wrapper {
      margin: 32px 0 24px 0;
    }
    .summary-head {
      font-size: 16px;
      font-weight: 800;
      color: #0f172a;
      margin-bottom: 12px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .table-container {
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      overflow: hidden;
    }
    .corporate-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13.5px;
    }
    .corporate-table th {
      background: #1e3a8a;
      color: #ffffff;
      padding: 12px 16px;
      font-weight: 700;
      font-size: 12px;
      letter-spacing: 0.5px;
      text-transform: uppercase;
      border: none;
      text-align: left;
    }
    .corporate-table td {
      padding: 12px 16px;
      border-bottom: 1px solid #e2e8f0;
      color: #334155;
    }
    .corporate-table tbody tr:nth-child(even) {
      background: #f8fafc;
    }
    .tbl-duration-tag {
      font-size: 11px;
      background: #eff6ff;
      color: #2563eb;
      padding: 2px 6px;
      border-radius: 4px;
      margin-left: 8px;
      font-weight: 600;
    }
    .grand-total-row {
      background: #f1f5f9 !important;
      border-top: 2px solid #1e3a8a;
    }
    .grand-total-row td {
      padding: 14px 16px;
    }
    .total-title {
      font-size: 14px;
      color: #0f172a;
      letter-spacing: 0.5px;
    }
    .total-value {
      font-size: 18px;
      color: #1e3a8a;
    }

    /* Notes Callout */
    .notes-card {
      background: #fffbeb;
      border: 1px solid #fde68a;
      border-left: 4px solid #f59e0b;
      padding: 14px 18px;
      border-radius: 6px;
      display: flex;
      gap: 12px;
      margin: 24px 0;
    }
    .notes-icon {
      color: #d97706;
      font-size: 18px;
      margin-top: 2px;
    }
    .notes-text {
      flex: 1;
    }
    .notes-heading {
      font-size: 13px;
      font-weight: 700;
      color: #92400e;
      margin-bottom: 2px;
    }
    .notes-body {
      font-size: 13px;
      color: #78350f;
      line-height: 1.5;
    }

    /* Closing & Signatory */
    .closing-paragraph {
      margin: 24px 0 32px 0;
      font-size: 13.5px;
      line-height: 1.6;
      color: #475569;
    }
    .signatory-section {
      display: flex;
      justify-content: flex-end;
      margin-top: 20px;
    }
    .signatory-box {
      width: 280px;
      text-align: center;
      border: 1px dashed #cbd5e1;
      padding: 18px;
      border-radius: 8px;
      background: #fafafa;
    }
    .sig-comp {
      font-size: 12px;
      font-weight: 800;
      color: #1e3a8a;
      letter-spacing: 0.5px;
      text-transform: uppercase;
      margin-bottom: 12px;
    }
    .sig-space {
      height: 48px;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      margin-bottom: 8px;
    }
    .sig-placeholder-line {
      width: 80%;
      height: 1px;
      background: #cbd5e1;
    }
    .sig-name {
      font-size: 14.5px;
      font-weight: 800;
      color: #0f172a;
    }
    .sig-title {
      font-size: 12px;
      font-weight: 600;
      color: #64748b;
    }
    .sig-company {
      font-size: 11.5px;
      color: #64748b;
    }
    .sig-phone {
      font-size: 11.5px;
      color: #2563eb;
      margin-top: 4px;
    }
    .loading-state {
      text-align: center;
      padding: 60px;
      color: #64748b;
    }

    /* Version History Panel */
    .version-pill-badge {
      display: inline-flex;
      align-items: center;
      padding: 4px 10px;
      border-radius: 999px;
      background: #e7f0fd;
      color: #164dab;
      border: 1px solid #bfdbfe;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.2px;
    }
    .readonly-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border-radius: 999px;
      background: #fef3c7;
      color: #92400e;
      border: 1px solid #fde68a;
      font-size: 12px;
      font-weight: 700;
    }
    .meta-ver-tag {
      font-family: inherit;
      font-size: 11px;
      font-weight: 700;
      color: #164dab;
      margin-left: 4px;
    }
    .version-history-panel {
      background: #fbfcfe;
      border: 1px solid #d4e1f3;
      border-radius: 12px;
      padding: 14px 18px;
      margin-bottom: 18px;
      box-shadow: 0 2px 8px rgba(16, 39, 80, 0.04);
    }
    .vh-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
      flex-wrap: wrap;
      gap: 8px;
    }
    .vh-title {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 13px;
      font-weight: 700;
      color: #102750;
    }
    .vh-count {
      font-size: 11px;
      font-weight: 600;
      color: #475569;
      background: #ecf3fd;
      padding: 2px 8px;
      border-radius: 999px;
    }
    .vh-loading {
      font-size: 12px;
      color: #164dab;
      font-weight: 600;
    }
    .vh-tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .vh-tab {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 2px;
      padding: 8px 14px;
      border-radius: 9px;
      border: 1px solid #d4e1f3;
      background: #ffffff;
      color: #1e293b;
      cursor: pointer;
      transition: all 0.15s ease;
      text-align: left;
    }
    .vh-tab:hover {
      border-color: #164dab;
      background: #f0f5ff;
    }
    .vh-tab.active {
      background: #102750;
      border-color: #102750;
      color: #ffffff;
      box-shadow: 0 3px 8px rgba(16, 39, 80, 0.18);
    }
    .vh-tab.vh-tab-draft.active {
      background: #164dab;
      border-color: #164dab;
    }
    .vh-tab-label {
      font-size: 12.5px;
      font-weight: 700;
      line-height: 1.2;
    }
    .vh-tab-meta {
      font-size: 11px;
      opacity: 0.78;
    }
    .vh-readonly-banner {
      margin-top: 12px;
      padding: 10px 14px;
      border-radius: 8px;
      background: #fffbeb;
      border: 1px solid #fcd34d;
      color: #78350f;
      font-size: 12.5px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    .vh-back-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border-radius: 6px;
      border: none;
      background: #102750;
      color: #ffffff;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }
    .vh-back-btn:hover {
      background: #164dab;
    }

    @media (max-width: 900px) {
      .document-canvas {
        padding: 28px 24px;
      }
      .canvas-top-ribbon {
        margin: -28px -24px 22px -24px;
      }
      .meta-strip {
        grid-template-columns: repeat(2, 1fr);
      }
    }

    @media (max-width: 640px) {
      .detail-topbar {
        gap: 12px;
      }
      .doc-title-row {
        flex-wrap: wrap;
        gap: 8px;
      }
      .doc-number {
        font-size: 20px;
      }
      .conversion-alert {
        flex-wrap: wrap;
        padding: 12px 14px;
      }
      .alert-link {
        margin-left: 0;
      }
      .version-history-panel {
        padding: 12px;
      }
      .vh-tab {
        flex: 1 1 150px;
        min-width: 0;
      }
      .document-canvas {
        padding: 18px 14px;
      }
      .canvas-top-ribbon {
        margin: -18px -14px 16px -14px;
      }
      .doc-header {
        flex-direction: column;
        align-items: flex-start;
        gap: 12px;
      }
      .company-box {
        text-align: left;
      }
      .comp-contact {
        justify-content: flex-start;
        flex-wrap: wrap;
      }
      .meta-strip {
        grid-template-columns: 1fr;
        padding: 12px 14px;
      }
      .parties-grid {
        grid-template-columns: 1fr;
        gap: 12px;
      }
      .subject-card {
        flex-direction: column;
        gap: 4px;
        padding: 10px 14px;
      }
      .package-header {
        flex-direction: column;
        align-items: flex-start;
        gap: 8px;
        padding: 10px 14px;
      }
      .package-body {
        padding: 14px;
      }
      .package-footer {
        flex-wrap: wrap;
        justify-content: flex-start;
        padding: 10px 14px;
      }
      .table-container {
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
      }
      .corporate-table {
        min-width: 480px;
      }
      .signatory-section {
        justify-content: flex-start;
      }
    }
  `],
})
export class QuotationDetailComponent implements OnInit {
  private api = inject(ApiService);
  authService = inject(AuthService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  quotation = signal<Quotation | null>(null);
  selectedVersionId = signal<number | null>(null);
  selectedVersionSnapshot = signal<any | null>(null);
  loadingVersion = signal<boolean>(false);
  printing = signal<boolean>(false);
  private versionCache = new Map<number, any>();

  versionsChronological = computed<QuotationVersionSummary[]>(() => {
    const versions = this.quotation()?.versions || [];
    return [...versions].sort((a, b) => a.version_number - b.version_number);
  });

  latestVersion = computed<QuotationVersionSummary | null>(() => {
    const list = this.versionsChronological();
    return list.length > 0 ? list[list.length - 1] : null;
  });

  selectedVersionMeta = computed<QuotationVersionSummary | null>(() => {
    const id = this.selectedVersionId();
    if (!id) return null;
    return (this.quotation()?.versions || []).find((v) => v.id === id) || null;
  });

  isViewingHistorical = computed<boolean>(() => {
    const selId = this.selectedVersionId();
    const q = this.quotation();
    if (!q || !selId) return false;
    if (q.status === 'DRAFT') return true;
    const latest = this.latestVersion();
    return !!latest && selId !== latest.id;
  });

  displayedDoc = computed<Quotation | null>(() => {
    const base = this.quotation();
    if (!base) return null;
    const snap = this.selectedVersionSnapshot();
    return snap ? ({ ...base, ...snap } as Quotation) : base;
  });

  ngOnInit() {
    this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      if (id) {
        this.versionCache.clear();
        this.selectedVersionId.set(null);
        this.selectedVersionSnapshot.set(null);
        this.loadQuotation(Number(id));
      }
    });
  }

  loadQuotation(id: number) {
    this.api.get<any>(`/quotations/${id}`).subscribe({
      next: (res) => {
        if (res.success) {
          this.versionCache.clear();
          const data: Quotation = res.data;
          this.quotation.set(data);
          if (data.status !== 'DRAFT' && data.versions && data.versions.length > 0) {
            const latest = [...data.versions].sort((a, b) => a.version_number - b.version_number).pop()!;
            this.selectVersion(latest.id);
          } else {
            this.selectedVersionId.set(null);
            this.selectedVersionSnapshot.set(null);
          }
        }
      },
    });
  }

  selectVersion(versionId: number | null) {
    const q = this.quotation();
    if (!q) return;

    if (versionId === null) {
      this.selectedVersionId.set(null);
      this.selectedVersionSnapshot.set(null);
      return;
    }

    this.selectedVersionId.set(versionId);
    if (this.versionCache.has(versionId)) {
      this.selectedVersionSnapshot.set(this.versionCache.get(versionId));
      return;
    }

    this.loadingVersion.set(true);
    this.api.get<any>(`/quotations/${q.id}/versions/${versionId}`).subscribe({
      next: (res) => {
        this.loadingVersion.set(false);
        if (res.success && res.data?.snapshot) {
          this.versionCache.set(versionId, res.data.snapshot);
          if (this.selectedVersionId() === versionId) {
            this.selectedVersionSnapshot.set(res.data.snapshot);
          }
        }
      },
      error: () => {
        this.loadingVersion.set(false);
        alert('Failed to load quotation version snapshot.');
      },
    });
  }

  backToLatest() {
    const q = this.quotation();
    if (!q) return;
    if (q.status === 'DRAFT') {
      this.selectVersion(null);
      return;
    }
    const latest = this.latestVersion();
    this.selectVersion(latest ? latest.id : null);
  }

  issueQuotation() {
    const id = this.quotation()!.id;
    this.api.post<any>(`/quotations/${id}/issue`, {}).subscribe({
      next: () => this.loadQuotation(id),
      error: (err) => alert(err.error?.error || 'Failed to issue quotation.'),
    });
  }

  acceptQuotation() {
    const id = this.quotation()!.id;
    this.api.post<any>(`/quotations/${id}/accept`, {}).subscribe({
      next: () => this.loadQuotation(id),
      error: (err) => alert(err.error?.error || 'Failed to accept quotation.'),
    });
  }

  rejectQuotation() {
    const reason = prompt('Please specify customer rejection reason (optional):');
    const id = this.quotation()!.id;
    this.api.post<any>(`/quotations/${id}/reject`, { reason }).subscribe({
      next: () => this.loadQuotation(id),
      error: (err) => alert(err.error?.error || 'Failed to reject quotation.'),
    });
  }

  reviseQuotation() {
    const reason = prompt('Specify amendment/revision reason:');
    if (!reason) return;
    const id = this.quotation()!.id;
    this.api.post<any>(`/quotations/${id}/revise`, { reason }).subscribe({
      next: () => {
        alert('Revision created. Quotation is now in DRAFT for amendments.');
        this.router.navigate(['/quotations', id, 'edit']);
      },
      error: (err) => alert(err.error?.error || 'Failed to revise quotation.'),
    });
  }

  duplicateQuotation() {
    const id = this.quotation()!.id;
    this.api.post<any>(`/quotations/${id}/duplicate`, {}).subscribe({
      next: (res) => {
        alert('Quotation duplicated successfully as a new draft.');
        this.router.navigate(['/quotations', res.data.id, 'edit']);
      },
    });
  }

  convertToInvoice() {
    const q = this.quotation()!;
    if (q.status === 'CONVERTED' || q.invoice_id) {
      alert(`This quotation has already been converted into Invoice ${q.invoice_number || ('#' + q.invoice_id)}.`);
      if (q.invoice_id) {
        this.router.navigate(['/invoices', q.invoice_id]);
      }
      return;
    }

    this.router.navigate(['/invoices/new'], {
      queryParams: { quotation_id: q.id }
    });
  }

  downloadPdf() {
    const q = this.quotation()!;
    const verMeta = this.selectedVersionMeta();
    const urlPath = verMeta ? `/quotations/${q.id}/versions/${verMeta.id}/pdf` : `/quotations/${q.id}/pdf`;
    const verSuffix = verMeta ? `_${verMeta.version_label.replace(/\s+/g, '_')}` : '';

    this.api.getPdfBlob(urlPath).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${q.quotation_number.replace(/\|/g, '_')}${verSuffix}.pdf`;
        a.click();
        window.URL.revokeObjectURL(url);
      },
      error: () => alert('Failed to download PDF. Please try again.'),
    });
  }

  printDocument() {
    const q = this.quotation()!;
    const verMeta = this.selectedVersionMeta();
    const urlPath = verMeta
      ? `/quotations/${q.id}/versions/${verMeta.id}/preview-html`
      : `/quotations/${q.id}/preview-html`;

    this.printing.set(true);
    this.api.getPreviewHtml(urlPath).subscribe({
      next: (html) => {
        this.printing.set(false);
        const iframe = document.createElement('iframe');
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        document.body.appendChild(iframe);

        const doc = iframe.contentWindow?.document;
        if (!doc) {
          iframe.remove();
          return;
        }
        doc.open();
        doc.write(html);
        doc.close();
        setTimeout(() => {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
          setTimeout(() => iframe.remove(), 1000);
        }, 300);
      },
      error: () => {
        this.printing.set(false);
        alert('Failed to prepare document for printing.');
      },
    });
  }

  cleanPackageHeading(heading: string): string {
    return String(heading || '').replace(/^\s*(?:\d+[.)]\s*)+/, '').trim();
  }

  getDeliverableText(d: any): string {
    if (typeof d === 'string') return d;
    return d?.deliverable_text || '';
  }
}
