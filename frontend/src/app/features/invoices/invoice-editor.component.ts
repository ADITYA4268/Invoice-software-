import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute, RouterModule } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { Customer, ProductService, Quotation, ServicePackage } from '../../core/models';

function numberToIndianWords(amount: number): string {
  if (isNaN(amount) || amount === 0) {
    return 'Rupees Zero Only';
  }

  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function convertGroup(num: number): string {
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
    if (num === 0) return s;
    return ones[num] + ' Hundred' + (s ? ' ' + s : '');
  }

  const isNegative = amount < 0;
  const absAmount = Math.abs(amount);
  const integerPart = Math.floor(absAmount);
  const decimalPart = Math.round((absAmount - integerPart) * 100);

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

  result = result.trim() || 'Zero';
  let finalWords = (isNegative ? 'Minus ' : '') + 'Rupees ' + result;
  if (decimalPart > 0) {
    finalWords += ' and ' + convertGroup(decimalPart) + ' Paise';
  }
  return (finalWords + ' Only').replace(/\s+/g, ' ');
}

@Component({
  selector: 'app-invoice-editor',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <div class="editor-page">
      <!-- Conversion or Edit Mode Notice Banner -->
      @if (sourceQuotationNumber()) {
        <div class="source-banner">
          <div class="banner-icon">
            <i class="fa fa-file-contract"></i>
          </div>
          <div class="banner-content">
            <div class="banner-title">
              {{ isEditMode() ? 'Linked to Quotation' : 'Converting Quotation' }}:
              <strong>{{ sourceQuotationNumber() }}</strong>
            </div>
            <div class="banner-sub">
              All quotation items, customer details, and pricing terms have been automatically transferred. You can modify any item or add additional products and services below.
            </div>
          </div>
          <div class="banner-badge">
            <span class="badge badge-quote-linked">QUOTATION ATTACHED</span>
          </div>
        </div>
      }

      <div class="editor-header">
        <div>
          <h1 class="page-title">
            {{ isEditMode() ? 'Edit Draft Invoice: ' + currentInvoiceNumber() : 'Create Tax Invoice' }}
          </h1>
          <p class="page-subtitle">
            Generate an official statutory tax invoice with GST breakdowns and banking details
          </p>
        </div>

        <div class="editor-actions">
          <button type="button" (click)="saveInvoice(false)" [disabled]="saving()" class="btn btn-secondary">
            <i class="fa fa-floppy-disk"></i> {{ isEditMode() ? 'Save Changes' : 'Save Draft' }}
          </button>
          <button type="button" (click)="saveInvoice(true)" [disabled]="saving()" class="btn btn-primary">
            <i class="fa fa-check"></i> Issue Tax Invoice
          </button>
        </div>
      </div>

      <div class="editor-grid">
        <div class="editor-main">
          <!-- 1. Header & Customer -->
          <div class="card mb-4">
            <div class="card-header">
              <h2 class="card-title">1. Customer & Invoice Particulars</h2>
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
                    [disabled]="!!sourceQuotationId()"
                    class="form-control"
                    placeholder="Type customer name or code..."
                    autocomplete="off"
                  />
                  @if (!sourceQuotationId() && customerDropdownOpen() && filteredCustomers().length > 0) {
                    <div class="cust-suggestions-menu">
                      @for (c of filteredCustomers(); track c.id) {
                        <button type="button" class="cust-suggestion-item" (mousedown)="selectCustomerFromSuggestion(c)">
                          <span class="cust-sug-name">{{ c.name }}</span>
                          <span class="cust-sug-meta">{{ c.customer_code }} · {{ c.state || 'Maharashtra' }}</span>
                        </button>
                      }
                    </div>
                  }
                </div>
                @if (sourceQuotationId()) {
                  <small class="field-hint">Customer locked to match source quotation.</small>
                }
              </div>

              <div class="form-group">
                <label class="form-label">Invoice Date *</label>
                <input type="date" [(ngModel)]="issueDate" class="form-control" />
              </div>

              <div class="form-group">
                <label class="form-label">Due Date *</label>
                <input type="date" [(ngModel)]="dueDate" class="form-control" />
              </div>
            </div>

            <div class="form-grid-3">
              <div class="form-group">
                <label class="form-label">Place of Supply (State & Code)</label>
                <input type="text" [(ngModel)]="placeOfSupply" (input)="recalculate()" class="form-control" placeholder="Maharashtra (27)" />
              </div>

              <div class="form-group">
                <label class="form-label">PO / Reference Number</label>
                <input type="text" [(ngModel)]="poNumber" class="form-control" placeholder="Optional PO number" />
              </div>

              <div class="form-group">
                <label class="form-label">Payment Terms</label>
                <input type="text" [(ngModel)]="paymentTerms" class="form-control" placeholder="Due upon receipt" />
              </div>
            </div>
          </div>

          <!-- 2. Invoice Line Items -->
          <div class="card mb-4">
            <div class="card-header items-card-header">
              <div>
                <h2 class="card-title">2. Description of Goods / Services</h2>
                <span class="items-count-badge">{{ items.length }} items total</span>
              </div>
              <div class="item-actions-group">
                <button type="button" (click)="openCatalogPicker()" class="btn btn-secondary btn-sm">
                  <i class="fa fa-boxes-stacked"></i> Add from Catalog
                </button>
                <button type="button" (click)="addCustomItemRow()" class="btn btn-primary btn-sm">
                  <i class="fa fa-plus"></i> Add Custom Item
                </button>
              </div>
            </div>

            <div class="table-responsive">
              <table class="data-table items-table">
                <thead>
                  <tr>
                    <th class="col-idx">#</th>
                    <th class="col-source">Source</th>
                    <th class="col-desc">Item / Service Description</th>
                    <th class="col-hsn">HSN/SAC</th>
                    <th class="col-qty">Qty</th>
                    <th class="col-rate">Rate (₹)</th>
                    <th class="col-tax">GST %</th>
                    <th class="col-total text-right">Total (₹)</th>
                    <th class="col-del"></th>
                  </tr>
                </thead>
                <tbody>
                  @if (items.length === 0) {
                    <tr>
                      <td colspan="9" class="text-center py-4 text-muted">
                        No items added yet. Click <strong>Add from Catalog</strong> or <strong>Add Custom Item</strong> above.
                      </td>
                    </tr>
                  }
                  @for (it of items; track $index; let idx = $index) {
                    <tr [class.quotation-item-row]="it.item_source === 'QUOTATION'" [class.additional-item-row]="it.item_source === 'ADDITIONAL'">
                      <td class="col-idx font-bold">{{ idx + 1 }}</td>
                      <td class="col-source">
                        @if (it.item_source === 'QUOTATION') {
                          <span class="item-source-badge badge-quotation" title="Transferred from original quotation">
                            <i class="fa fa-file-contract"></i> Quotation
                          </span>
                        } @else {
                          <span class="item-source-badge badge-additional" title="Added directly to this invoice">
                            <i class="fa fa-plus-circle"></i> Additional
                          </span>
                        }
                      </td>
                      <td class="col-desc">
                        <input
                          type="text"
                          [(ngModel)]="it.item_name"
                          class="form-control item-name-input"
                          placeholder="Item title / Service name"
                        />
                        <textarea
                          [(ngModel)]="it.description"
                          rows="4"
                          class="form-control item-desc-input"
                          placeholder="Detailed deliverables, scope, or item specifications..."
                        ></textarea>
                      </td>
                      <td class="col-hsn">
                        <input type="text" [(ngModel)]="it.hsn_sac" class="form-control text-center" placeholder="9983" />
                      </td>
                      <td class="col-qty">
                        <input
                          type="number"
                          [(ngModel)]="it.quantity"
                          (input)="recalculate()"
                          min="0.01"
                          step="1"
                          class="form-control text-center"
                        />
                      </td>
                      <td class="col-rate">
                        <input
                          type="number"
                          [(ngModel)]="it.unit_price"
                          (input)="recalculate()"
                          min="0"
                          step="1"
                          class="form-control text-right"
                        />
                      </td>
                      <td class="col-tax">
                        <select [(ngModel)]="it.tax_rate" (change)="recalculate()" class="form-control text-center">
                          <option [ngValue]="18">CGST 9% + SGST 9% (18%)</option>
                        </select>
                      </td>
                      <td class="col-total text-right line-total-cell">
                        <strong>₹{{ (it.quantity * it.unit_price * (1 + (it.tax_rate || 0)/100)) | number:'1.0-0' }}</strong>
                      </td>
                      <td class="col-del text-center">
                        <button type="button" (click)="removeItemRow(idx)" class="btn-del" title="Remove item">
                          <i class="fa fa-trash"></i>
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>

          <!-- 3. Terms & Notes -->
          <div class="card">
            <div class="card-header">
              <h2 class="card-title">3. Terms & Notes</h2>
            </div>

            <div class="form-group mb-3">
              <label class="form-label">Terms and Conditions</label>
              <textarea [(ngModel)]="terms" rows="2" class="form-control"></textarea>
            </div>

            <div class="form-group">
              <label class="form-label">Notes</label>
              <textarea [(ngModel)]="notes" rows="2" class="form-control"></textarea>
            </div>
          </div>
        </div>

        <!-- Sidebar Summary -->
        <div class="editor-sidebar">
          <div class="card summary-sticky">
            <h3 class="card-title mb-3">
              <i class="fa fa-receipt text-primary"></i> Invoice Breakdown
            </h3>

            <div class="summary-line">
              <span>Subtotal:</span>
              <span class="font-bold">₹{{ subtotal() | number:'1.2-2' }}</span>
            </div>
            <div class="summary-line">
              <span>Taxable Value:</span>
              <span>₹{{ taxableAmount() | number:'1.2-2' }}</span>
            </div>

            @if (isIntraState()) {
              <div class="summary-line">
                <span>CGST (9%):</span>
                <span>₹{{ cgstAmount() | number:'1.2-2' }}</span>
              </div>
              <div class="summary-line">
                <span>SGST (9%):</span>
                <span>₹{{ sgstAmount() | number:'1.2-2' }}</span>
              </div>
            } @else {
              <div class="summary-line">
                <span>IGST (18%):</span>
                <span>₹{{ igstAmount() | number:'1.2-2' }}</span>
              </div>
            }

            <div class="summary-line">
              <span>Round Off:</span>
              <span>{{ roundOff() >= 0 ? '+' : '' }}₹{{ roundOff() | number:'1.2-2' }}</span>
            </div>

            <div class="summary-line grand-total-line">
              <span>Grand Total:</span>
              <span class="total-amt">₹{{ grandTotal() | number:'1.0-0' }}</span>
            </div>

            <div class="words-preview">
              <div class="words-label">In Words:</div>
              <div class="words-text">{{ amountInWords() }}</div>
            </div>

            <div class="sidebar-actions mt-4">
              <button
                type="button"
                (click)="saveInvoice(false)"
                [disabled]="saving()"
                class="btn btn-secondary btn-block"
              >
                <i class="fa fa-floppy-disk"></i> {{ isEditMode() ? 'Save Changes' : 'Save Draft' }}
              </button>
              <button
                type="button"
                (click)="saveInvoice(true)"
                [disabled]="saving()"
                class="btn btn-primary btn-block"
              >
                <i class="fa fa-check"></i> Issue Tax Invoice
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Catalog Picker Modal -->
      @if (showCatalogModal()) {
        <div class="modal-backdrop" (click)="closeCatalogPicker()">
          <div class="modal-dialog modal-xl" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <div class="modal-header-info">
                <h3><i class="fa fa-boxes-stacked"></i> Add from Catalog</h3>
                <p class="modal-header-sub">Select commercial service packages with deliverables or individual product items</p>
              </div>
              <button type="button" class="close-btn" (click)="closeCatalogPicker()">&times;</button>
            </div>

            <!-- Modal Tabs Switcher -->
            <div class="modal-catalog-tabs">
              <button
                type="button"
                class="modal-tab-btn"
                [class.active]="activeCatalogTab() === 'packages'"
                (click)="activeCatalogTab.set('packages')"
              >
                <i class="fa fa-cube"></i> Service Packages (Mode A)
                <span class="tab-count-badge">{{ filteredCatalogPackages().length }}</span>
              </button>
              <button
                type="button"
                class="modal-tab-btn"
                [class.active]="activeCatalogTab() === 'products'"
                (click)="activeCatalogTab.set('products')"
              >
                <i class="fa fa-list"></i> Products & Line Items (Mode B)
                <span class="tab-count-badge">{{ filteredCatalogProducts().length }}</span>
              </button>
            </div>

            <div class="modal-body">
              <div class="search-box mb-3">
                <i class="fa fa-search search-icon"></i>
                <input
                  type="text"
                  [(ngModel)]="catalogSearchTerm"
                  [placeholder]="activeCatalogTab() === 'packages' ? 'Search service packages by name, deliverables, code...' : 'Search products or line items by name, code, description...'"
                  class="form-control search-input"
                />
                @if (catalogSearchTerm) {
                  <button type="button" class="search-clear-btn" (click)="catalogSearchTerm = ''">&times;</button>
                }
              </div>

              <!-- Tab 1: Service Packages -->
              @if (activeCatalogTab() === 'packages') {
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
                            <span class="curr-val">{{ (cp.price || cp.default_price || 0) | number:'1.0-0' }}</span>
                          </div>
                          <span class="price-basis-tag">{{ cp.price_basis || 'per package' }}</span>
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
                        <button type="button" (click)="addPackageFromCatalog(cp)" class="btn-insert-catalog-pkg">
                          <i class="fa fa-plus-circle"></i> Insert Package into Invoice
                        </button>
                      </div>
                    </div>
                  } @empty {
                    <div class="cat-empty-search">
                      <i class="fa fa-magnifying-glass empty-search-icon"></i>
                      <h4>No matching service packages found</h4>
                      <p>Try searching for a different keyword or switch to the Products tab.</p>
                    </div>
                  }
                </div>
              }

              <!-- Tab 2: Products & Line Items -->
              @if (activeCatalogTab() === 'products') {
                <div class="catalog-table-wrap">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th class="col-code-th">Code / SKU</th>
                        <th>Product / Service</th>
                        <th>HSN/SAC</th>
                        <th class="text-right">Price</th>
                        <th class="text-center">GST</th>
                        <th class="text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (prod of filteredCatalogProducts(); track prod.id) {
                        <tr>
                          <td class="col-code-td">
                            <span class="sku-pill-badge">{{ prod.code }}</span>
                          </td>
                          <td>
                            <strong class="prod-name-title">{{ prod.name }}</strong>
                            @if (prod.description) {
                              <div class="small text-muted">{{ prod.description }}</div>
                            }
                          </td>
                          <td>
                            <span class="hsn-pill">{{ prod.hsn_sac || '-' }}</span>
                          </td>
                          <td class="text-right font-bold">₹{{ prod.default_price | number:'1.2-2' }}</td>
                          <td class="text-center">{{ prod.tax_rate }}%</td>
                          <td class="text-right">
                            <button
                              type="button"
                              (click)="addFromCatalog(prod)"
                              class="btn btn-primary btn-sm"
                            >
                              <i class="fa fa-plus"></i> Add
                            </button>
                          </td>
                        </tr>
                      }
                      @if (filteredCatalogProducts().length === 0) {
                        <tr>
                          <td colspan="6" class="text-center py-4 text-muted">
                            No matching products or line items found.
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </div>

            <div class="modal-footer">
              <button type="button" (click)="closeCatalogPicker()" class="btn btn-secondary">
                Close
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .editor-page { max-width: 1400px; margin: 0 auto; padding-bottom: 40px; }
    .source-banner {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 16px;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      border-left: 5px solid #2563eb;
      padding: 14px 20px;
      border-radius: var(--radius-md);
      margin-bottom: 20px;
    }
    .banner-icon { font-size: 24px; color: #2563eb; }
    .banner-content { flex: 1 1 220px; min-width: 0; }
    .banner-title { font-size: 15px; font-weight: 700; color: #1e3a8a; }
    .banner-sub { font-size: 12.5px; color: #3b82f6; margin-top: 2px; }
    .badge-quote-linked { background: #1e40af; color: #fff; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 4px; }
    .editor-header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px; margin-bottom: 20px; }
    .page-title { font-size: clamp(20px, 2.2vw, 24px); font-weight: 700; color: var(--primary-navy); }
    .page-subtitle { font-size: 13px; color: var(--text-secondary); margin-top: 2px; }
    .editor-actions { display: flex; flex-wrap: wrap; gap: 10px; }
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
    .form-grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 12px; }
    @media (max-width: 768px) {
      .form-grid-3 {
        grid-template-columns: 1fr;
      }
      .source-banner {
        padding: 12px 14px;
        gap: 10px;
      }
    }
    .field-hint { font-size: 11px; color: #64748b; margin-top: 2px; display: block; }
    .items-card-header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; }
    .items-count-badge { font-size: 11.5px; background: #e2e8f0; color: #334155; padding: 2px 8px; border-radius: 12px; font-weight: 600; margin-left: 8px; }
    .item-actions-group { display: flex; flex-wrap: wrap; gap: 8px; }
    .items-table {
      width: 100%;
      border-collapse: separate;
      border-spacing: 0;
      table-layout: auto;
    }
    .items-table th {
      padding: 9px 5px;
      font-size: 11px;
      font-weight: 700;
      color: #475569;
      letter-spacing: 0.5px;
      text-transform: uppercase;
      white-space: nowrap;
      border-bottom: 2px solid #e2e8f0;
      background: #f8fafc;
    }
    .items-table td {
      padding: 10px 5px;
      vertical-align: top;
      border-bottom: 1px solid #f1f5f9;
    }
    .items-table .form-control {
      padding: 6px 7px;
      font-size: 12.5px;
      font-weight: 600;
      height: 35px;
      border-radius: 6px;
      border: 1.5px solid #cbd5e1;
      background: #ffffff;
      color: #0f172a;
      transition: all 0.2s ease;
      min-width: 0;
      box-sizing: border-box;
    }
    .items-table .form-control:focus {
      border-color: #2368C9;
      box-shadow: 0 0 0 3px rgba(35, 104, 201, 0.15);
      outline: none;
    }
    .items-table textarea.form-control {
      height: auto;
      min-height: 85px;
      padding: 8px 10px;
      font-size: 13px;
      font-weight: 400;
      line-height: 1.55;
      color: #334155;
      border-radius: 6px;
      border: 1.5px solid #cbd5e1;
      background: #ffffff;
      resize: vertical;
    }
    .items-table textarea.form-control:focus {
      border-color: #2368C9;
      box-shadow: 0 0 0 3px rgba(35, 104, 201, 0.15);
      outline: none;
    }
    .items-table select.form-control {
      padding: 6px 3px;
      font-size: 12.5px;
      font-weight: 600;
      text-align: center;
      cursor: pointer;
    }
    .items-table input[type="number"]::-webkit-outer-spin-button,
    .items-table input[type="number"]::-webkit-inner-spin-button {
      -webkit-appearance: none;
      margin: 0;
    }
    .items-table input[type="number"] {
      -moz-appearance: textfield;
      appearance: textfield;
    }
    .items-table .col-idx {
      width: 24px;
      text-align: center;
      padding-top: 17px;
      color: #64748b;
      font-size: 12.5px;
      font-weight: 700;
    }
    .items-table .col-source {
      width: 90px;
      white-space: nowrap;
      padding-top: 15px;
    }
    .items-table .col-desc {
      min-width: 220px;
    }
    .items-table .col-hsn { width: 68px; }
    .items-table .col-qty { width: 56px; }
    .items-table .col-rate { width: 88px; }
    .items-table .col-tax { width: 62px; }
    .items-table .col-total {
      width: 82px;
      text-align: right;
      white-space: nowrap;
      padding-top: 17px;
    }
    .items-table .col-del {
      width: 32px;
      text-align: center;
      padding-top: 14px;
    }
    .quotation-item-row { background: #f8fafc; }
    .additional-item-row { background: #fffdf5; }
    .item-source-badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 10px;
      font-weight: 700;
      padding: 3px 6px;
      border-radius: 5px;
      text-transform: uppercase;
      letter-spacing: 0.3px;
      white-space: nowrap;
    }
    .badge-quotation { background: #eff6ff; color: #1e40af; border: 1px solid #bfdbfe; }
    .badge-additional { background: #fef3c7; color: #92400e; border: 1px solid #fde68a; }
    .item-name-input {
      font-weight: 700;
      font-size: 13.5px;
      color: #0f172a;
      margin-bottom: 6px;
      height: 35px;
    }
    .item-desc-input {
      font-size: 13px;
      color: #334155;
      line-height: 1.55;
    }
    .line-total-cell {
      font-size: 13.5px;
      font-weight: 800;
      color: #0d2238;
      font-feature-settings: 'tnum';
    }
    .btn-del {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: #f1f5f9;
      border: 1px solid #e2e8f0;
      color: #94a3b8;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 11px;
      transition: all 0.2s ease;
    }
    .btn-del:hover {
      background: #ef4444;
      color: #ffffff;
      border-color: #ef4444;
    }
    .btn-del {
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
    .btn-del:hover {
      background: linear-gradient(135deg, #7c3aed 0%, #ef4444 100%) !important;
      color: #ffffff !important;
      border-color: transparent !important;
      box-shadow: 0 8px 22px -2px rgba(124, 58, 237, 0.45) !important;
      transform: translateY(-2px) scale(1.12);
    }
    .summary-sticky {
      position: sticky;
      top: 80px;
      padding: 18px;
      box-sizing: border-box;
      width: 100%;
    }
    .summary-line {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
      font-size: 12.5px;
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
    .total-amt { color: var(--primary-navy); font-size: 17px; }
    .words-preview {
      background: #f1f5f9;
      border-radius: var(--radius-sm);
      padding: 8px 10px;
      margin-top: 12px;
      word-break: break-word;
    }
    .words-label { font-size: 10px; text-transform: uppercase; font-weight: 700; color: var(--text-muted); }
    .words-text {
      font-size: 11.5px;
      font-weight: 600;
      color: var(--primary-navy);
      margin-top: 2px;
      word-break: break-word;
      line-height: 1.4;
    }
    .btn-block { width: 100%; margin-bottom: 8px; }
    /* Modal */
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.65);
      backdrop-filter: blur(4px);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
      padding: 20px;
    }
    .modal-dialog {
      background: #ffffff;
      width: 100%;
      max-width: 700px;
      max-height: 88vh;
      border-radius: 16px;
      display: flex;
      flex-direction: column;
      box-shadow: 0 25px 50px -12px rgba(15, 23, 42, 0.25);
      overflow: hidden;
      border: 1px solid rgba(226, 232, 240, 0.8);
    }
    .modal-dialog.modal-xl {
      max-width: 980px;
    }
    .modal-header {
      padding: 1.25rem 1.75rem;
      background: linear-gradient(135deg, #0d2238 0%, #1e3a5f 100%);
      color: #ffffff;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .modal-header h3 {
      margin: 0;
      font-size: 1.2rem;
      font-weight: 700;
      display: flex;
      align-items: center;
      gap: 10px;
      color: #ffffff !important;
    }
    .modal-header-sub {
      margin: 4px 0 0;
      font-size: 0.82rem;
      color: rgba(255, 255, 255, 0.8) !important;
    }
    .close-btn {
      background: rgba(255, 255, 255, 0.1);
      border: 1px solid rgba(255, 255, 255, 0.2);
      color: #ffffff;
      font-size: 1.5rem;
      cursor: pointer;
      width: 36px;
      height: 36px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      line-height: 1;
      transition: all 0.2s;
    }
    .close-btn:hover {
      background: rgba(255, 255, 255, 0.25);
      transform: scale(1.05);
    }
    .modal-catalog-tabs {
      display: flex;
      flex-wrap: wrap;
      background: #f8fafc;
      padding: 8px 16px;
      gap: 8px;
      border-bottom: 1px solid #e2e8f0;
    }
    .modal-tab-btn {
      padding: 8px 16px;
      border: 1px solid transparent;
      border-radius: 8px;
      background: transparent;
      color: #475569;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      transition: all 0.2s ease;
    }
    .modal-tab-btn:hover {
      background: rgba(255, 255, 255, 0.7);
      color: #0f172a;
    }
    .modal-tab-btn.active {
      background: #ffffff;
      color: #0d2238;
      border-color: #cbd5e1;
      box-shadow: 0 2px 4px rgba(0,0,0,0.05);
      font-weight: 700;
    }
    .tab-count-badge {
      font-size: 11px;
      background: #e2e8f0;
      color: #334155;
      padding: 2px 7px;
      border-radius: 12px;
      font-weight: 700;
    }
    .modal-tab-btn.active .tab-count-badge {
      background: #164DAB;
      color: #ffffff;
    }
    .modal-body {
      padding: 1.5rem;
      overflow-y: auto;
      flex: 1;
      background: #fbfcfe;
    }
    .search-box {
      position: relative;
    }
    .search-icon {
      position: absolute;
      left: 14px;
      top: 50%;
      transform: translateY(-50%);
      color: #94a3b8;
    }
    .search-input {
      padding-left: 40px;
      padding-right: 36px;
      height: 42px;
      border-radius: 10px;
      font-size: 13.5px;
    }
    .search-clear-btn {
      position: absolute;
      right: 12px;
      top: 50%;
      transform: translateY(-50%);
      background: none;
      border: none;
      font-size: 1.25rem;
      color: #94a3b8;
      cursor: pointer;
      padding: 0;
      line-height: 1;
    }
    .search-clear-btn:hover {
      color: #ef4444;
    }

    /* Packages Grid Inside Modal */
    .catalog-table-wrap {
      width: 100%;
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
    }
    .catalog-cards-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
      gap: 16px;
      align-items: stretch;
    }
    .pkg-catalog-card {
      background: #ffffff;
      border: 1.5px solid rgba(226, 232, 240, 0.95);
      border-radius: 14px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
      box-shadow: 0 2px 6px rgba(15, 23, 42, 0.03);
    }
    .pkg-catalog-card:hover {
      transform: translateY(-3px);
      box-shadow: 0 12px 24px -4px rgba(16, 39, 80, 0.08);
      border-color: #2368C9;
    }
    .pkg-pills-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
      gap: 8px;
    }
    .pkg-pill-code {
      font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, Courier, monospace;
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
      font-size: 15px;
      font-weight: 700;
      color: #0d2238;
      line-height: 1.35;
      margin: 0 0 6px;
      min-height: 38px;
    }
    .pkg-card-desc {
      font-size: 12px;
      color: #64748b;
      line-height: 1.45;
      margin: 0 0 10px;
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
      margin-bottom: 12px;
    }
    .price-left {
      display: flex;
      align-items: baseline;
      gap: 2px;
    }
    .curr-sym {
      font-size: 14px;
      font-weight: 700;
      color: #059669;
    }
    .curr-val {
      font-size: 20px;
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
      padding-top: 10px;
      margin-bottom: 14px;
      flex: 1;
    }
    .del-sec-title {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 10px;
      font-weight: 800;
      color: #64748b;
      letter-spacing: 0.6px;
      margin-bottom: 8px;
    }
    .pkg-del-list {
      list-style: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .pkg-del-item {
      display: flex;
      align-items: flex-start;
      gap: 6px;
      font-size: 11.5px;
      color: #334155;
      line-height: 1.4;
    }
    .del-check-bullet {
      width: 15px;
      height: 15px;
      border-radius: 50%;
      background: rgba(16, 185, 129, 0.12);
      color: #059669;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 8px;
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
      padding: 9px 14px;
      background: linear-gradient(135deg, #2368C9 0%, #164DAB 100%);
      color: #ffffff;
      border: none;
      border-radius: 9px;
      font-size: 12.5px;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
      box-shadow: 0 3px 10px rgba(22, 77, 171, 0.25);
    }
    .btn-insert-catalog-pkg:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 16px rgba(22, 77, 171, 0.36);
    }
    .cat-empty-search {
      grid-column: 1 / -1;
      text-align: center;
      padding: 40px 20px;
      color: #64748b;
    }
    .empty-search-icon {
      font-size: 32px;
      color: #cbd5e1;
      margin-bottom: 12px;
    }

    /* Products Table Inside Modal */
    .catalog-table-wrap {
      max-height: 440px;
      overflow-y: auto;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      background: #ffffff;
    }
    .col-code-th, .col-code-td {
      width: 150px;
      white-space: nowrap;
    }
    .sku-pill-badge {
      display: inline-block;
      font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, Courier, monospace;
      font-size: 11.5px;
      font-weight: 700;
      color: #1e3a5f;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      padding: 3px 8px;
      border-radius: 6px;
      letter-spacing: 0.3px;
      white-space: nowrap;
    }
    .prod-name-title {
      font-size: 13.5px;
      color: #0f172a;
    }
    .hsn-pill {
      font-family: monospace;
      font-size: 11.5px;
      background: #f1f5f9;
      padding: 2px 6px;
      border-radius: 4px;
      color: #475569;
    }
    .modal-footer {
      padding: 1rem 1.5rem;
      background: #f8fafc;
      display: flex;
      justify-content: flex-end;
      border-top: 1px solid #e2e8f0;
    }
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
export class InvoiceEditorComponent implements OnInit {
  private api = inject(ApiService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  customers = signal<Customer[]>([]);
  catalogProducts = signal<ProductService[]>([]);
  catalogPackages = signal<ServicePackage[]>([]);
  activeCatalogTab = signal<'packages' | 'products'>('packages');
  saving = signal(false);
  showCatalogModal = signal(false);
  catalogSearchTerm = '';

  isEditMode = signal(false);
  invoiceId = signal<number | null>(null);
  currentInvoiceNumber = signal('');
  editingInvoiceStatus = signal<string>('DRAFT');
  sourceQuotationId = signal<number | null>(null);
  sourceQuotationNumber = signal<string | null>(null);

  customerId: number | null = null;
  customerSearchText = '';
  customerDropdownOpen = signal(false);
  issueDate = new Date().toISOString().split('T')[0];
  dueDate = new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0];
  placeOfSupply = 'Maharashtra (27)';
  poNumber = '';
  paymentTerms = 'Due upon receipt';
  terms = 'Payment terms: 100% within due date via NEFT/RTGS or UPI.';
  notes = 'Thank you for your business!';

  items: any[] = [];

  subtotal = signal(0);
  taxableAmount = signal(0);
  cgstAmount = signal(0);
  sgstAmount = signal(0);
  igstAmount = signal(0);
  roundOff = signal(0);
  grandTotal = signal(0);
  amountInWords = signal('Rupees Zero Only');
  isIntraState = signal(true);

  ngOnInit() {
    this.loadCustomers();
    this.loadCatalog();

    this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      if (id) {
        this.isEditMode.set(true);
        this.invoiceId.set(Number(id));
        this.loadExistingInvoice(Number(id));
      } else {
        // Check for quotation_id query param
        this.route.queryParamMap.subscribe((qParams) => {
          const qId = qParams.get('quotation_id');
          if (qId) {
            this.loadQuotationForConversion(Number(qId));
          } else {
            // Default blank custom item
            if (this.items.length === 0) {
              this.addCustomItemRow();
            }
          }
        });
      }
    });
  }

  loadCustomers() {
    this.api.get<any>('/customers', { limit: 500 }).subscribe({
      next: (res) => {
        if (res.success) {
          this.customers.set(res.data);
          if (this.customerId) {
            const cust = res.data.find((c: any) => c.id === this.customerId);
            if (cust) this.customerSearchText = cust.name;
          }
        }
      },
    });
  }

  loadCatalog() {
    this.api.getProducts({ limit: 100 }).subscribe({
      next: (res) => {
        if (res.success) {
          this.catalogProducts.set(res.data);
        }
      },
    });

    this.api.getPackages().subscribe({
      next: (res) => {
        if (res.success) {
          this.catalogPackages.set(res.data);
        }
      },
    });
  }

  loadQuotationForConversion(qId: number) {
    this.api.get<any>(`/quotations/${qId}`).subscribe({
      next: (res) => {
        if (!res.success) return;
        const q = res.data;

        // Check if already converted
        if (q.status === 'CONVERTED' || q.invoice_id) {
          alert(`This quotation has already been converted into Invoice ${q.invoice_number || ('#' + q.invoice_id)}.`);
          if (q.invoice_id) {
            this.router.navigate(['/invoices', q.invoice_id]);
          } else {
            this.router.navigate(['/invoices']);
          }
          return;
        }

        this.sourceQuotationId.set(q.id);
        this.sourceQuotationNumber.set(q.quotation_number);
        this.customerId = q.customer_id;
        this.customerSearchText = q.customer_name || '';
        if (q.customer_state) {
          this.placeOfSupply = `${q.customer_state} (27)`;
        }
        if (q.notes) this.notes = q.notes;
        if (q.terms_and_conditions) this.terms = q.terms_and_conditions;

        // Map items
        this.items = [];
        if (q.mode === 'PACKAGE' && q.packages && q.packages.length > 0) {
          for (const pkg of q.packages) {
            const cleanHeading = String(pkg.heading || '').replace(/^\s*(?:\d+[.)]\s*)+/, '').trim() || pkg.heading;
            this.items.push({
              item_source: 'QUOTATION',
              source_quotation_item_id: pkg.id,
              item_code: `PKG-${pkg.sequence_number || 1}`,
              item_name: cleanHeading,
              description: '',
              hsn_sac: '998313',
              unit: pkg.duration_unit || 'Nos',
              quantity: 1,
              unit_price: Number(pkg.package_price) || 0,
              discount_type: 'PERCENTAGE',
              discount_value: 0,
              tax_rate: 18,
            });
          }
        } else if (q.items && q.items.length > 0) {
          for (const it of q.items) {
            this.items.push({
              item_source: 'QUOTATION',
              source_quotation_item_id: it.id,
              product_id: it.product_id || null,
              item_name: it.description,
              description: it.description,
              hsn_sac: it.hsn_sac || '998313',
              unit: it.unit || 'Nos',
              quantity: Number(it.quantity) || 1,
              unit_price: Number(it.unit_price) || 0,
              discount_type: it.discount_type || 'PERCENTAGE',
              discount_value: it.discount_value || 0,
              tax_rate: it.tax_rate !== undefined ? Number(it.tax_rate) : 18,
            });
          }
        }

        this.recalculate();
      },
      error: () => {
        alert('Failed to load quotation details for conversion.');
      },
    });
  }

  loadExistingInvoice(id: number) {
    this.api.get<any>(`/invoices/${id}`).subscribe({
      next: (res) => {
        if (!res.success) return;
        const inv = res.data;

        if (inv.status === 'CANCELLED') {
          alert('Cancelled invoices cannot be modified.');
          this.router.navigate(['/invoices', id]);
          return;
        }

        this.editingInvoiceStatus.set(inv.status || 'DRAFT');
        this.currentInvoiceNumber.set(inv.invoice_number);
        this.customerId = inv.customer_id;
        this.customerSearchText = inv.customer_name || '';
        const toLocalYmd = (val: string) => {
          if (!val) return '';
          if (val.includes('T')) {
            const d = new Date(val);
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          }
          return val;
        };
        this.issueDate = toLocalYmd(inv.issue_date) || this.issueDate;
        this.dueDate = toLocalYmd(inv.due_date) || this.dueDate;
        this.placeOfSupply = inv.place_of_supply || this.placeOfSupply;
        this.poNumber = inv.po_number || '';
        this.paymentTerms = inv.payment_terms || this.paymentTerms;
        this.terms = inv.terms || this.terms;
        this.notes = inv.notes || this.notes;

        if (inv.source_quotation_id) {
          this.sourceQuotationId.set(inv.source_quotation_id);
          this.sourceQuotationNumber.set(inv.source_quotation_number);
        }

        this.items = (inv.items || []).map((it: any) => {
          const isPkg =
            String(it.item_code || '').toUpperCase().startsWith('PKG') ||
            String(it.unit || '').toLowerCase() === 'package' ||
            /services included\s*:/i.test(String(it.description || ''));
          return {
            product_id: it.product_id || null,
            item_source: it.item_source || 'ADDITIONAL',
            source_quotation_item_id: it.source_quotation_item_id || null,
            item_code: it.item_code || (isPkg ? 'PKG' : ''),
            item_name: isPkg
              ? String(it.item_name || it.description || '').replace(/^\s*(?:\d+[.)]\s*)+/, '').trim()
              : it.item_name || it.description,
            description: isPkg ? '' : it.description || it.item_name,
            hsn_sac: it.hsn_sac || '998313',
            unit: it.unit || 'Nos',
            quantity: Number(it.quantity) || 1,
            unit_price: Number(it.unit_price) || 0,
            discount_type: it.discount_type || 'PERCENTAGE',
            discount_value: Number(it.discount_value) || 0,
            tax_rate: it.tax_rate !== undefined ? Number(it.tax_rate) : 18,
          };
        });

        this.recalculate();
      },
      error: () => {
        alert('Failed to load draft invoice.');
        this.router.navigate(['/invoices']);
      },
    });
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
      this.placeOfSupply = `${cust.state || 'Maharashtra'} (${cust.state_code || '27'})`;
      this.recalculate();
    }
  }

  addCustomItemRow() {
    this.items.push({
      item_source: 'ADDITIONAL',
      item_name: 'Custom Service / Product',
      description: '',
      hsn_sac: '998313',
      unit: 'Nos',
      quantity: 1,
      unit_price: 1000,
      discount_type: 'PERCENTAGE',
      discount_value: 0,
      tax_rate: 18,
    });
    this.recalculate();
  }

  openCatalogPicker() {
    this.catalogSearchTerm = '';
    this.showCatalogModal.set(true);
  }

  closeCatalogPicker() {
    this.showCatalogModal.set(false);
  }

  filteredCatalogPackages(): ServicePackage[] {
    const term = this.catalogSearchTerm.toLowerCase().trim();
    const pkgs = this.catalogPackages();
    if (!term) return pkgs;
    return pkgs.filter(
      (p) =>
        (p.title && p.title.toLowerCase().includes(term)) ||
        (p.code && p.code.toLowerCase().includes(term)) ||
        (p.description && p.description.toLowerCase().includes(term)) ||
        (p.duration && p.duration.toLowerCase().includes(term)) ||
        (p.deliverables || []).some((d: any) =>
          (typeof d === 'string' ? d : (d.deliverable_text || '')).toLowerCase().includes(term)
        )
    );
  }

  addPackageFromCatalog(pkg: ServicePackage) {
    const rawCode = String(pkg.code || '').trim().toUpperCase();
    const pkgCode = rawCode ? (rawCode.startsWith('PKG') ? rawCode : `PKG-${rawCode}`) : 'PKG';

    this.items.push({
      item_source: 'ADDITIONAL',
      item_code: pkgCode,
      item_name: pkg.title || 'Service Package',
      description: '',
      hsn_sac: '998313',
      unit: pkg.duration_unit || 'Package',
      quantity: 1,
      unit_price: Number(pkg.price || pkg.default_price || 0),
      discount_type: 'PERCENTAGE',
      discount_value: 0,
      tax_rate: 18,
    });
    this.closeCatalogPicker();
    this.recalculate();
  }

  filteredCatalogProducts(): ProductService[] {
    const term = this.catalogSearchTerm.toLowerCase().trim();
    if (!term) return this.catalogProducts();
    return this.catalogProducts().filter(
      (p) =>
        (p.name && p.name.toLowerCase().includes(term)) ||
        (p.code && p.code.toLowerCase().includes(term)) ||
        (p.description && p.description.toLowerCase().includes(term))
    );
  }

  addFromCatalog(prod: ProductService) {
    this.items.push({
      product_id: prod.id,
      item_source: 'ADDITIONAL',
      item_name: prod.name,
      description: prod.description || prod.name,
      hsn_sac: prod.hsn_sac || '998313',
      unit: prod.unit || 'Nos',
      quantity: 1,
      unit_price: Number(prod.default_price) || 0,
      discount_type: 'PERCENTAGE',
      discount_value: 0,
      tax_rate: prod.tax_rate !== undefined ? Number(prod.tax_rate) : 18,
    });
    this.closeCatalogPicker();
    this.recalculate();
  }

  removeItemRow(index: number) {
    this.items.splice(index, 1);
    this.recalculate();
  }

  recalculate() {
    let sub = 0;
    let taxTotal = 0;
    const isIntra = this.placeOfSupply.includes('27') || this.placeOfSupply.toLowerCase().includes('maharashtra');
    this.isIntraState.set(isIntra);

    for (const it of this.items) {
      const gross = (Number(it.quantity) || 0) * (Number(it.unit_price) || 0);
      sub += gross;
      const taxRate = Number(it.tax_rate) || 0;
      taxTotal += (gross * taxRate) / 100;
    }

    const unrounded = sub + taxTotal;
    const rounded = Math.round(unrounded);
    const ro = Math.round((rounded - unrounded) * 100) / 100;

    this.subtotal.set(sub);
    this.taxableAmount.set(sub);
    if (isIntra) {
      this.cgstAmount.set(Math.round((taxTotal / 2) * 100) / 100);
      this.sgstAmount.set(Math.round((taxTotal / 2) * 100) / 100);
      this.igstAmount.set(0);
    } else {
      this.cgstAmount.set(0);
      this.sgstAmount.set(0);
      this.igstAmount.set(taxTotal);
    }
    this.roundOff.set(ro);
    this.grandTotal.set(rounded);
    this.amountInWords.set(numberToIndianWords(rounded));
  }

  saveInvoice(issueImmediately: boolean) {
    if (!this.customerId) {
      alert('Please select a customer.');
      return;
    }
    if (this.items.length === 0) {
      alert('Please add at least one line item to the invoice.');
      return;
    }

    for (const it of this.items) {
      if (!it.item_name && !it.description) {
        alert('Every line item must have a name or description.');
        return;
      }
    }

    this.saving.set(true);

    const payload = {
      customer_id: Number(this.customerId),
      quotation_id: this.sourceQuotationId() ? Number(this.sourceQuotationId()) : undefined,
      invoice_type: 'TAX_INVOICE',
      issue_date: this.issueDate,
      due_date: this.dueDate,
      place_of_supply: this.placeOfSupply || 'Maharashtra (27)',
      po_number: this.poNumber || '',
      payment_terms: this.paymentTerms || 'Due upon receipt',
      notes: this.notes || '',
      terms: this.terms || '',
      items: this.items.map((it, idx) => ({
        product_id: it.product_id ? Number(it.product_id) : null,
        item_source: it.item_source || 'ADDITIONAL',
        source_quotation_item_id: it.source_quotation_item_id ? Number(it.source_quotation_item_id) : null,
        item_name: it.item_name || it.description || 'Item',
        item_code: it.item_code || '',
        description: it.description || it.item_name || 'Item description',
        hsn_sac: it.hsn_sac || '998313',
        unit: it.unit || 'Nos',
        quantity: Math.max(0.01, Number(it.quantity) || 1),
        unit_price: Math.max(0, Number(it.unit_price) || 0),
        discount_type: it.discount_type || 'PERCENTAGE',
        discount_value: Number(it.discount_value) || 0,
        tax_rate: it.tax_rate !== undefined ? Number(it.tax_rate) : 18,
        sort_order: idx + 1,
      })),
    };

    if (this.isEditMode() && this.invoiceId()) {
      const invId = this.invoiceId()!;
      this.api.put<any>(`/invoices/${invId}`, payload).subscribe({
        next: (res) => {
          if (issueImmediately && this.editingInvoiceStatus() === 'DRAFT') {
            this.api.post<any>(`/invoices/${invId}/issue`, {}).subscribe({
              next: () => {
                this.saving.set(false);
                this.router.navigate(['/invoices', invId]);
              },
              error: (issueErr) => {
                this.saving.set(false);
                const issueMsg = issueErr.error?.details?.map((d: any) => `${d.path}: ${d.message}`).join('\n') || issueErr.error?.error || issueErr.error?.message;
                if (issueMsg) alert(`Invoice saved as draft, but issue failed:\n${issueMsg}`);
                this.router.navigate(['/invoices', invId]);
              },
            });
          } else {
            this.saving.set(false);
            this.router.navigate(['/invoices', invId]);
          }
        },
        error: (err) => {
          this.saving.set(false);
          let msg = 'Failed to update draft invoice.';
          if (err.error?.details && Array.isArray(err.error.details) && err.error.details.length > 0) {
            msg = 'Validation Failed:\n' + err.error.details.map((d: any) => `• ${d.path || 'Field'}: ${d.message}`).join('\n');
          } else if (err.error?.error) {
            msg = err.error.error;
          } else if (err.error?.message) {
            msg = err.error.message;
          }
          alert(msg);
        },
      });
    } else {
      this.api.post<any>('/invoices', payload).subscribe({
        next: (res) => {
          const newId = res.data.id;
          if (issueImmediately) {
            this.api.post<any>(`/invoices/${newId}/issue`, {}).subscribe({
              next: () => {
                this.saving.set(false);
                this.router.navigate(['/invoices', newId]);
              },
              error: (issueErr) => {
                this.saving.set(false);
                const issueMsg = issueErr.error?.details?.map((d: any) => `${d.path}: ${d.message}`).join('\n') || issueErr.error?.error || issueErr.error?.message;
                if (issueMsg) alert(`Invoice created as draft, but issue failed:\n${issueMsg}`);
                this.router.navigate(['/invoices', newId]);
              },
            });
          } else {
            this.saving.set(false);
            this.router.navigate(['/invoices', newId]);
          }
        },
        error: (err) => {
          this.saving.set(false);
          let msg = 'Failed to create tax invoice.';
          if (err.error?.details && Array.isArray(err.error.details) && err.error.details.length > 0) {
            msg = 'Validation Failed:\n' + err.error.details.map((d: any) => `• ${d.path || 'Field'}: ${d.message}`).join('\n');
          } else if (err.error?.error) {
            msg = err.error.error;
          } else if (err.error?.message) {
            msg = err.error.message;
          }
          alert(msg);
        },
      });
    }
  }
}
