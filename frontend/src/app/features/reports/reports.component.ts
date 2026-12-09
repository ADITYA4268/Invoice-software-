import { Component, OnInit, ViewChild, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { Customer } from '../../core/models';
import { DateFilterBarComponent, DateFilterPayload } from '../../shared/components/date-filter-bar.component';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, DateFilterBarComponent],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h2>Business Reports &amp; Registers</h2>
          <p class="subtitle">Comprehensive financial summaries, quotation conversions, customer statements, and tax audits</p>
        </div>
        @if (activeReport() === 'statement') {
          <button
            type="button"
            (click)="downloadStatementPdf()"
            class="btn btn-primary"
            [disabled]="downloadingStatement()"
          >
            <i class="fa" [ngClass]="downloadingStatement() ? 'fa-spinner fa-spin' : 'fa-file-pdf'"></i>
            {{ downloadingStatement() ? 'Generating Statement PDF...' : 'Download Customer Statement' }}
          </button>
        } @else {
          <button (click)="exportCsv()" class="btn btn-secondary">
            <i class="fa fa-file-csv"></i> Export Active Report (CSV)
          </button>
        }
      </div>

      <!-- Report Tabs -->
      <div class="report-tabs">
        <button 
          (click)="switchReport('quotations')" 
          class="tab-btn" 
          [class.active]="activeReport() === 'quotations'">
          <i class="fa fa-file-lines"></i> Quotation Register
        </button>
        <button 
          (click)="switchReport('invoices')" 
          class="tab-btn" 
          [class.active]="activeReport() === 'invoices'">
          <i class="fa fa-file-invoice"></i> Invoice Register
        </button>
        <button 
          (click)="switchReport('customers')" 
          class="tab-btn" 
          [class.active]="activeReport() === 'customers'">
          <i class="fa fa-users"></i> Customer Ledger Summary
        </button>
        <button 
          (click)="switchReport('statement')" 
          class="tab-btn" 
          [class.active]="activeReport() === 'statement'">
          <i class="fa fa-file-contract"></i> Customer Statement
        </button>
        <button 
          (click)="switchReport('payments')" 
          class="tab-btn" 
          [class.active]="activeReport() === 'payments'">
          <i class="fa fa-receipt"></i> Payment Collections
        </button>
        <button 
          (click)="switchReport('outstanding')" 
          class="tab-btn" 
          [class.active]="activeReport() === 'outstanding'">
          <i class="fa fa-clock"></i> Outstanding &amp; Overdue
        </button>
      </div>

      <!-- Date Filter Bar (for date-range reports) -->
      @if (activeReport() !== 'customers' && activeReport() !== 'statement') {
        <div class="filter-card card">
          <div class="date-filter-row">
            <div class="form-group-inline">
              <label>From Date:</label>
              <input type="date" [(ngModel)]="startDate" (change)="loadActiveReport()" class="form-control" />
            </div>
            <div class="form-group-inline">
              <label>To Date:</label>
              <input type="date" [(ngModel)]="endDate" (change)="loadActiveReport()" class="form-control" />
            </div>
            <button (click)="clearDates()" class="btn btn-secondary btn-sm">Clear Filter</button>
          </div>
        </div>
      }

      <!-- Customer Statement Filters & Output -->
      @if (activeReport() === 'statement') {
        <div class="filter-card card stmt-filter-card">
          <div class="stmt-top-row">
            <div class="stmt-cust-wrap">
              <label class="stmt-label">Select Customer *</label>
              <div class="stmt-cust-row">
                <select [(ngModel)]="statementCustomerId" (change)="onStatementCustomerChange()" class="form-control stmt-cust-select">
                  <option [ngValue]="null">-- Select Customer --</option>
                  @for (c of customers(); track c.id) {
                    <option [ngValue]="c.id">
                      {{ c.name || c.customer_name }} ({{ c.customer_code }}{{ c.phone ? ' • ' + c.phone : '' }})
                    </option>
                  }
                </select>
                @if (statementCustomerId) {
                  <button type="button" (click)="clearStatementCustomer()" class="btn btn-secondary btn-sm" title="Clear selected customer">
                    <i class="fa fa-times"></i>
                  </button>
                }
              </div>
            </div>
          </div>

          <div class="stmt-date-row">
            <app-date-filter-bar
              #stmtDateBar
              (applied)="onStatementDateApplied($event)"
              (reset)="onStatementReset()"
            />
          </div>
        </div>

        @if (statementError()) {
          <div class="stmt-alert-error">
            <i class="fa fa-exclamation-triangle"></i> {{ statementError() }}
          </div>
        }

        @if (statementLoading()) {
          <div class="table-card card">
            <div class="loading-state">
              <i class="fa fa-spinner fa-spin"></i> Generating customer statement...
            </div>
          </div>
        } @else if (!statement()) {
          <div class="table-card card">
            <div class="stmt-empty-box">
              <i class="fa fa-file-contract empty-stmt-icon"></i>
              <h3>Customer Statement</h3>
              <p>Select a customer and choose a reporting date filter, then click <strong>Apply Filter</strong> to view Quotations and Invoices or click <strong>Download Customer Statement</strong> for PDF export.</p>
            </div>
          </div>
        } @else {
          <!-- Statement Summary Cards (Separate Quotation & Invoice Totals) -->
          <div class="stmt-summary-grid">
            <div class="stmt-sum-card">
              <div class="stmt-sum-label">Customer</div>
              <div class="stmt-sum-main">{{ statement()!.customer.name }}</div>
              <div class="stmt-sum-sub">{{ statement()!.customer.customer_code }} &bull; {{ statement()!.period.periodLabel }}</div>
            </div>
            <div class="stmt-sum-card">
              <div class="stmt-sum-label">Quotations ({{ statement()!.summary.totalQuotations }})</div>
              <div class="stmt-sum-main">₹{{ statement()!.summary.totalQuotationAmount | number:'1.2-2' }}</div>
              <div class="stmt-sum-sub">Separate pipeline total (not billed obligation)</div>
            </div>
            <div class="stmt-sum-card">
              <div class="stmt-sum-label">Invoices ({{ statement()!.summary.totalInvoices }})</div>
              <div class="stmt-sum-main text-success">₹{{ statement()!.summary.totalInvoiceAmount | number:'1.2-2' }}</div>
              <div class="stmt-sum-sub">Tax: ₹{{ statement()!.summary.totalInvoiceTax | number:'1.2-2' }}</div>
            </div>
          </div>

          @if (statement()!.quotations.length === 0 && statement()!.invoices.length === 0) {
            <div class="table-card card">
              <div class="stmt-empty-box">
                <i class="fa fa-folder-open empty-stmt-icon"></i>
                <h3>No quotation or invoice records found</h3>
                <p>No quotation or invoice records found for the selected customer and date range.</p>
              </div>
            </div>
          } @else {
            <!-- Section A: Quotations -->
            <div class="table-card card stmt-section-card">
              <div class="stmt-section-hdr">
                <span>Section A — Quotations ({{ statement()!.summary.totalQuotations }})</span>
                <span class="stmt-hdr-total">Total: ₹{{ statement()!.summary.totalQuotationAmount | number:'1.2-2' }}</span>
              </div>
              @if (statement()!.quotations.length === 0) {
                <div class="stmt-none">No quotations found for the selected period.</div>
              } @else {
                <div class="table-responsive">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Quotation No</th>
                        <th>Date</th>
                        <th>Customer Name</th>
                        <th>Title / Reference</th>
                        <th class="text-right">Amount (₹)</th>
                        <th class="text-right">Tax (₹)</th>
                        <th class="text-right">Total (₹)</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (q of statement()!.quotations; track q.id) {
                        <tr>
                          <td style="white-space: nowrap;">
                            <a [routerLink]="['/quotations', q.id]" class="stmt-doc-link">{{ q.quotation_number }}</a>
                          </td>
                          <td style="white-space: nowrap;">{{ q.document_date | date:'dd MMM yyyy' }}</td>
                          <td>{{ q.customer_name }}</td>
                          <td>{{ q.quotation_title }}{{ q.subject && q.subject !== q.quotation_title ? ' — ' + q.subject : '' }}</td>
                          <td class="text-right" style="white-space: nowrap;">₹{{ q.subtotal | number:'1.2-2' }}</td>
                          <td class="text-right" style="white-space: nowrap;">₹{{ q.tax_amount | number:'1.2-2' }}</td>
                          <td class="text-right font-bold" style="white-space: nowrap;">₹{{ q.grand_total | number:'1.2-2' }}</td>
                          <td><span class="badge" [ngClass]="'badge-' + q.status.toLowerCase()">{{ q.status }}</span></td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </div>

            <!-- Section B: Invoices -->
            <div class="table-card card stmt-section-card">
              <div class="stmt-section-hdr">
                <span>Section B — Invoices ({{ statement()!.summary.totalInvoices }})</span>
                <span class="stmt-hdr-total">Total: ₹{{ statement()!.summary.totalInvoiceAmount | number:'1.2-2' }}</span>
              </div>
              @if (statement()!.invoices.length === 0) {
                <div class="stmt-none">No invoices found for the selected period.</div>
              } @else {
                <div class="table-responsive">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Invoice No</th>
                        <th>Issue Date</th>
                        <th>Customer Name</th>
                        <th>Reference / PO</th>
                        <th class="text-right">Amount (₹)</th>
                        <th class="text-right">Tax (₹)</th>
                        <th class="text-right">Total (₹)</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (inv of statement()!.invoices; track inv.id) {
                        <tr>
                          <td style="white-space: nowrap;">
                            <a [routerLink]="['/invoices', inv.id]" class="stmt-doc-link stmt-inv-link">{{ inv.invoice_number }}</a>
                          </td>
                          <td style="white-space: nowrap;">{{ inv.issue_date | date:'dd MMM yyyy' }}</td>
                          <td>{{ inv.customer_name }}</td>
                          <td>{{ inv.source_quotation_number ? 'Quote: ' + inv.source_quotation_number : (inv.po_number || inv.invoice_type) }}</td>
                          <td class="text-right" style="white-space: nowrap;">₹{{ inv.taxable_amount | number:'1.2-2' }}</td>
                          <td class="text-right" style="white-space: nowrap;">₹{{ inv.total_tax_amount | number:'1.2-2' }}</td>
                          <td class="text-right font-bold" style="white-space: nowrap;">₹{{ inv.grand_total | number:'1.2-2' }}</td>
                          <td><span class="badge" [ngClass]="'badge-' + (inv.payment_status || inv.status).toLowerCase()">{{ inv.payment_status || inv.status }}</span></td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </div>
          }
        }
      }

      <!-- Report Content Tables -->
      @if (activeReport() !== 'statement') {
      <div class="table-card card">
        @if (loading()) {
          <div class="loading-state">
            <i class="fa fa-spinner fa-spin"></i> Generating report...
          </div>
        } @else {
          <!-- 1. Quotations Register -->
          @if (activeReport() === 'quotations') {
            <table class="data-table">
              <thead>
                <tr>
                  <th>Doc #</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th>Title / Subject</th>
                  <th>Mode</th>
                  <th>Status</th>
                  <th class="text-right">Total Value (₹)</th>
                </tr>
              </thead>
              <tbody>
                @for (row of reportData(); track row.id) {
                  <tr>
                    <td style="white-space: nowrap; font-family: 'JetBrains Mono', 'Consolas', monospace; font-weight: 700; color: #1e40af;">{{ row.quotation_number }}</td>
                    <td style="white-space: nowrap;">{{ row.document_date | date:'dd MMM yyyy' }}</td>
                    <td>{{ row.customer_name }}</td>
                    <td>{{ row.quotation_title }}</td>
                    <td><span class="mode-tag">{{ row.template_mode }}</span></td>
                    <td><span class="badge" [ngClass]="'badge-' + row.status.toLowerCase()">{{ row.status }}</span></td>
                    <td class="text-right font-bold" style="white-space: nowrap;">₹{{ row.grand_total | number:'1.2-2' }}</td>
                  </tr>
                }
              </tbody>
            </table>
          }

          <!-- 2. Invoice Register -->
          @if (activeReport() === 'invoices') {
            <table class="data-table">
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th>Due Date</th>
                  <th>GSTIN</th>
                  <th class="text-right">Taxable (₹)</th>
                  <th class="text-right">Grand Total (₹)</th>
                  <th class="text-right">Paid (₹)</th>
                  <th class="text-right">Balance Due (₹)</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                @for (row of reportData(); track row.id) {
                  <tr>
                    <td style="white-space: nowrap; font-family: 'JetBrains Mono', 'Consolas', monospace; font-weight: 700; color: #065f46;">{{ row.invoice_number }}</td>
                    <td style="white-space: nowrap;">{{ row.document_date | date:'dd MMM yyyy' }}</td>
                    <td>{{ row.customer_name }}</td>
                    <td style="white-space: nowrap;">{{ row.due_date ? (row.due_date | date:'dd MMM yyyy') : 'Immediate' }}</td>
                    <td>{{ row.customer_gstin || '-' }}</td>
                    <td class="text-right" style="white-space: nowrap;">₹{{ row.taxable_amount | number:'1.2-2' }}</td>
                    <td class="text-right font-bold" style="white-space: nowrap;">₹{{ row.grand_total | number:'1.2-2' }}</td>
                    <td class="text-right text-success" style="white-space: nowrap;">₹{{ row.amount_paid | number:'1.2-2' }}</td>
                    <td class="text-right font-bold" [class.text-warning]="row.balance_due > 0" style="white-space: nowrap;">₹{{ row.balance_due | number:'1.2-2' }}</td>
                    <td><span class="badge" [ngClass]="'badge-' + row.payment_status.toLowerCase()">{{ row.payment_status }}</span></td>
                  </tr>
                }
              </tbody>
            </table>
          }

          <!-- 3. Customer Ledger Summary -->
          @if (activeReport() === 'customers') {
            <table class="data-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Customer Name</th>
                  <th>Contact Person</th>
                  <th>Mobile</th>
                  <th>GSTIN</th>
                  <th class="text-right">Invoices Count</th>
                  <th class="text-right">Total Invoiced (₹)</th>
                  <th class="text-right">Total Paid (₹)</th>
                  <th class="text-right">Outstanding (₹)</th>
                </tr>
              </thead>
              <tbody>
                @for (row of reportData(); track row.id) {
                  <tr>
                    <td><strong>{{ row.customer_code }}</strong></td>
                    <td><strong>{{ row.customer_name }}</strong></td>
                    <td>{{ row.contact_person || '-' }}</td>
                    <td>{{ row.mobile || '-' }}</td>
                    <td>{{ row.gstin || '-' }}</td>
                    <td class="text-right">{{ row.invoice_count || 0 }}</td>
                    <td class="text-right">₹{{ (row.total_invoiced || 0) | number:'1.2-2' }}</td>
                    <td class="text-right text-success">₹{{ (row.total_paid || 0) | number:'1.2-2' }}</td>
                    <td class="text-right font-bold" [class.text-warning]="(row.total_outstanding || 0) > 0">
                      ₹{{ (row.total_outstanding || 0) | number:'1.2-2' }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          }

          <!-- 4. Payment Collections -->
          @if (activeReport() === 'payments') {
            <table class="data-table">
              <thead>
                <tr>
                  <th>Payment Ref #</th>
                  <th>Date</th>
                  <th>Invoice Ref</th>
                  <th>Customer</th>
                  <th>Method</th>
                  <th>Bank / UTR Ref</th>
                  <th>Recorded By</th>
                  <th class="text-right">Amount Received (₹)</th>
                </tr>
              </thead>
              <tbody>
                @for (row of reportData(); track row.id) {
                  <tr>
                    <td><strong>{{ row.payment_number }}</strong></td>
                    <td>{{ row.payment_date | date:'dd-MM-yyyy' }}</td>
                    <td>{{ row.invoice_number }}</td>
                    <td>{{ row.customer_name }}</td>
                    <td><span class="mode-tag">{{ row.payment_method }}</span></td>
                    <td>{{ row.transaction_reference || '-' }}</td>
                    <td>{{ row.recorded_by_name || '-' }}</td>
                    <td class="text-right text-success font-bold">₹{{ row.amount | number:'1.2-2' }}</td>
                  </tr>
                }
              </tbody>
            </table>
          }

          <!-- 5. Outstanding & Overdue -->
          @if (activeReport() === 'outstanding') {
            <table class="data-table">
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>Document Date</th>
                  <th>Due Date</th>
                  <th>Customer Name</th>
                  <th>Contact Phone</th>
                  <th class="text-right">Total Invoiced (₹)</th>
                  <th class="text-right">Amount Paid (₹)</th>
                  <th class="text-right">Balance Due (₹)</th>
                  <th>Payment Status</th>
                </tr>
              </thead>
              <tbody>
                @for (row of reportData(); track row.id) {
                  <tr>
                    <td style="white-space: nowrap; font-family: 'JetBrains Mono', 'Consolas', monospace; font-weight: 700; color: #065f46;">{{ row.invoice_number }}</td>
                    <td style="white-space: nowrap;">{{ row.document_date | date:'dd MMM yyyy' }}</td>
                    <td style="white-space: nowrap;">{{ row.due_date ? (row.due_date | date:'dd MMM yyyy') : 'Immediate' }}</td>
                    <td><strong>{{ row.customer_name }}</strong></td>
                    <td>{{ row.customer_mobile || '-' }}</td>
                    <td class="text-right" style="white-space: nowrap;">₹{{ row.grand_total | number:'1.2-2' }}</td>
                    <td class="text-right text-success" style="white-space: nowrap;">₹{{ row.amount_paid | number:'1.2-2' }}</td>
                    <td class="text-right font-bold text-warning" style="white-space: nowrap;">₹{{ row.balance_due | number:'1.2-2' }}</td>
                    <td><span class="badge" [ngClass]="'badge-' + row.payment_status.toLowerCase()">{{ row.payment_status }}</span></td>
                  </tr>
                }
              </tbody>
            </table>
          }
        }
      </div>
      }
    </div>
  `,
  styles: [`
    .page-container {
      max-width: 1250px;
      margin: 0 auto;
    }

    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      margin-bottom: 1.5rem;
    }

    .page-header h2 { margin: 0; color: var(--navy); }
    .subtitle { color: var(--text-muted); margin: 0.25rem 0 0; }

    .report-tabs {
      display: flex;
      gap: 0.5rem;
      margin-bottom: 1.5rem;
      border-bottom: 2px solid #e2e8f0;
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
    }

    .tab-btn {
      padding: 0.75rem 1.25rem;
      background: none;
      border: none;
      font-size: 0.9rem;
      font-weight: 600;
      color: #64748b;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 0.5rem;
      border-bottom: 3px solid transparent;
      margin-bottom: -2px;
      white-space: nowrap;
    }

    .tab-btn.active {
      color: var(--navy);
      border-bottom-color: var(--gold);
    }

    .filter-card {
      padding: 1rem 1.25rem;
      margin-bottom: 1.5rem;
    }

    .date-filter-row {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 1rem;
    }

    .form-group-inline {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--navy);
      flex: 1 1 200px;
      min-width: 0;
    }

    .table-card { padding: 0; overflow-x: auto; -webkit-overflow-scrolling: touch; }
    .table-card .data-table { min-width: 780px; }

    .mode-tag {
      background: #f1f5f9;
      padding: 0.15rem 0.5rem;
      border-radius: 4px;
      font-size: 0.75rem;
      font-weight: 600;
      color: #475569;
    }

    .font-bold { font-weight: 700; }
    .text-success { color: #059669; }
    .text-warning { color: #d97706; }

    .loading-state {
      text-align: center;
      padding: 3rem;
      color: var(--text-muted);
    }

    .stmt-filter-card { display: flex; flex-direction: column; gap: 12px; }
    .stmt-cust-wrap { display: flex; flex-direction: column; gap: 4px; max-width: 480px; }
    .stmt-label { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.4px; color: var(--text-secondary); }
    .stmt-cust-row { display: flex; align-items: center; gap: 8px; }
    .stmt-cust-select { flex: 1; }
    .stmt-date-row { border-top: 1px solid #e2e8f0; padding-top: 12px; }
    .stmt-alert-error { margin-bottom: 1rem; padding: 0.75rem 1rem; border-radius: 8px; background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; font-weight: 600; font-size: 0.9rem; display: flex; align-items: center; gap: 8px; }
    .stmt-empty-box { text-align: center; padding: 3rem 1.5rem; color: var(--text-muted); }
    .empty-stmt-icon { font-size: 2.5rem; color: #cbd5e1; margin-bottom: 0.75rem; }
    .stmt-summary-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); gap: 1rem; margin-bottom: 1.25rem; }
    .stmt-sum-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 18px; border-left: 4px solid var(--navy); }
    .stmt-sum-label { font-size: 11.5px; font-weight: 700; text-transform: uppercase; color: #64748b; }
    .stmt-sum-main { font-size: 1.35rem; font-weight: 800; color: var(--navy); margin-top: 4px; }
    .stmt-sum-sub { font-size: 11.5px; color: #64748b; margin-top: 2px; }
    .stmt-section-card { margin-bottom: 1.25rem; }
    .stmt-section-hdr { display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; background: #f8fafc; border-bottom: 1px solid #e2e8f0; font-weight: 700; color: var(--navy); }
    .stmt-hdr-total { font-family: 'Consolas', monospace; font-size: 0.95rem; }
    .stmt-none { padding: 1.25rem; text-align: center; color: #64748b; font-size: 0.9rem; }
    .stmt-doc-link { font-family: 'JetBrains Mono', monospace; font-weight: 700; color: #1e40af; text-decoration: none; }
    .stmt-inv-link { color: #065f46; }
  `]
})
export class ReportsComponent implements OnInit {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);

  activeReport = signal<'quotations' | 'invoices' | 'customers' | 'statement' | 'payments' | 'outstanding'>('quotations');
  reportData = signal<any[]>([]);
  loading = signal<boolean>(false);

  customers = signal<Customer[]>([]);
  statementCustomerId: number | null = null;
  statementDatePayload = signal<DateFilterPayload>({ dateMode: 'all', filenamePeriod: 'All_Dates' });
  statement = signal<any | null>(null);
  statementLoading = signal<boolean>(false);
  statementError = signal<string | null>(null);
  downloadingStatement = signal<boolean>(false);

  @ViewChild('stmtDateBar') stmtDateBar?: DateFilterBarComponent;

  startDate = '';
  endDate = '';

  ngOnInit() {
    this.api.getCustomers({ limit: 500, sortBy: 'name', sortOrder: 'ASC' }).subscribe({
      next: (res) => this.customers.set(res.data || []),
      error: () => {},
    });

    this.route.queryParamMap.subscribe((params) => {
      const tab = params.get('tab');
      const cid = params.get('customerId');
      if (tab === 'statement') {
        this.activeReport.set('statement');
        if (cid && Number(cid) > 0) {
          this.statementCustomerId = Number(cid);
          this.loadCustomerStatement();
        }
        return;
      }
      this.loadActiveReport();
    });
  }

  switchReport(rep: 'quotations' | 'invoices' | 'customers' | 'statement' | 'payments' | 'outstanding') {
    this.activeReport.set(rep);
    this.statementError.set(null);
    if (rep !== 'statement') {
      this.loadActiveReport();
    }
  }

  clearStatementCustomer() {
    this.statementCustomerId = null;
    this.statement.set(null);
    this.statementError.set(null);
  }

  onStatementCustomerChange() {
    this.statementError.set(null);
    if (!this.statementCustomerId) {
      this.statement.set(null);
      return;
    }
    this.loadCustomerStatement();
  }

  onStatementDateApplied(payload: DateFilterPayload) {
    this.statementDatePayload.set(payload);
    this.loadCustomerStatement();
  }

  onStatementReset() {
    this.statementCustomerId = null;
    this.statementDatePayload.set({ dateMode: 'all', filenamePeriod: 'All_Dates' });
    this.statement.set(null);
    this.statementError.set(null);
  }

  private buildStatementParams(payload: DateFilterPayload): Record<string, any> {
    const params: Record<string, any> = {
      customerId: this.statementCustomerId,
      dateMode: payload.dateMode,
    };
    if (payload.exactDate) params['exactDate'] = payload.exactDate;
    if (payload.month) params['month'] = payload.month;
    if (payload.year) params['year'] = payload.year;
    if (payload.startDate) params['startDate'] = payload.startDate;
    if (payload.endDate) params['endDate'] = payload.endDate;
    return params;
  }

  loadCustomerStatement() {
    this.statementError.set(null);
    if (!this.statementCustomerId) {
      this.statementError.set('Please select a customer to generate the statement.');
      this.statement.set(null);
      return;
    }

    const payload = this.stmtDateBar?.buildPayload() ?? this.statementDatePayload();
    if (!payload) return;
    this.statementDatePayload.set(payload);

    this.statementLoading.set(true);
    this.api.getCustomerStatement(this.buildStatementParams(payload)).subscribe({
      next: (res) => {
        this.statement.set(res.data || null);
        this.statementLoading.set(false);
      },
      error: (err) => {
        this.statementLoading.set(false);
        this.statementError.set(err.error?.error || err.error?.message || 'Failed to load customer statement.');
      },
    });
  }

  downloadStatementPdf() {
    this.statementError.set(null);
    if (!this.statementCustomerId) {
      this.statementError.set('Please select a customer before downloading the statement.');
      return;
    }

    const payload = this.stmtDateBar?.buildPayload() ?? this.statementDatePayload();
    if (!payload) return;
    this.statementDatePayload.set(payload);

    const cur = this.statement();
    if (
      cur &&
      cur.customer?.id === this.statementCustomerId &&
      cur.quotations?.length === 0 &&
      cur.invoices?.length === 0
    ) {
      this.statementError.set('No quotation or invoice records found for the selected customer and date range.');
      return;
    }

    const cust = this.customers().find((c) => c.id === this.statementCustomerId);
    const safeCust =
      (cust?.name || cust?.customer_name || 'Customer')
        .trim()
        .replace(/[^a-zA-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'Customer';
    const filename = `Customer_Statement_${safeCust}_${payload.filenamePeriod}.pdf`;

    this.downloadingStatement.set(true);
    this.api.getCustomerStatementPdfBlob(this.buildStatementParams(payload)).subscribe({
      next: (blob) => {
        this.downloadingStatement.set(false);
        this.api.saveBlobDownload(blob, filename);
      },
      error: async (err) => {
        this.downloadingStatement.set(false);
        let msg = 'No quotation or invoice records found for the selected customer and date range.';
        if (err?.error instanceof Blob) {
          try {
            const parsed = JSON.parse(await err.error.text());
            if (parsed?.error || parsed?.message) msg = parsed.error || parsed.message;
          } catch {}
        } else if (err?.error?.error || err?.error?.message) {
          msg = err.error.error || err.error.message;
        }
        this.statementError.set(msg);
      },
    });
  }

  clearDates() {
    this.startDate = '';
    this.endDate = '';
    this.loadActiveReport();
  }

  loadActiveReport() {
    this.loading.set(true);
    const params: any = {};
    if (this.startDate) params.startDate = this.startDate;
    if (this.endDate) params.endDate = this.endDate;

    this.api.getReports(this.activeReport(), params).subscribe({
      next: (res) => {
        this.reportData.set(res.data || []);
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Error fetching report', err);
        this.loading.set(false);
      }
    });
  }

  exportCsv() {
    const data = this.reportData();
    if (!data || data.length === 0) {
      alert('No data to export.');
      return;
    }

    const headers = Object.keys(data[0]);
    const csvRows = [
      headers.join(','),
      ...data.map(row => 
        headers.map(field => {
          const val = row[field] === null || row[field] === undefined ? '' : String(row[field]);
          return `"${val.replace(/"/g, '""')}"`;
        }).join(',')
      )
    ];

    const blob = new Blob([csvRows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sedna_${this.activeReport()}_report_${new Date().toISOString().substring(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
