import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { Payment } from '../../core/models';
import { CountUpDirective } from '../../shared/directives/count-up.directive';

@Component({
  selector: 'app-payment-list',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, CountUpDirective],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h2>Payment Ledger</h2>
          <p class="subtitle">Complete audit trail of all customer collections and payment receipts</p>
        </div>
      </div>

      <!-- Ledger Summary Stats -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-label">Total Collections</div>
          <div class="stat-val text-success" [appCountUp]="totalCollections()" countPrefix="₹" [countDecimals]="2">₹{{ totalCollections() | number:'1.2-2' }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Recorded Transactions</div>
          <div class="stat-val" [appCountUp]="payments().length">{{ payments().length }}</div>
        </div>
      </div>

      <!-- Search & Filters -->
      <div class="filter-card card">
        <div class="search-input-wrap">
          <i class="fa fa-search"></i>
          <input 
            type="text" 
            [(ngModel)]="searchQuery" 
            placeholder="Search by payment #, invoice #, customer or reference..." 
            class="form-control"
          />
        </div>
      </div>

      <!-- Payments Table -->
      <div class="table-card card">
        @if (loading()) {
          <div class="loading-state">
            <i class="fa fa-spinner fa-spin"></i> Loading payment records...
          </div>
        } @else if (filteredPayments().length === 0) {
          <div class="empty-state">
            <i class="fa fa-receipt empty-icon"></i>
            <h3>No payments recorded yet</h3>
            <p>Payments will appear here when recorded against issued invoices.</p>
          </div>
        } @else {
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th class="col-receipt">Receipt / Doc #</th>
                  <th class="col-date">Payment Date</th>
                  <th class="col-invoice">Invoice Ref</th>
                  <th class="col-customer">Customer Name</th>
                  <th class="col-method">Method</th>
                  <th class="col-ref">Bank / UTR Reference</th>
                  <th class="col-user">Recorded By</th>
                  <th class="col-status">Status</th>
                  <th class="text-right col-amount">Amount (₹)</th>
                  <th class="text-center col-actions">Receipt</th>
                </tr>
              </thead>
              <tbody>
                @for (p of filteredPayments(); track p.id) {
                  <tr [class.is-reversed-row]="p.status === 'REVERSED'">
                    <td class="col-receipt">
                      <span class="receipt-pill">{{ p.payment_number }}</span>
                    </td>
                    <td class="col-date">{{ p.payment_date | date:'dd MMM yyyy' }}</td>
                    <td class="col-invoice">
                      <a [routerLink]="['/invoices', p.invoice_id]" class="inv-pill-link">
                        <i class="fa fa-file-invoice"></i> {{ p.invoice_number || 'INV-' + p.invoice_id }}
                      </a>
                    </td>
                    <td class="col-customer"><strong>{{ p.customer_name || 'Customer' }}</strong></td>
                    <td class="col-method">
                      <span class="method-tag">{{ formatMethod(p.payment_method) }}</span>
                    </td>
                    <td class="col-ref">{{ p.transaction_reference || p.reference_number || '-' }}</td>
                    <td class="col-user">{{ p.recorded_by_name || '-' }}</td>
                    <td class="col-status">
                      <span class="pay-status-badge" [class.is-void]="p.status === 'REVERSED'">
                        {{ p.status === 'REVERSED' ? 'REVERSED / VOID' : 'RECORDED' }}
                      </span>
                    </td>
                    <td class="text-right col-amount amount-val" [class.amount-void]="p.status === 'REVERSED'">
                      ₹{{ p.amount | number:'1.2-2' }}
                    </td>
                    <td class="col-actions text-center">
                      <div class="receipt-actions-wrap">
                        <button
                          type="button"
                          class="btn-receipt-dl"
                          (click)="downloadReceipt(p)"
                          [disabled]="downloadingId() === p.id"
                          [title]="p.status === 'REVERSED' ? 'Download Void Audit Receipt' : 'Download Payment Receipt PDF'"
                        >
                          <i class="fa" [ngClass]="downloadingId() === p.id ? 'fa-spinner fa-spin' : 'fa-download'"></i>
                          {{ downloadingId() === p.id ? 'Generating...' : 'Download Receipt' }}
                        </button>
                        <button
                          type="button"
                          class="btn-receipt-print"
                          (click)="printReceipt(p)"
                          [disabled]="printingId() === p.id"
                          title="Print Receipt"
                        >
                          <i class="fa" [ngClass]="printingId() === p.id ? 'fa-spinner fa-spin' : 'fa-print'"></i>
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .page-container {
      max-width: 100%;
      margin: 0 auto;
    }

    .page-header {
      margin-bottom: 1.5rem;
    }

    .page-header h2 { margin: 0; color: var(--navy); }
    .subtitle { color: var(--text-muted); margin: 0.25rem 0 0; }

    .stats-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 250px), 1fr));
      max-width: 660px;
      gap: 1.25rem;
      margin-bottom: 1.5rem;
    }

    .stat-card {
      background: rgba(255, 255, 255, 0.9);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      padding: 18px 22px;
      border-radius: 16px;
      box-shadow: var(--shadow-sm);
      border: 1px solid rgba(226, 232, 240, 0.9);
      transition: all 0.22s ease;
    }

    .stat-card:hover {
      transform: translateY(-2px);
      box-shadow: var(--shadow-md);
      border-color: rgba(203, 213, 225, 0.95);
    }

    .stat-label {
      font-size: 0.8rem;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.5px;
      font-weight: 700;
    }

    .stat-val {
      font-size: 1.6rem;
      font-weight: 700;
      color: var(--navy);
      margin-top: 0.35rem;
    }

    .text-success { color: #059669; }

    .filter-card {
      padding: 1rem 1.25rem;
      margin-bottom: 1.5rem;
    }

    .search-input-wrap {
      position: relative;
    }

    .search-input-wrap i {
      position: absolute;
      left: 1rem;
      top: 50%;
      transform: translateY(-50%);
      color: var(--text-muted);
    }

    .search-input-wrap input {
      padding-left: 2.5rem;
    }

    .table-card { padding: 0; overflow: hidden; }

    .table-responsive {
      width: 100%;
      overflow-x: auto;
    }

    .data-table {
      width: 100%;
      table-layout: auto;
    }

    .data-table th, .data-table td {
      padding: 10px 6px;
      font-size: 12px;
    }

    .col-receipt {
      white-space: nowrap;
    }

    .receipt-pill {
      font-family: 'JetBrains Mono', 'Consolas', monospace;
      font-weight: 700;
      color: #1e3a8a;
      font-size: 12.5px;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      padding: 3px 9px;
      border-radius: 6px;
      display: inline-block;
      white-space: nowrap;
      letter-spacing: 0.3px;
    }

    .col-date {
      width: 96px;
      white-space: nowrap;
      font-size: 12px;
      color: var(--text-secondary);
      font-weight: 500;
    }

    .col-invoice {
      width: 130px;
      white-space: nowrap;
    }

    .inv-pill-link {
      font-family: 'JetBrains Mono', 'Consolas', monospace;
      font-weight: 700;
      color: #164DAB;
      font-size: 12px;
      background: #E7F0FD;
      border: 1px solid #D4E1F3;
      padding: 3px 9px;
      border-radius: 6px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      white-space: nowrap;
      text-decoration: none;
      transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    }

    .inv-pill-link:hover {
      background: #164DAB;
      color: #ffffff;
      border-color: #164DAB;
      transform: translateY(-1px);
      box-shadow: 0 2px 6px rgba(22, 77, 171, 0.25);
    }

    .col-customer {
      min-width: 115px;
    }

    .col-method {
      width: 105px;
      white-space: nowrap;
    }

    .method-tag {
      background: #f1f5f9;
      padding: 3px 9px;
      border-radius: 20px;
      font-size: 11.5px;
      font-weight: 600;
      color: #334155;
      border: 1px solid #e2e8f0;
      display: inline-block;
      white-space: nowrap;
    }

    .col-ref {
      min-width: 100px;
    }

    .col-user {
      min-width: 95px;
      white-space: nowrap;
    }

    .col-amount {
      width: 95px;
      white-space: nowrap;
      text-align: right;
    }

    .amount-val {
      color: #059669;
      font-weight: 700;
      font-size: 13.5px;
    }

    .amount-void {
      color: #dc2626;
      text-decoration: line-through;
    }

    .is-reversed-row {
      background: #fef2f2;
    }

    .col-status {
      white-space: nowrap;
    }

    .pay-status-badge {
      display: inline-block;
      font-size: 11px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 9999px;
      background: #dcfce7;
      color: #166534;
      border: 1px solid #bbf7d0;
    }

    .pay-status-badge.is-void {
      background: #fee2e2;
      color: #991b1b;
      border-color: #fca5a5;
    }

    .col-actions {
      white-space: nowrap;
      width: 155px;
    }

    .receipt-actions-wrap {
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }

    .btn-receipt-dl {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 4px 8px;
      font-size: 11px;
      font-weight: 600;
      color: #0d2238;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      border-radius: 6px;
      cursor: pointer;
      white-space: nowrap;
      transition: all 0.15s ease;
    }

    .btn-receipt-dl:hover:not(:disabled) {
      background: #0d2238;
      color: #ffffff;
      border-color: #0d2238;
    }

    .btn-receipt-dl:disabled {
      opacity: 0.65;
      cursor: not-allowed;
    }

    .btn-receipt-print {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 5px 8px;
      font-size: 12px;
      color: #475569;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .btn-receipt-print:hover:not(:disabled) {
      background: #e2e8f0;
      color: #0d2238;
    }

    .loading-state, .empty-state {
      text-align: center;
      padding: 3rem;
      color: var(--text-muted);
    }

    .empty-icon {
      font-size: 2.5rem;
      margin-bottom: 1rem;
      color: #cbd5e1;
    }
  `]
})
export class PaymentListComponent implements OnInit {
  private api = inject(ApiService);

  payments = signal<Payment[]>([]);
  loading = signal<boolean>(false);
  downloadingId = signal<number | null>(null);
  printingId = signal<number | null>(null);
  searchQuery = '';

  formatMethod(m: string | undefined): string {
    if (!m) return '-';
    const map: Record<string, string> = {
      'BANK_TRANSFER': 'Bank Transfer',
      'UPI': 'UPI',
      'CASH': 'Cash',
      'CHEQUE': 'Cheque',
      'CARD': 'Card',
      'CREDIT_CARD': 'Credit Card',
      'DEBIT_CARD': 'Debit Card',
      'ONLINE': 'Online Gateway'
    };
    return map[m.toUpperCase()] || m.replace(/_/g, ' ');
  }

  get totalCollections(): () => number {
    return () => this.payments().reduce((sum, p) => sum + Number(p.amount), 0);
  }

  get filteredPayments(): () => Payment[] {
    return () => {
      const q = this.searchQuery.toLowerCase().trim();
      if (!q) return this.payments();
      return this.payments().filter(p => 
        (p.payment_number && p.payment_number.toLowerCase().includes(q)) ||
        (p.invoice_number && p.invoice_number.toLowerCase().includes(q)) ||
        (p.customer_name && p.customer_name.toLowerCase().includes(q)) ||
        (p.transaction_reference && p.transaction_reference.toLowerCase().includes(q)) ||
        (p.reference_number && p.reference_number.toLowerCase().includes(q))
      );
    };
  }

  ngOnInit() {
    this.loadPayments();
  }

  loadPayments() {
    this.loading.set(true);
    this.api.getPayments().subscribe({
      next: (res) => {
        this.payments.set(res.data || []);
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Error loading payments', err);
        this.loading.set(false);
      }
    });
  }

  downloadReceipt(p: Payment) {
    if (!p?.id || this.downloadingId() === p.id) return;
    this.downloadingId.set(p.id);
    this.api.downloadPaymentReceiptPdf(
      p.id,
      p.payment_number,
      () => this.downloadingId.set(null),
      () => {
        this.downloadingId.set(null);
        alert('Failed to generate or download payment receipt. Please try again.');
      }
    );
  }

  printReceipt(p: Payment) {
    if (!p?.id || this.printingId() === p.id) return;
    this.printingId.set(p.id);
    this.api.getPaymentReceiptPreviewHtml(p.id).subscribe({
      next: (html) => {
        this.printingId.set(null);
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
        this.printingId.set(null);
        alert('Failed to prepare payment receipt for printing.');
      }
    });
  }
}
