import { Component, OnInit, ViewChild, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ApiService } from '../../core/services/api.service';
import { Customer, Quotation } from '../../core/models';
import { DateFilterBarComponent, DateFilterPayload } from '../../shared/components/date-filter-bar.component';

@Component({
  selector: 'app-quotation-list',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, DateFilterBarComponent],
  template: `
    <div class="quotations-page">
      <div class="page-header">
        <div>
          <h1 class="page-title">Quotations Register</h1>
          <p class="page-subtitle">Manage, revise, issue, preview, and convert customer quotations</p>
        </div>

        <div class="header-actions">
          <a routerLink="/quotations/new" class="btn btn-primary">
            <i class="fa fa-plus"></i> Create Quotation
          </a>
        </div>
      </div>

      <!-- Filters Bar -->
      <div class="card filter-card">
        <div class="filter-row">
          <div class="search-box">
            <i class="fa fa-search search-icon"></i>
            <input
              type="text"
              [(ngModel)]="searchQuery"
              (ngModelChange)="onSearchChange()"
              placeholder="Search by quote no, customer name, subject..."
              class="form-control with-icon"
            />
          </div>

          <div class="customer-filter-box">
            <select [(ngModel)]="selectedCustomerId" (change)="onCustomerChange()" class="form-control">
              <option [ngValue]="null">All Customers</option>
              @for (c of customers(); track c.id) {
                <option [ngValue]="c.id">
                  {{ c.name || c.customer_name }} ({{ c.customer_code }}{{ c.phone ? ' • ' + c.phone : '' }})
                </option>
              }
            </select>
          </div>

          <div class="status-tabs">
            @for (tab of statusTabs; track tab.value) {
              <button
                type="button"
                (click)="setStatus(tab.value)"
                [class.active]="selectedStatus() === tab.value"
                class="tab-btn"
              >
                {{ tab.label }}
              </button>
            }
          </div>
        </div>

        <div class="date-filter-divider">
          <app-date-filter-bar
            [autoApply]="true"
            (applied)="onDateApplied($event)"
            (reset)="onDateReset()"
          />
        </div>
      </div>

      <!-- Quotations Data Table -->
      <div class="card">
        @if (loading()) {
          <div class="loading-state">
            <i class="fa fa-spinner fa-spin fa-2x"></i>
            <p>Loading quotations...</p>
          </div>
        } @else {
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th class="col-docno">Doc. No</th>
                  <th class="col-date">Date</th>
                  <th class="col-customer">Customer</th>
                  <th class="col-subject">Quotation Title / Subject</th>
                  <th class="col-mode">Mode</th>
                  <th class="col-amount">Grand Total</th>
                  <th class="col-status">Status</th>
                  <th class="text-right col-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (q of quotations(); track q.id) {
                  <tr>
                    <td class="col-docno">
                      <a [routerLink]="['/quotations', q.id]" class="doc-link">
                        {{ q.quotation_number }}
                      </a>
                      @if (q.is_demo) {
                        <span class="demo-tag" title="Demo fixture from Q-508.docx">DEMO</span>
                      }
                    </td>
                    <td class="col-date">{{ q.document_date | date:'dd MMM yyyy' }}</td>
                    <td class="col-customer">
                      <strong>{{ q.customer_name }}</strong>
                      <div class="sub-text">{{ q.customer_phone }}</div>
                    </td>
                    <td class="col-subject">
                      <div class="quote-subject">{{ q.subject }}</div>
                      <div class="sub-text">{{ q.quotation_title }}</div>
                    </td>
                    <td class="col-mode">
                      <span class="mode-badge" [class.mode-pkg]="q.mode === 'PACKAGE'">
                        {{ q.mode }}
                      </span>
                    </td>
                    <td class="col-amount">
                      <strong class="price-val">₹{{ q.grand_total | number:'1.0-0' }}</strong>
                    </td>
                    <td class="col-status">
                      <span class="badge" [ngClass]="'badge-' + q.status.toLowerCase()">
                        {{ q.status }}
                      </span>
                    </td>
                    <td class="text-right actions-cell col-actions">
                      <a [routerLink]="['/quotations', q.id]" class="action-icon-btn" title="View details">
                        <i class="fa fa-eye"></i>
                      </a>
                      <button (click)="openPreview(q.id)" class="action-icon-btn" title="Live PDF Preview">
                        <i class="fa fa-file-pdf"></i>
                      </button>
                      <button (click)="downloadPdf(q.id, q.quotation_number)" class="action-icon-btn" title="Download PDF">
                        <i class="fa fa-download"></i>
                      </button>
                      <button (click)="deleteQuotation(q)" class="action-icon-btn" style="color: #dc2626;" title="Delete Quotation">
                        <i class="fa fa-trash"></i>
                      </button>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="8" class="empty-state">
                      <i class="fa fa-folder-open empty-icon"></i>
                      <p>No quotations found matching your criteria.</p>
                      <a routerLink="/quotations/new" class="btn btn-primary btn-sm mt-2">
                        Create Your First Quotation
                      </a>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>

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
              <button (click)="downloadPdf(previewQuoteId()!, 'quotation')" class="btn btn-primary btn-sm">
                <i class="fa fa-download"></i> Download PDF
              </button>
              <button (click)="closePreview()" class="btn btn-secondary btn-sm">Close</button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .quotations-page {
      max-width: 1400px;
      margin: 0 auto;
    }
    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      margin-bottom: 20px;
    }
    .page-title {
      font-size: clamp(20px, 2.2vw, 24px);
      font-weight: 700;
      color: var(--primary-navy);
    }
    .page-subtitle {
      font-size: 13px;
      color: var(--text-secondary);
      margin-top: 2px;
    }
    .filter-card {
      padding: 12px 18px;
      margin-bottom: 18px;
    }
    .filter-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
    }
    .search-box {
      position: relative;
      flex: 1 1 240px;
      max-width: 420px;
      min-width: 0;
    }
    .search-icon {
      position: absolute;
      left: 12px;
      top: 50%;
      transform: translateY(-50%);
      color: #94a3b8;
      font-size: 13px;
    }
    .with-icon {
      padding-left: 36px;
    }
    .customer-filter-box {
      flex: 1 1 220px;
      max-width: 300px;
      min-width: 0;
    }
    .date-filter-divider {
      margin-top: 12px;
      padding-top: 12px;
      border-top: 1px solid #e2e8f0;
    }
    .status-tabs {
      display: inline-flex;
      flex-wrap: wrap;
      max-width: 100%;
      gap: 5px;
      background: rgba(241, 245, 249, 0.9);
      padding: 4px;
      border-radius: 14px;
      border: 1px solid rgba(226, 232, 240, 0.9);
    }
    @media (max-width: 640px) {
      .search-box {
        max-width: 100%;
        flex-basis: 100%;
      }
      .status-tabs {
        width: 100%;
      }
      .tab-btn {
        flex: 1 1 auto;
        padding: 6px 10px;
      }
    }
    .tab-btn {
      padding: 6px 16px;
      font-size: 12px;
      font-weight: 700;
      border: none;
      background: transparent;
      color: var(--text-secondary);
      border-radius: var(--radius-pill);
      cursor: pointer;
      transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .tab-btn.active {
      background: linear-gradient(135deg, #0d2238 0%, #1e3a5f 100%);
      color: #fff;
      box-shadow: 0 2px 8px rgba(13, 34, 56, 0.25);
    }
    .data-table {
      width: 100%;
      min-width: 980px;
    }
    .data-table th, .data-table td {
      padding: 12px 10px;
    }
    .col-docno {
      width: 155px;
      white-space: nowrap;
    }
    .doc-link {
      font-family: 'JetBrains Mono', 'Consolas', monospace;
      font-weight: 700;
      color: #1e40af;
      font-size: 12.5px;
      text-decoration: none;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      padding: 3px 8px;
      border-radius: 6px;
      display: inline-block;
      white-space: nowrap;
      transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .doc-link:hover {
      background: #1e40af;
      color: #ffffff;
      border-color: #1e40af;
      transform: translateY(-1px);
      box-shadow: 0 2px 6px rgba(30, 64, 175, 0.25);
    }
    .col-date {
      width: 110px;
      white-space: nowrap;
      font-size: 12.5px;
      color: var(--text-secondary);
      font-weight: 500;
    }
    .col-customer {
      min-width: 130px;
    }
    .col-subject {
      max-width: 240px;
    }
    .col-mode {
      width: 85px;
      white-space: nowrap;
    }
    .col-amount {
      width: 105px;
      white-space: nowrap;
    }
    .col-status {
      width: 120px;
      white-space: nowrap;
    }
    .col-actions {
      width: 110px;
      white-space: nowrap;
      text-align: right;
    }
    .demo-tag {
      display: inline-block;
      margin-left: 6px;
      padding: 1px 5px;
      background: #fef3c7;
      color: #b45309;
      font-size: 9px;
      font-weight: 700;
      border-radius: 3px;
      border: 1px solid #fde68a;
    }
    .sub-text {
      font-size: 11.5px;
      color: var(--text-muted);
    }
    .quote-subject {
      font-weight: 500;
      color: var(--text-main);
      max-width: 320px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .mode-badge {
      font-size: 10.5px;
      font-weight: 600;
      padding: 2px 7px;
      border-radius: 4px;
      background: #e2e8f0;
      color: #475569;
    }
    .mode-pkg {
      background: #fef3c7;
      color: #b45309;
    }
    .price-val {
      font-size: 14px;
      color: var(--primary-navy);
    }
    .actions-cell {
      white-space: nowrap;
    }
    .actions-cell button, .actions-cell a {
      margin-left: 4px;
    }
    .loading-state, .empty-state {
      text-align: center;
      padding: 40px 20px;
      color: var(--text-muted);
    }
    .empty-icon {
      font-size: 36px;
      margin-bottom: 12px;
      color: #cbd5e1;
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
    .close-btn:hover {
      color: #0f172a;
    }
  `],
})
export class QuotationListComponent implements OnInit {
  private api = inject(ApiService);
  private sanitizer = inject(DomSanitizer);

  quotations = signal<Quotation[]>([]);
  customers = signal<Customer[]>([]);
  loading = signal(true);
  searchQuery = '';
  selectedCustomerId: number | null = null;
  selectedStatus = signal('');
  dateFilter = signal<DateFilterPayload>({ dateMode: 'all', filenamePeriod: 'All_Dates' });

  @ViewChild(DateFilterBarComponent) dateBar?: DateFilterBarComponent;

  statusTabs = [
    { label: 'All', value: '' },
    { label: 'Draft', value: 'DRAFT' },
    { label: 'Sent', value: 'SENT' },
    { label: 'Accepted', value: 'ACCEPTED' },
    { label: 'Converted', value: 'CONVERTED' },
  ];

  // Preview modal state
  previewModalOpen = signal(false);
  previewLoading = signal(false);
  previewSafeUrl = signal<SafeResourceUrl | null>(null);
  previewQuoteId = signal<number | null>(null);
  private currentBlobUrl: string | null = null;

  ngOnInit() {
    this.loadCustomers();
    this.loadQuotations();
  }

  loadCustomers() {
    this.api.getCustomers({ limit: 500, sortBy: 'name', sortOrder: 'ASC' }).subscribe({
      next: (res) => this.customers.set(res.data || []),
      error: () => {},
    });
  }

  onSearchChange() {
    this.loadQuotations();
  }

  onCustomerChange() {
    this.loadQuotations();
  }

  onDateApplied(payload: DateFilterPayload) {
    this.dateFilter.set(payload);
    this.loadQuotations();
  }

  onDateReset() {
    this.selectedCustomerId = null;
    this.selectedStatus.set('');
    this.searchQuery = '';
    this.dateFilter.set({ dateMode: 'all', filenamePeriod: 'All_Dates' });
    this.loadQuotations();
  }

  setStatus(status: string) {
    this.selectedStatus.set(status);
    this.loadQuotations();
  }

  loadQuotations() {
    this.loading.set(true);
    const params: any = {};
    if (this.searchQuery.trim()) params.search = this.searchQuery.trim();
    if (this.selectedStatus()) params.status = this.selectedStatus();
    if (this.selectedCustomerId) params.customerId = this.selectedCustomerId;

    const df = this.dateFilter();
    if (df.dateMode && df.dateMode !== 'all') {
      params.dateMode = df.dateMode;
      if (df.exactDate) params.exactDate = df.exactDate;
      if (df.month) params.month = df.month;
      if (df.year) params.year = df.year;
      if (df.startDate) params.startDate = df.startDate;
      if (df.endDate) params.endDate = df.endDate;
    }

    this.api.get<any>('/quotations', params).subscribe({
      next: (res) => {
        this.loading.set(false);
        if (res.success) {
          this.quotations.set(res.data);
        }
      },
      error: () => this.loading.set(false),
    });
  }

  openPreview(id: number) {
    this.previewQuoteId.set(id);
    this.previewModalOpen.set(true);
    this.previewLoading.set(true);

    this.api.getPreviewHtml(`/quotations/${id}/preview-html`).subscribe({
      next: (html) => {
        this.previewLoading.set(false);
        if (this.currentBlobUrl) {
          URL.revokeObjectURL(this.currentBlobUrl);
        }
        const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
        this.currentBlobUrl = URL.createObjectURL(blob);
        this.previewSafeUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(this.currentBlobUrl));
      },
      error: () => this.previewLoading.set(false),
    });
  }

  closePreview() {
    this.previewModalOpen.set(false);
    if (this.currentBlobUrl) {
      URL.revokeObjectURL(this.currentBlobUrl);
      this.currentBlobUrl = null;
    }
    this.previewSafeUrl.set(null);
    this.previewQuoteId.set(null);
  }

  downloadPdf(id: number, quoteNumber: string) {
    this.api.getPdfBlob(`/quotations/${id}/pdf`).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${quoteNumber.replace(/\|/g, '_')}.pdf`;
        a.click();
        window.URL.revokeObjectURL(url);
      },
      error: (err) => alert('Failed to download PDF. Please try again.'),
    });
  }

  deleteQuotation(q: Quotation) {
    if (!confirm(`Are you sure you want to delete quotation "${q.quotation_number}"?`)) {
      return;
    }
    this.api.deleteQuotation(q.id).subscribe({
      next: () => this.loadQuotations(),
      error: (err) => alert(err.error?.error || err.error?.message || 'Failed to delete quotation.'),
    });
  }
}
