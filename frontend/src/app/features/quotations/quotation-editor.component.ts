import { Component, OnInit, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute, RouterModule } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ApiService } from '../../core/services/api.service';
import { Customer, ServicePackage } from '../../core/models';
import { CustomerFormModalComponent } from '../customers/customer-form-modal.component';

function numberToIndianWords(amount: number): string {
  if (isNaN(amount) || amount === 0) return 'Rupees Zero Only';
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const convertGroup = (num: number): string => {
    let s = '';
    if (num % 100 < 20) {
      s = ones[num % 100];
      num = Math.floor(num / 100);
    } else {
      s = ones[num % 10];
      num = Math.floor(num / 10);
      s = tens[num % 10] + (s ? ' ' + s : '');
      num = Math.floor(num / 10);
    }
    return num === 0 ? s : ones[num] + ' Hundred' + (s ? ' ' + s : '');
  };
  const integerPart = Math.floor(Math.abs(amount));
  const crores = Math.floor(integerPart / 10000000);
  let rem = integerPart % 10000000;
  const lakhs = Math.floor(rem / 100000);
  rem = rem % 100000;
  const thousands = Math.floor(rem / 1000);
  rem = rem % 1000;
  let result = '';
  if (crores > 0) result += convertGroup(crores) + ' Crore ';
  if (lakhs > 0) result += convertGroup(lakhs) + ' Lakh ';
  if (thousands > 0) result += convertGroup(thousands) + ' Thousand ';
  if (rem > 0) result += convertGroup(rem);
  return ('Rupees ' + (result.trim() || 'Zero') + ' Only').replace(/\s+/g, ' ');
}

@Component({
  selector: 'app-quotation-editor',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, CustomerFormModalComponent],
  template: `
    <div class="editor-page">
      <div class="editor-header">
        <div>
          <h1 class="page-title">
            {{ isEditMode() ? 'Edit Quotation Draft' : 'Create Quotation' }}
          </h1>
          <p class="page-subtitle">Build professional package or itemized quotations</p>
        </div>

        <div class="editor-actions">
          <a routerLink="/quotations" class="btn btn-secondary">
            <i class="fa fa-arrow-left"></i> Back
          </a>
          <button type="button" (click)="openLivePreview()" class="btn btn-secondary">
            <i class="fa fa-eye"></i> Live PDF Preview
          </button>
          <button type="button" (click)="saveQuotation(false)" [disabled]="saving()" class="btn btn-secondary">
            <i class="fa fa-floppy-disk"></i> Save Draft
          </button>
          <button type="button" (click)="saveQuotation(true)" [disabled]="saving()" class="btn btn-primary">
            <i class="fa fa-paper-plane"></i> Issue Quotation
          </button>
        </div>
      </div>

      <!-- Mode Selector -->
      <div class="mode-selector-card card">
        <div class="mode-info">
          <div class="mode-label">Quotation Template Mode:</div>
          <div class="mode-sub">Choose package deliverables style or line-item goods/services table</div>
        </div>
        <div class="mode-buttons">
          <button
            type="button"
            (click)="setMode('PACKAGE')"
            [class.active]="mode === 'PACKAGE'"
            class="mode-btn"
          >
            <i class="fa fa-cube"></i> Mode A: Service / Package
          </button>
          <button
            type="button"
            (click)="setMode('ITEMIZED')"
            [class.active]="mode === 'ITEMIZED'"
            class="mode-btn"
          >
            <i class="fa fa-table-list"></i> Mode B: Itemized Table
          </button>
        </div>
      </div>

      <div class="editor-grid">
        <!-- Main Form Left Column -->
        <div class="editor-main">
          <!-- 1. Customer & Header Details Card -->
          <div class="card">
            <div class="card-header">
              <h2 class="card-title">1. Document & Customer Information</h2>
              <button type="button" (click)="openNewCustomerModal()" class="btn btn-secondary btn-sm">
                <i class="fa fa-plus"></i> New Customer
              </button>
            </div>

            <div class="form-grid-3">
              <div class="form-group">
                <label class="form-label">Customer *</label>
                <div class="cust-search-box">
                  <input
                    type="text"
                    [(ngModel)]="customerSearchText"
                    (focus)="customerDropdownOpen.set(true)"
                    (input)="onCustomerSearchInput()"
                    (blur)="closeCustomerDropdownDelayed()"
                    class="form-control"
                    placeholder="Type customer name or code..."
                    autocomplete="off"
                  />
                  @if (customerDropdownOpen() && filteredCustomers().length > 0) {
                    <div class="cust-suggestions-menu">
                      @for (c of filteredCustomers(); track c.id) {
                        <button type="button" class="cust-suggestion-item" (mousedown)="selectCustomerFromSuggestion(c)">
                          <span class="cust-sug-name">{{ c.name }}</span>
                          <span class="cust-sug-meta">{{ c.customer_code }} · {{ c.city || c.state || 'India' }}</span>
                        </button>
                      }
                    </div>
                  }
                </div>
              </div>

              <div class="form-group">
                <label class="form-label">Document Date</label>
                <input type="date" [(ngModel)]="documentDate" (change)="onDateChange()" class="form-control" />
              </div>

              <div class="form-group">
                <label class="form-label">Customer-Facing Date</label>
                <input type="text" [(ngModel)]="customerFacingDate" class="form-control" placeholder="e.g. 23 October 2026" />
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Customer Address Snapshot</label>
              <input type="text" [(ngModel)]="customerAddress" class="form-control" placeholder="Customer address snapshot" />
            </div>

            <div class="form-grid-2">
              <div class="form-group">
                <label class="form-label">Customer Email</label>
                <input
                  type="email"
                  [(ngModel)]="customerEmail"
                  class="form-control"
                  placeholder="Auto-fetched from selected customer"
                />
              </div>

              <div class="form-group">
                <label class="form-label">Subject Line *</label>
                <input
                  type="text"
                  [(ngModel)]="subject"
                  class="form-control"
                  placeholder="e.g. Website Development & Maintenance or Quotation for Services"
                />
              </div>
            </div>

            <div class="form-grid-2">
              <div class="form-group">
                <label class="form-label">Salutation</label>
                <input type="text" [(ngModel)]="salutation" class="form-control" placeholder="Dear Sir," />
              </div>

              <div class="form-group">
                <label class="form-label">Company Greeting</label>
                <input type="text" [(ngModel)]="greeting" class="form-control" placeholder="Greetings from Sedna Technologies!" />
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Introductory Text</label>
              <textarea
                [(ngModel)]="introductoryText"
                rows="2"
                class="form-control"
                placeholder="e.g. We are pleased to submit our quotation for your review..."
              ></textarea>
            </div>
          </div>

          <!-- 2. Package Mode Deliverables Sections (Mode A) -->
          @if (mode === 'PACKAGE') {
            <div class="card">
              <div class="card-header">
                <div>
                  <h2 class="card-title">2. Service Packages & Deliverables</h2>
                  <p class="section-desc">Numbered sections with deliverables and pricing</p>
                </div>
                <div class="package-actions">
                  <button type="button" (click)="openCatalogModal()" class="btn btn-accent btn-sm">
                    <i class="fa fa-boxes-stacked"></i> Add from Catalog
                  </button>
                  <button type="button" (click)="addEmptyPackage()" class="btn btn-secondary btn-sm">
                    <i class="fa fa-plus"></i> Add Custom Package
                  </button>
                </div>
              </div>

              @if (packages.length === 0) {
                <div class="empty-state-box">
                  <i class="fa fa-box-open empty-state-icon"></i>
                  <p>No service packages added yet.</p>
                  <div class="empty-state-actions">
                    <button type="button" (click)="openCatalogModal()" class="btn btn-accent btn-sm">
                      <i class="fa fa-boxes-stacked"></i> Add from Catalog
                    </button>
                    <button type="button" (click)="addEmptyPackage()" class="btn btn-secondary btn-sm">
                      <i class="fa fa-plus"></i> Add Custom Package
                    </button>
                  </div>
                </div>
              }

              @for (pkg of packages; track $index; let pkgIdx = $index) {
                <div class="package-editor-card">
                  <div class="pkg-header">
                    <div class="pkg-num-title">
                      <span class="pkg-badge">{{ pkgIdx + 1 }}</span>
                      <input
                        type="text"
                        [(ngModel)]="pkg.heading"
                        class="form-control pkg-title-input"
                        placeholder="Package Heading (e.g. Website Development Package)"
                      />
                    </div>
                    <button type="button" (click)="removePackage(pkgIdx)" class="btn btn-danger btn-sm" title="Remove Package">
                      <i class="fa fa-trash"></i>
                    </button>
                  </div>

                  <div class="form-grid-3 pkg-meta-row">
                    <div class="form-group">
                      <label class="form-label">Duration</label>
                      <input type="text" [(ngModel)]="pkg.duration" class="form-control" placeholder="e.g. 1 Year, 3 Months" />
                    </div>

                    <div class="form-group">
                      <label class="form-label">Package Price (₹) *</label>
                      <input
                        type="number"
                        [(ngModel)]="pkg.package_price"
                        (ngModelChange)="recalculate()"
                        class="form-control font-bold"
                        placeholder="0"
                      />
                    </div>

                    <div class="form-group">
                      <label class="form-label">Price Basis</label>
                      <input type="text" [(ngModel)]="pkg.price_basis" class="form-control" placeholder="per year, for 3 months, fixed" />
                    </div>
                  </div>

                  <!-- Deliverable Bullets -->
                  <div class="deliverables-box">
                    <div class="deliv-header">
                      <label class="form-label mb-0">Services Included (Deliverable Bullets):</label>
                      <button type="button" (click)="addDeliverable(pkgIdx)" class="btn btn-secondary btn-xs">
                        <i class="fa fa-plus"></i> Add Bullet
                      </button>
                    </div>

                    <div class="bullets-list">
                      @for (bullet of pkg.deliverables; track $index; let bIdx = $index) {
                        <div class="bullet-row">
                          <i class="fa fa-circle bullet-dot"></i>
                          <input
                            type="text"
                            [(ngModel)]="pkg.deliverables[bIdx]"
                            class="form-control bullet-input"
                            placeholder="Deliverable description"
                          />
                          <button type="button" (click)="removeDeliverable(pkgIdx, bIdx)" class="btn-del-bullet">
                            <i class="fa fa-xmark"></i>
                          </button>
                        </div>
                      }
                      @if (!pkg.deliverables || pkg.deliverables.length === 0) {
                        <div class="empty-bullets-prompt" style="font-size: 12px; color: var(--text-secondary); padding: 6px 0;">
                          No deliverables added. Click <strong>+ Add Bullet</strong> to include deliverables.
                        </div>
                      }
                    </div>
                  </div>

                  <!-- Single Package Description Box -->
                  <div class="pkg-description-box">
                    <label class="form-label">Description</label>
                    <textarea
                      [(ngModel)]="pkg.description"
                      rows="2"
                      class="form-control"
                      placeholder="Enter package description or additional details..."
                    ></textarea>
                  </div>
                </div>
              }
            </div>
          }

          <!-- 3. Itemized Mode Table (Mode B) -->
          @if (mode === 'ITEMIZED') {
            <div class="card">
              <div class="card-header">
                <h2 class="card-title">2. Line Items (Goods / Services)</h2>
                <button type="button" (click)="addItemRow()" class="btn btn-secondary btn-sm">
                  <i class="fa fa-plus"></i> Add Item
                </button>
              </div>

              @if (items.length === 0) {
                <div class="empty-state-box">
                  <i class="fa fa-table-list empty-state-icon"></i>
                  <p>No line items added yet.</p>
                  <div class="empty-state-actions">
                    <button type="button" (click)="addItemRow()" class="btn btn-secondary btn-sm">
                      <i class="fa fa-plus"></i> Add First Item
                    </button>
                  </div>
                </div>
              } @else {
                <div class="table-responsive">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th style="width: 35%;">Description</th>
                        <th style="width: 12%;">HSN/SAC</th>
                        <th style="width: 10%;">Qty</th>
                        <th style="width: 15%;">Unit Price (₹)</th>
                        <th style="width: 12%;">Tax %</th>
                        <th style="width: 16%;">Total (₹)</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (it of items; track $index; let itIdx = $index) {
                        <tr>
                          <td>
                            <input type="text" [(ngModel)]="it.description" class="form-control" placeholder="Item description" />
                          </td>
                          <td>
                            <input type="text" [(ngModel)]="it.hsn_sac" class="form-control" placeholder="HSN/SAC" />
                          </td>
                          <td>
                            <input type="number" [(ngModel)]="it.quantity" (ngModelChange)="recalculate()" class="form-control" />
                          </td>
                          <td>
                            <input type="number" [(ngModel)]="it.unit_price" (ngModelChange)="recalculate()" class="form-control" />
                          </td>
                          <td>
                            <input type="number" [(ngModel)]="it.tax_rate" (ngModelChange)="recalculate()" class="form-control" />
                          </td>
                          <td>
                            <strong>₹{{ ((it.quantity * it.unit_price) * (1 + (it.tax_rate || 0)/100)) | number:'1.0-0' }}</strong>
                          </td>
                          <td>
                            <button type="button" (click)="removeItemRow(itIdx)" class="btn-del-bullet">
                              <i class="fa fa-trash"></i>
                            </button>
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </div>
          }

          <!-- 4. Notes, Terms & Signatory Card -->
          <div class="card">
            <div class="card-header">
              <h2 class="card-title">3. Notes, Terms & Signatory</h2>
            </div>

            <div class="form-group">
              <label class="form-label">Note (GST Disclaimer & external caveats)</label>
              <textarea
                [(ngModel)]="notes"
                rows="2"
                class="form-control"
                placeholder="e.g. GST, if applicable, will be charged extra. Terms & conditions apply."
              ></textarea>
            </div>

            <div class="form-group">
              <label class="form-label">Closing Paragraph</label>
              <textarea
                [(ngModel)]="closingText"
                rows="2"
                class="form-control"
                placeholder="e.g. Thank you for considering us. We look forward to working with you."
              ></textarea>
            </div>

            <div class="form-grid-3">
              <div class="form-group">
                <label class="form-label">Signatory Name</label>
                <input type="text" [(ngModel)]="signatoryName" class="form-control" placeholder="Ashish Yadav" />
              </div>
              <div class="form-group">
                <label class="form-label">Signatory Company</label>
                <input type="text" [(ngModel)]="signatoryCompany" class="form-control" placeholder="Sedna Technologies" />
              </div>
              <div class="form-group">
                <label class="form-label">Contact Mobile</label>
                <input type="text" [(ngModel)]="signatoryPhone" class="form-control" placeholder="9421830074" />
              </div>
            </div>
          </div>
        </div>

        <!-- Right Column Live Price Summary & Actions -->
        <div class="editor-sidebar">
          <div class="card summary-sticky-card">
            <h3 class="card-title mb-3">
              <i class="fa fa-calculator text-accent"></i> Price Summary
            </h3>

            @if (mode === 'PACKAGE') {
              <div class="package-summary-list">
                @for (pkg of packages; track $index) {
                  <div class="summary-line">
                    <span class="line-desc">{{ pkg.heading || 'Package' }}</span>
                    <span class="line-amt">₹{{ (pkg.package_price || 0) | number:'1.0-0' }}</span>
                  </div>
                }
                @if (packages.length === 0) {
                  <div style="font-size: 12px; color: var(--text-secondary); text-align: center; padding: 8px 0;">
                    No packages added
                  </div>
                }
              </div>
            }

            <div class="summary-totals-box">
              <div class="summary-line">
                <span>Subtotal:</span>
                <span>₹{{ calculatedSubtotal() | number:'1.0-0' }}</span>
              </div>
              <div class="summary-line grand-total-line">
                <span>Total Package Value:</span>
                <span class="total-amt">₹{{ calculatedTotal() | number:'1.0-0' }}/-</span>
              </div>
            </div>

            <div class="words-preview">
              <div class="words-label">Amount in Words:</div>
              <div class="words-text">{{ amountInWords() }}</div>
            </div>

            <div class="sidebar-actions mt-4">
              <button
                type="button"
                (click)="saveQuotation(false)"
                [disabled]="saving()"
                class="btn btn-secondary btn-block"
              >
                <i class="fa fa-floppy-disk"></i> Save as Draft
              </button>
              <button
                type="button"
                (click)="saveQuotation(true)"
                [disabled]="saving()"
                class="btn btn-primary btn-block"
              >
                <i class="fa fa-paper-plane"></i> Issue Quotation
              </button>
              <button
                type="button"
                (click)="openLivePreview()"
                class="btn btn-accent btn-block"
              >
                <i class="fa fa-eye"></i> Instant PDF Preview
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Catalog Package Picker Modal -->
      @if (catalogModalOpen()) {
        <div class="modal-overlay" (click)="closeCatalogModal()">
          <div class="modal-dialog modal-dialog-catalog" (click)="$event.stopPropagation()">
            <div class="modal-header catalog-modal-header">
              <div class="cat-hdr-info">
                <div class="cat-hdr-icon">
                  <i class="fa fa-boxes-stacked"></i>
                </div>
                <div>
                  <h3 class="modal-title">Select Packages from Catalog</h3>
                  <p class="cat-hdr-subtitle">Pick pre-configured commercial packages to populate deliverables & pricing</p>
                </div>
              </div>

              <div class="cat-hdr-controls">
                <div class="cat-search-box">
                  <i class="fa fa-search cat-search-icon"></i>
                  <input
                    type="text"
                    [ngModel]="catalogSearch()"
                    (ngModelChange)="catalogSearch.set($event)"
                    placeholder="Search package name, deliverables..."
                    class="cat-search-input"
                  />
                  @if (catalogSearch()) {
                    <button type="button" class="cat-search-clear" (click)="catalogSearch.set('')">&times;</button>
                  }
                </div>
                <span class="cat-badge-count">{{ filteredCatalogPackages().length }} Available</span>
                <button type="button" (click)="closeCatalogModal()" class="close-btn" title="Close">&times;</button>
              </div>
            </div>

            <div class="modal-body catalog-modal-body">
              <div class="catalog-cards-grid">
                @for (cp of filteredCatalogPackages(); track cp.id) {
                  <div class="pkg-catalog-card">
                    <div class="pkg-card-top">
                      <div class="pkg-pills-row">
                        <span class="pkg-pill-code">
                          <i class="fa fa-layer-group"></i> {{ cp.code || ('PKG-0' + cp.id) }}
                        </span>
                        <span class="pkg-pill-duration">
                          <i class="fa fa-clock"></i> {{ cp.duration }}
                        </span>
                      </div>

                      <h4 class="pkg-card-title">{{ cp.title }}</h4>

                      @if (cp.description) {
                        <p class="pkg-card-desc">{{ cp.description }}</p>
                      }

                      <div class="pkg-price-banner">
                        <div class="price-left">
                          <span class="curr-sym">₹</span>
                          <span class="curr-val">{{ cp.price | number:'1.0-0' }}</span>
                        </div>
                        <span class="price-basis-tag">{{ cp.price_basis }}</span>
                      </div>

                      <div class="pkg-deliverables-section">
                        <div class="del-sec-title">
                          <i class="fa fa-list-check"></i>
                          <span>SERVICES & DELIVERABLES INCLUDED ({{ cp.deliverables?.length || 0 }})</span>
                        </div>
                        <ul class="pkg-del-list">
                          @for (d of cp.deliverables; track $index) {
                            <li class="pkg-del-item">
                              <span class="del-check-bullet"><i class="fa fa-check"></i></span>
                              <span class="del-name">{{ d.deliverable_text || d }}</span>
                            </li>
                          }
                        </ul>
                      </div>
                    </div>

                    <div class="pkg-card-action">
                      <button type="button" (click)="importPackageFromCatalog(cp)" class="btn-insert-catalog-pkg">
                        <i class="fa fa-plus-circle"></i> Insert into Quotation
                      </button>
                    </div>
                  </div>
                } @empty {
                  <div class="cat-empty-search">
                    <i class="fa fa-magnifying-glass empty-search-icon"></i>
                    <h4>No matching service packages found</h4>
                    <p>Try searching with another keyword or clear the search filter.</p>
                    <button type="button" (click)="catalogSearch.set('')" class="btn btn-secondary btn-sm mt-2">
                      Clear Search Filter
                    </button>
                  </div>
                }
              </div>
            </div>

            <div class="modal-footer catalog-modal-footer">
              <div class="cat-footer-hint">
                <i class="fa fa-circle-info"></i>
                <span>Inserted packages can be freely customized (deliverables, durations, and rates) inside the editor.</span>
              </div>
              <button (click)="closeCatalogModal()" class="btn btn-secondary btn-sm">Close</button>
            </div>
          </div>
        </div>
      }

      <!-- PDF Preview Modal -->
      @if (previewModalOpen()) {
        <div class="modal-overlay" (click)="closePreview()">
          <div class="modal-dialog modal-dialog-lg" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3 class="modal-title">
                <i class="fa fa-file-pdf text-danger"></i> PDF Document Preview
              </h3>
              <button type="button" (click)="closePreview()" class="close-btn">&times;</button>
            </div>
            <div class="modal-body p-0">
              @if (previewLoading()) {
                <div class="preview-loading">
                  <i class="fa fa-spinner fa-spin fa-2x"></i>
                  <p>Rendering document...</p>
                </div>
              } @else if (previewSafeUrl()) {
                <iframe [src]="previewSafeUrl()" class="preview-iframe"></iframe>
              }
            </div>
            <div class="modal-footer">
              <button (click)="closePreview()" class="btn btn-secondary btn-sm">Close Preview</button>
            </div>
          </div>
        </div>
      }

      <!-- Add New Customer Form Modal -->
      <app-customer-form-modal
        [open]="newCustomerModalOpen()"
        [existingCustomers]="customers()"
        (closed)="closeNewCustomerModal()"
        (saved)="onCustomerCreated($event)"
      />
    </div>
  `,
  styles: [`
    .editor-page {
      max-width: 1400px;
      margin: 0 auto;
    }
    .editor-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 20px;
      flex-wrap: wrap;
      gap: 16px;
    }
    .page-title {
      font-size: 24px;
      font-weight: 700;
      color: var(--primary-navy);
    }
    .page-subtitle {
      font-size: 13px;
      color: var(--text-secondary);
      margin-top: 2px;
    }
    .editor-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }
    .mode-selector-card {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 14px 20px;
      margin-bottom: 20px;
      flex-wrap: wrap;
      gap: 12px;
      background: #ffffff;
      border: 1px solid var(--border-color);
    }
    .mode-label {
      font-size: 13px;
      font-weight: 700;
      color: var(--primary-navy);
    }
    .mode-sub {
      font-size: 12px;
      color: var(--text-secondary);
    }
    .empty-state-box {
      text-align: center;
      padding: 36px 20px;
      color: var(--text-secondary);
      background: #f8fafc;
      border: 1px dashed var(--border-color);
      border-radius: var(--radius-md);
      margin-top: 10px;
    }
    .empty-state-box > i,
    .empty-state-icon {
      font-size: 34px !important;
      margin-bottom: 12px !important;
      opacity: 0.45 !important;
      display: inline-block !important;
      color: #94a3b8;
    }
    .empty-state-box p {
      font-size: 14px;
      margin-bottom: 16px;
      color: #64748b;
    }
    .package-actions {
      display: inline-flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
    }
    .empty-state-actions {
      display: inline-flex;
      gap: 12px;
      justify-content: center;
      align-items: center;
      flex-wrap: wrap;
    }
    .package-actions .btn,
    .empty-state-actions .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      font-size: 13px;
      font-weight: 600;
      line-height: 1;
      height: 38px;
      padding: 0 16px;
      border-radius: 8px;
      white-space: nowrap;
      vertical-align: middle;
    }
    .package-actions .btn i,
    .empty-state-actions .btn i {
      font-size: 13px !important;
      margin: 0 !important;
      opacity: 1 !important;
      display: inline-block !important;
      line-height: 1 !important;
      vertical-align: middle;
    }
    .mode-buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .mode-btn {
      padding: 8px 16px;
      font-size: 13px;
      font-weight: 600;
      border: 1px solid var(--border-color);
      background: #f8fafc;
      color: var(--text-secondary);
      border-radius: var(--radius-md);
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      transition: all 0.15s;
    }
    @media (max-width: 640px) {
      .mode-buttons {
        width: 100%;
      }
      .mode-btn {
        flex: 1 1 150px;
        justify-content: center;
      }
      .pkg-header {
        flex-wrap: wrap;
      }
    }
    .mode-btn.active {
      background: var(--primary-navy);
      color: #fff;
      border-color: var(--primary-navy);
      box-shadow: var(--shadow-sm);
    }
    .editor-grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 290px;
      gap: 18px;
      align-items: start;
      width: 100%;
    }
    .editor-main {
      min-width: 0;
      width: 100%;
    }
    .editor-sidebar {
      min-width: 0;
      width: 100%;
    }
    @media (max-width: 1180px) {
      .editor-grid {
        grid-template-columns: 1fr;
      }
      .summary-sticky {
        position: static;
      }
    }
    .form-grid-3 {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 14px;
    }
    .form-grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
    }
    @media (max-width: 768px) {
      .form-grid-3, .form-grid-2 {
        grid-template-columns: 1fr;
      }
    }
    .package-editor-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: var(--radius-md);
      padding: 16px;
      margin-bottom: 16px;
    }
    .pkg-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 12px;
    }
    .pkg-num-title {
      display: flex;
      align-items: center;
      gap: 10px;
      flex: 1;
    }
    .pkg-badge {
      width: 26px;
      height: 26px;
      border-radius: 50%;
      background: var(--primary-navy);
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      font-weight: 700;
    }
    .pkg-title-input {
      font-weight: 600;
      font-size: 14px;
      color: var(--primary-navy);
    }
    .deliverables-box {
      margin-top: 12px;
      border-top: 1px dashed #cbd5e1;
      padding-top: 10px;
    }
    .pkg-description-box {
      margin-top: 12px;
      border-top: 1px dashed #cbd5e1;
      padding-top: 12px;
    }
    .pkg-description-box textarea.form-control {
      min-height: 68px;
      font-size: 13px;
      background: #ffffff;
    }
    .deliv-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
    }
    .btn-xs {
      padding: 2px 8px;
      font-size: 11px;
    }
    .bullet-row {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 6px;
    }
    .bullet-dot {
      font-size: 6px;
      color: var(--accent-gold);
    }
    .bullet-input {
      font-size: 13px;
      padding: 6px 10px;
    }
    .btn-del-bullet {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: rgba(248, 250, 252, 0.95);
      border: 1px solid rgba(226, 232, 240, 0.85);
      color: #94a3b8;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      transition: all 0.28s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .btn-del-bullet:hover {
      background: linear-gradient(135deg, #7c3aed 0%, #ef4444 100%) !important;
      color: #ffffff !important;
      border-color: transparent !important;
      box-shadow: 0 8px 22px -2px rgba(124, 58, 237, 0.45) !important;
      transform: translateY(-2px) scale(1.12);
    }
    .summary-sticky-card {
      position: sticky;
      top: 80px;
    }
    .package-summary-list {
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 10px;
      margin-bottom: 10px;
    }
    .summary-line {
      display: flex;
      justify-content: space-between;
      font-size: 13px;
      margin-bottom: 6px;
      color: var(--text-secondary);
    }
    .grand-total-line {
      font-size: 15px;
      font-weight: 700;
      color: var(--primary-navy);
      margin-top: 10px;
      padding-top: 8px;
      border-top: 2px solid var(--primary-navy);
    }
    .total-amt {
      color: var(--primary-navy);
      font-size: 17px;
    }
    .words-preview {
      background: #f1f5f9;
      border-radius: var(--radius-sm);
      padding: 8px 10px;
      margin-top: 12px;
    }
    .words-label {
      font-size: 10px;
      text-transform: uppercase;
      font-weight: 700;
      color: var(--text-muted);
    }
    .words-text {
      font-size: 12px;
      font-weight: 600;
      color: var(--primary-navy);
      margin-top: 2px;
    }
    .btn-block {
      width: 100%;
      margin-bottom: 8px;
    }
    /* Catalog Modal Dialog & Grid */
    .modal-dialog-catalog {
      max-width: 1120px;
      width: 95%;
      max-height: 88vh;
      border-radius: 20px;
      box-shadow: 0 25px 65px -15px rgba(15, 23, 42, 0.25);
      border: 1px solid rgba(226, 232, 240, 0.95);
      background: #ffffff;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .catalog-modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 16px 24px;
      background: #ffffff;
      border-bottom: 1px solid #f1f5f9;
      gap: 16px;
      flex-wrap: wrap;
    }

    .cat-hdr-info {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .cat-hdr-icon {
      width: 40px;
      height: 40px;
      border-radius: 10px;
      background: #E7F0FD;
      color: #164DAB;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
      border: 1px solid #D4E1F3;
      flex-shrink: 0;
    }

    .cat-hdr-subtitle {
      font-size: 12.5px;
      color: #64748b;
      margin: 2px 0 0;
      line-height: 1.4;
    }

    .cat-hdr-controls {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
    }

    .cat-search-box {
      position: relative;
      display: flex;
      align-items: center;
      width: 260px;
      max-width: 100%;
    }

    .cat-search-icon {
      position: absolute;
      left: 11px;
      font-size: 12px;
      color: #94a3b8;
      pointer-events: none;
    }

    .cat-search-input {
      width: 100%;
      padding: 7px 28px 7px 32px;
      font-size: 12.5px;
      border-radius: 20px;
      border: 1.5px solid #e2e8f0;
      background: #f8fafc;
      outline: none;
      transition: all 0.2s ease;
    }

    .cat-search-input:focus {
      border-color: #2368C9;
      background: #ffffff;
      box-shadow: 0 0 0 3px rgba(35, 104, 201, 0.15);
    }

    .cat-search-clear {
      position: absolute;
      right: 10px;
      background: none;
      border: none;
      font-size: 16px;
      color: #94a3b8;
      cursor: pointer;
      padding: 0;
      line-height: 1;
    }

    .cat-search-clear:hover { color: #0f172a; }

    .cat-badge-count {
      font-size: 11.5px;
      font-weight: 700;
      color: #164DAB;
      background: #E7F0FD;
      padding: 4px 10px;
      border-radius: 20px;
      white-space: nowrap;
      border: 1px solid #D4E1F3;
    }

    .catalog-modal-body {
      padding: 22px 24px;
      background: #f8fafc;
      overflow-y: auto;
      max-height: calc(88vh - 135px);
    }

    .catalog-cards-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
      gap: 18px;
      align-items: stretch;
    }

    @media (max-width: 720px) {
      .catalog-cards-grid { grid-template-columns: 1fr; }
      .cat-search-box { width: 100%; }
    }

    .pkg-catalog-card {
      background: #ffffff;
      border: 1.5px solid rgba(226, 232, 240, 0.95);
      border-radius: 16px;
      padding: 18px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
      box-shadow: 0 2px 8px rgba(15, 23, 42, 0.03);
    }

    .pkg-catalog-card:hover {
      transform: translateY(-4px);
      box-shadow: 0 14px 28px -6px rgba(16, 39, 80, 0.09);
      border-color: #2368C9;
    }

    .pkg-pills-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
      gap: 8px;
    }

    .pkg-pill-code {
      font-family: var(--font-mono, monospace);
      font-size: 11px;
      font-weight: 700;
      color: #1e3a5f;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      padding: 3px 8px;
      border-radius: 6px;
      letter-spacing: 0.3px;
    }

    .pkg-pill-duration {
      font-size: 11.5px;
      font-weight: 600;
      color: #475569;
      background: #f1f5f9;
      border: 1px solid #e2e8f0;
      padding: 3px 8px;
      border-radius: 6px;
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }

    .pkg-card-title {
      font-size: 15.5px;
      font-weight: 700;
      color: #0d2238;
      line-height: 1.35;
      margin: 0 0 6px;
      min-height: 42px;
    }

    .pkg-card-desc {
      font-size: 12px;
      color: #64748b;
      line-height: 1.45;
      margin: 0 0 12px;
      font-style: italic;
    }

    .pkg-price-banner {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      background: #f8fafc;
      border: 1px solid #edf2f7;
      padding: 8px 12px;
      border-radius: 10px;
      margin-bottom: 14px;
    }

    .price-left {
      display: flex;
      align-items: baseline;
      gap: 2px;
    }

    .curr-sym {
      font-size: 15px;
      font-weight: 700;
      color: #059669;
    }

    .curr-val {
      font-size: 21px;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.02em;
    }

    .price-basis-tag {
      font-size: 11px;
      font-weight: 600;
      color: #64748b;
      background: #ffffff;
      padding: 3px 8px;
      border-radius: 6px;
      border: 1px solid #e2e8f0;
    }

    .pkg-deliverables-section {
      border-top: 1px dashed #e2e8f0;
      padding-top: 12px;
      margin-bottom: 16px;
      flex: 1;
    }

    .del-sec-title {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 10.5px;
      font-weight: 800;
      color: #64748b;
      letter-spacing: 0.6px;
      margin-bottom: 10px;
    }

    .pkg-del-list {
      list-style: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .pkg-del-item {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      font-size: 12px;
      color: #334155;
      line-height: 1.4;
    }

    .del-check-bullet {
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: rgba(16, 185, 129, 0.12);
      color: #059669;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 8.5px;
      margin-top: 2px;
      flex-shrink: 0;
    }

    .del-name {
      flex: 1;
      word-break: break-word;
    }

    .pkg-card-action {
      margin-top: auto;
    }

    .btn-insert-catalog-pkg {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 10px 16px;
      background: linear-gradient(135deg, #2368C9 0%, #164DAB 100%);
      color: #ffffff;
      border: none;
      border-radius: 10px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
      box-shadow: 0 3px 12px rgba(22, 77, 171, 0.25);
    }

    .btn-insert-catalog-pkg:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 18px rgba(22, 77, 171, 0.38);
      background: linear-gradient(135deg, #164DAB 0%, #061A43 100%);
    }

    .cat-empty-search {
      grid-column: 1 / -1;
      padding: 48px 24px;
      text-align: center;
      background: #ffffff;
      border-radius: 16px;
      border: 1px dashed #cbd5e1;
    }

    .empty-search-icon {
      font-size: 32px;
      color: #94a3b8;
      margin-bottom: 12px;
    }

    .cat-empty-search h4 {
      font-size: 16px;
      color: #0f172a;
      margin: 0 0 6px;
    }

    .cat-empty-search p {
      font-size: 13px;
      color: #64748b;
      margin: 0;
    }

    .catalog-modal-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 14px 24px;
      background: #ffffff;
      border-top: 1px solid #f1f5f9;
      gap: 16px;
    }

    .cat-footer-hint {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      color: #64748b;
    }
    .preview-iframe {
      width: 100%;
      height: 75vh;
      border: none;
    }
    .preview-loading {
      height: 300px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      color: #64748b;
    }
    .close-btn {
      font-size: 22px;
      border: none;
      background: transparent;
      cursor: pointer;
      color: #94a3b8;
    }
    .close-btn:hover { color: #0f172a; }
    .cust-search-box { position: relative; }
    .cust-suggestions-menu {
      position: absolute;
      top: 100%;
      left: 0;
      right: 0;
      z-index: 60;
      max-height: 240px;
      overflow-y: auto;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      box-shadow: 0 10px 25px rgba(15, 23, 42, 0.14);
      margin-top: 4px;
    }
    .cust-suggestion-item {
      width: 100%;
      text-align: left;
      background: none;
      border: none;
      border-bottom: 1px solid #f1f5f9;
      padding: 8px 12px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .cust-suggestion-item:hover { background: #f1f5f9; }
    .cust-sug-name { font-weight: 600; color: #0f172a; font-size: 13px; }
    .cust-sug-meta { font-size: 11px; color: #64748b; }
  `],
})
export class QuotationEditorComponent implements OnInit {
  private api = inject(ApiService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private sanitizer = inject(DomSanitizer);

  isEditMode = signal(false);
  quotationId = signal<number | null>(null);
  saving = signal(false);

  customers = signal<Customer[]>([]);
  catalogPackages = signal<ServicePackage[]>([]);
  catalogSearch = signal('');

  filteredCatalogPackages = computed(() => {
    const term = this.catalogSearch().toLowerCase().trim();
    const pkgs = this.catalogPackages();
    if (!term) return pkgs;
    return pkgs.filter(p =>
      (p.title || '').toLowerCase().includes(term) ||
      (p.description || '').toLowerCase().includes(term) ||
      (p.duration || '').toLowerCase().includes(term) ||
      (p.code || '').toLowerCase().includes(term) ||
      (p.deliverables || []).some((d: any) =>
        (typeof d === 'string' ? d : (d.deliverable_text || '')).toLowerCase().includes(term)
      )
    );
  });

  mode: 'PACKAGE' | 'ITEMIZED' = 'PACKAGE';
  customerId: number | null = null;
  customerSearchText = '';
  customerDropdownOpen = signal(false);
  customerAddress = '';
  customerEmail = '';
  documentDate = new Date().toISOString().split('T')[0];
  customerFacingDate = '';
  quotationTitle = 'QUOTATION';
  subject = '';
  salutation = 'Dear Sir,';
  greeting = 'Greetings from Sedna Technologies!';
  introductoryText = '';
  notes = '';
  closingText = '';
  signatoryName = 'Ashish Yadav';
  signatoryCompany = 'Sedna Technologies';
  signatoryPhone = '9421830074';

  // Mode A: Packages
  packages: any[] = [];

  // Mode B: Items
  items: any[] = [];

  calculatedSubtotal = signal(0);
  calculatedTotal = signal(0);
  amountInWords = signal('Rupees Zero Only');

  // Modals
  catalogModalOpen = signal(false);
  newCustomerModalOpen = signal(false);
  previewModalOpen = signal(false);
  previewLoading = signal(false);
  previewSafeUrl = signal<SafeResourceUrl | null>(null);
  private currentBlobUrl: string | null = null;

  ngOnInit() {
    this.initDefaultDate();
    this.loadCustomers();
    this.loadCatalog();

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.isEditMode.set(true);
      this.quotationId.set(Number(id));
      this.loadExistingQuotation(Number(id));
    } else {
      // New quotation starts completely blank
      this.packages = [];
      this.items = [];
      this.recalculate();
    }
  }

  initDefaultDate() {
    const d = new Date();
    const months = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ];
    this.customerFacingDate = `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  }

  loadCustomers() {
    this.api.get<any>('/customers', { limit: 500 }).subscribe({
      next: (res) => {
        if (res.success) {
          this.customers.set(res.data);
          if (this.customerId) {
            const cust = res.data.find((c: any) => c.id === this.customerId);
            if (cust) {
              this.customerSearchText = cust.name;
              if (!this.customerEmail) this.customerEmail = cust.email || '';
            }
          }
        }
      },
    });
  }

  loadCatalog() {
    this.api.get<any>('/catalog/packages').subscribe({
      next: (res) => {
        if (res.success) {
          this.catalogPackages.set(res.data);
        }
      },
    });
  }

  loadExistingQuotation(id: number) {
    this.api.get<any>(`/quotations/${id}`).subscribe({
      next: (res) => {
        if (res.success && res.data) {
          const q = res.data;
          this.mode = q.mode;
          this.customerId = q.customer_id;
          this.customerSearchText = q.customer_name || '';
          this.customerAddress = q.customer_address || '';
          this.customerEmail = q.customer_email || '';
          if (typeof q.document_date === 'string' && q.document_date.includes('T')) {
            const d = new Date(q.document_date);
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            this.documentDate = `${y}-${m}-${day}`;
          } else {
            this.documentDate = q.document_date;
          }
          this.customerFacingDate = q.customer_facing_date || '';
          this.quotationTitle = q.quotation_title || 'QUOTATION';
          this.subject = q.subject;
          this.salutation = q.salutation || 'Dear Sir,';
          this.greeting = q.greeting || 'Greetings from Sedna Technologies!';
          this.introductoryText = q.introductory_text || '';
          this.notes = q.notes || '';
          this.closingText = q.closing_text || '';
          this.signatoryName = q.signatory_name || 'Ashish Yadav';
          this.signatoryCompany = q.signatory_company || 'Sedna Technologies';
          this.signatoryPhone = q.signatory_phone || '9421830074';

          if (q.mode === 'PACKAGE' && q.packages) {
            this.packages = q.packages.map((p: any) => ({
              heading: this.stripLeadingSeq(p.heading),
              description: p.description || '',
              duration: p.duration,
              duration_unit: p.duration_unit,
              package_price: Number(p.package_price),
              price_basis: p.price_basis,
              deliverables: (p.deliverables || []).map((d: any) => d.deliverable_text || d),
            }));
          } else if (q.items) {
            this.items = q.items;
          }
          this.recalculate();
        }
      },
    });
  }

  setMode(mode: 'PACKAGE' | 'ITEMIZED') {
    this.mode = mode;
    this.recalculate();
  }

  filteredCustomers(): Customer[] {
    const q = this.customerSearchText.trim().toLowerCase();
    const list = this.customers();
    if (!q) return list.slice(0, 40);
    return list
      .filter(
        (c) =>
          (c.name || '').toLowerCase().includes(q) ||
          (c.customer_code || '').toLowerCase().includes(q) ||
          (c.city || '').toLowerCase().includes(q) ||
          (c.state || '').toLowerCase().includes(q)
      )
      .slice(0, 40);
  }

  onCustomerSearchInput() {
    this.customerDropdownOpen.set(true);
    const exact = this.customers().find((c) => c.name.toLowerCase() === this.customerSearchText.trim().toLowerCase());
    if (exact) {
      this.customerId = exact.id;
      this.onCustomerSelected();
    } else {
      this.customerId = null;
    }
  }

  selectCustomerFromSuggestion(c: Customer) {
    this.customerId = c.id;
    this.customerSearchText = c.name;
    this.customerDropdownOpen.set(false);
    this.onCustomerSelected();
  }

  closeCustomerDropdownDelayed() {
    setTimeout(() => this.customerDropdownOpen.set(false), 180);
  }

  onCustomerSelected() {
    const cust = this.customers().find((c) => c.id === this.customerId);
    if (cust) {
      this.customerAddress = cust.billing_address || `${cust.city || ''}, ${cust.state || ''}`;
      this.customerEmail = cust.email || '';
    } else {
      this.customerAddress = '';
      this.customerEmail = '';
    }
  }

  onDateChange() {
    if (this.documentDate) {
      const d = new Date(this.documentDate);
      const months = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December',
      ];
      this.customerFacingDate = `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
    }
  }

  addEmptyPackage() {
    this.packages.push({
      heading: '',
      description: '',
      duration: '',
      duration_unit: 'Month',
      services_included_label: 'Services Included:',
      package_price: 0,
      price_basis: '',
      deliverables: [],
    });
    this.recalculate();
  }

  removePackage(index: number) {
    this.packages.splice(index, 1);
    this.recalculate();
  }

  addDeliverable(pkgIndex: number) {
    if (!this.packages[pkgIndex].deliverables) {
      this.packages[pkgIndex].deliverables = [];
    }
    this.packages[pkgIndex].deliverables.push('');
  }

  removeDeliverable(pkgIndex: number, bulletIndex: number) {
    this.packages[pkgIndex].deliverables.splice(bulletIndex, 1);
  }

  addItemRow() {
    this.items.push({
      description: '',
      hsn_sac: '',
      quantity: 1,
      unit_price: 0,
      tax_rate: 18,
    });
    this.recalculate();
  }

  removeItemRow(index: number) {
    this.items.splice(index, 1);
    this.recalculate();
  }

  recalculate() {
    let sum = 0;
    if (this.mode === 'PACKAGE') {
      for (const p of this.packages) {
        sum += Number(p.package_price) || 0;
      }
    } else {
      for (const it of this.items) {
        sum += (Number(it.quantity) || 1) * (Number(it.unit_price) || 0);
      }
    }

    this.calculatedSubtotal.set(sum);
    this.calculatedTotal.set(sum);
    this.amountInWords.set(numberToIndianWords(sum));
  }

  openCatalogModal() {
    this.catalogModalOpen.set(true);
  }

  closeCatalogModal() {
    this.catalogModalOpen.set(false);
  }

  private stripLeadingSeq(text: string): string {
    return String(text || '').replace(/^\s*(?:\d+[.)]\s*)+/, '').trim();
  }

  importPackageFromCatalog(pkg: ServicePackage) {
    this.packages.push({
      heading: this.stripLeadingSeq(pkg.title),
      description: pkg.description || '',
      duration: pkg.duration,
      duration_unit: pkg.duration_unit,
      services_included_label: 'Services Included:',
      package_price: Number(pkg.price),
      price_basis: pkg.price_basis,
      deliverables: (pkg.deliverables || []).map((d) => d.deliverable_text),
    });
    this.closeCatalogModal();
    this.recalculate();
  }

  openNewCustomerModal() {
    this.newCustomerModalOpen.set(true);
  }

  closeNewCustomerModal() {
    this.newCustomerModalOpen.set(false);
  }

  onCustomerCreated(created: Customer) {
    this.newCustomerModalOpen.set(false);
    if (!created?.id) {
      this.loadCustomers();
      return;
    }
    this.customers.update((list) => [created, ...list.filter((c) => c.id !== created.id)]);
    this.customerId = created.id;
    this.customerSearchText = created.name || '';
    this.customerAddress = created.billing_address || '';
    this.customerEmail = created.email || '';
    this.loadCustomers();
  }

  saveQuotation(issueImmediately: boolean) {
    if (!this.customerId) {
      alert('Please select a customer.');
      return;
    }
    if (!this.subject.trim()) {
      alert('Please enter a quotation subject.');
      return;
    }
    if (this.mode === 'PACKAGE' && this.packages.length === 0) {
      alert('Please add at least one service package.');
      return;
    }
    if (this.mode === 'ITEMIZED' && this.items.length === 0) {
      alert('Please add at least one line item.');
      return;
    }

    this.saving.set(true);

    const payload = {
      customer_id: this.customerId,
      document_date: this.documentDate,
      customer_facing_date: this.customerFacingDate,
      quotation_title: this.quotationTitle?.trim() || 'QUOTATION',
      subject: this.subject,
      salutation: this.salutation,
      greeting: this.greeting,
      introductory_text: this.introductoryText,
      mode: this.mode,
      notes: this.notes,
      closing_text: this.closingText,
      signatory_name: this.signatoryName,
      signatory_company: this.signatoryCompany,
      signatory_phone: this.signatoryPhone,
      packages: this.mode === 'PACKAGE'
        ? this.packages.map((p) => ({
            ...p,
            heading: (p.heading || '').trim() || this.subject.trim() || 'Service Package',
          }))
        : undefined,
      items: this.mode === 'ITEMIZED' ? this.items : undefined,
    };

    if (this.isEditMode() && this.quotationId()) {
      this.api.put<any>(`/quotations/${this.quotationId()}`, payload).subscribe({
        next: (res) => {
          if (issueImmediately) {
            this.issueQuotation(res.data.id);
          } else {
            this.saving.set(false);
            this.router.navigate(['/quotations', res.data.id]);
          }
        },
        error: (err) => {
          this.saving.set(false);
          alert(err.error?.error || 'Failed to update quotation draft.');
        },
      });
    } else {
      this.api.post<any>('/quotations', payload).subscribe({
        next: (res) => {
          if (issueImmediately) {
            this.issueQuotation(res.data.id);
          } else {
            this.saving.set(false);
            this.router.navigate(['/quotations', res.data.id]);
          }
        },
        error: (err) => {
          this.saving.set(false);
          alert(err.error?.error || 'Failed to create quotation.');
        },
      });
    }
  }

  issueQuotation(id: number) {
    this.api.post<any>(`/quotations/${id}/issue`, {}).subscribe({
      next: (res) => {
        this.saving.set(false);
        this.router.navigate(['/quotations', id]);
      },
      error: (err) => {
        this.saving.set(false);
        alert(err.error?.error || 'Failed to issue quotation.');
      },
    });
  }

  openLivePreview() {
    if (!this.customerId) {
      alert('Please select a customer before previewing.');
      return;
    }
    if (!this.subject.trim()) {
      alert('Please enter a quotation subject before previewing.');
      return;
    }
    if (this.mode === 'PACKAGE' && this.packages.length === 0) {
      alert('Please add at least one service package before previewing.');
      return;
    }
    if (this.mode === 'ITEMIZED' && this.items.length === 0) {
      alert('Please add at least one line item before previewing.');
      return;
    }

    this.previewModalOpen.set(true);
    this.previewLoading.set(true);

    // Save draft first or preview existing
    const payload = {
      customer_id: this.customerId || this.customers()[0]?.id || 1,
      document_date: this.documentDate,
      customer_facing_date: this.customerFacingDate,
      quotation_title: this.quotationTitle?.trim() || 'QUOTATION',
      subject: this.subject,
      salutation: this.salutation,
      greeting: this.greeting,
      introductory_text: this.introductoryText,
      mode: this.mode,
      notes: this.notes,
      closing_text: this.closingText,
      signatory_name: this.signatoryName,
      signatory_company: this.signatoryCompany,
      signatory_phone: this.signatoryPhone,
      packages: this.mode === 'PACKAGE'
        ? this.packages.map((p) => ({
            ...p,
            heading: (p.heading || '').trim() || this.subject.trim() || 'Service Package',
          }))
        : undefined,
      items: this.mode === 'ITEMIZED' ? this.items : undefined,
    };

    const renderBlobHtml = (html: string) => {
      this.previewLoading.set(false);
      if (this.currentBlobUrl) {
        URL.revokeObjectURL(this.currentBlobUrl);
      }
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      this.currentBlobUrl = URL.createObjectURL(blob);
      this.previewSafeUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(this.currentBlobUrl));
    };

    if (this.quotationId()) {
      this.api.getPreviewHtml(`/quotations/${this.quotationId()}/preview-html`).subscribe({
        next: (html) => renderBlobHtml(html),
        error: () => this.previewLoading.set(false),
      });
    } else {
      // Save draft to get accurate preview
      this.api.post<any>('/quotations', payload).subscribe({
        next: (res) => {
          this.quotationId.set(res.data.id);
          this.api.getPreviewHtml(`/quotations/${res.data.id}/preview-html`).subscribe({
            next: (html) => renderBlobHtml(html),
            error: () => this.previewLoading.set(false),
          });
        },
        error: () => this.previewLoading.set(false),
      });
    }
  }

  closePreview() {
    this.previewModalOpen.set(false);
    if (this.currentBlobUrl) {
      URL.revokeObjectURL(this.currentBlobUrl);
      this.currentBlobUrl = null;
    }
    this.previewSafeUrl.set(null);
  }
}
