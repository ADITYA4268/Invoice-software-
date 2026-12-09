import { Component, OnInit, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { CountUpDirective } from '../../shared/directives/count-up.directive';

@Component({
  selector: 'app-expense-list',
  standalone: true,
  imports: [CommonModule, FormsModule, CountUpDirective],
  template: `
    <div class="expenses-page">
      <div class="page-header">
        <div>
          <h1 class="page-title">Expenses Register</h1>
          <p class="page-subtitle">Track organization-specific operating expenses and vendor payments</p>
        </div>
        <button type="button" class="btn btn-primary" (click)="openForm()">
          <i class="fa fa-plus"></i> Record Expense
        </button>
      </div>

      <div class="summary-strip">
        <div class="summary-chip">
          <span>Total Recorded Expenses</span>
          <strong [appCountUp]="totalAmount()" countPrefix="₹" [countDecimals]="2">₹{{ totalAmount() | number:'1.2-2' }}</strong>
        </div>
        <div class="search-box">
          <i class="fa fa-search"></i>
          <input type="text" [(ngModel)]="search" (ngModelChange)="loadExpenses()" placeholder="Search expenses..." class="form-control" />
        </div>
      </div>

      <div class="card">
        @if (loading()) {
          <div class="loading-state"><i class="fa fa-spinner fa-spin"></i> Loading expenses...</div>
        } @else {
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Category</th>
                  <th>Vendor</th>
                  <th>Description</th>
                  <th>Mode</th>
                  <th class="text-right">Amount</th>
                  <th class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (e of expenses(); track e.id) {
                  <tr>
                    <td>{{ e.expense_date | date:'dd/MM/yyyy' }}</td>
                    <td><span class="cat-badge">{{ e.category }}</span></td>
                    <td>{{ e.vendor_name || '—' }}</td>
                    <td><strong>{{ e.description }}</strong></td>
                    <td>{{ e.payment_method }}</td>
                    <td class="text-right"><strong>₹{{ e.amount | number:'1.2-2' }}</strong></td>
                    <td class="text-right">
                      <button type="button" class="action-icon-btn" (click)="openForm(e)" title="Edit"><i class="fa fa-pen"></i></button>
                      <button type="button" class="action-icon-btn danger" (click)="deleteExpense(e.id)" title="Delete"><i class="fa fa-trash"></i></button>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="7" class="empty-state">No expenses recorded for this organization yet.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>

      @if (modalOpen()) {
        <div class="modal-overlay" (click)="modalOpen.set(false)">
          <div class="modal-dialog" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>{{ editingId() ? 'Edit Expense' : 'Record Expense' }}</h3>
              <button type="button" class="close-btn" (click)="modalOpen.set(false)">&times;</button>
            </div>
            <div class="modal-body">
              @if (errorMsg()) {
                <div class="error-banner">{{ errorMsg() }}</div>
              }
              <div class="form-row-2">
                <div class="form-group">
                  <label>Date*</label>
                  <input type="date" [(ngModel)]="form.expense_date" class="form-control" />
                </div>
                <div class="form-group">
                  <label>Category*</label>
                  <select [(ngModel)]="form.category" class="form-control">
                    <option value="General">General</option>
                    <option value="Office Supplies">Office Supplies</option>
                    <option value="Software & Cloud">Software &amp; Cloud</option>
                    <option value="Marketing & Ads">Marketing &amp; Ads</option>
                    <option value="Travel">Travel</option>
                    <option value="Utilities & Rent">Utilities &amp; Rent</option>
                    <option value="Professional Fees">Professional Fees</option>
                  </select>
                </div>
              </div>
              <div class="form-row-2">
                <div class="form-group">
                  <label>Amount (₹)*</label>
                  <input type="number" [(ngModel)]="form.amount" class="form-control" step="0.01" />
                </div>
                <div class="form-group">
                  <label>Payment Mode</label>
                  <select [(ngModel)]="form.payment_method" class="form-control">
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="UPI">UPI</option>
                    <option value="CASH">Cash</option>
                    <option value="CARD">Card</option>
                    <option value="CHEQUE">Cheque</option>
                  </select>
                </div>
              </div>
              <div class="form-group">
                <label>Vendor Name</label>
                <input type="text" [(ngModel)]="form.vendor_name" class="form-control" placeholder="e.g. AWS / Vendor" />
              </div>
              <div class="form-group">
                <label>Description*</label>
                <input type="text" [(ngModel)]="form.description" class="form-control" placeholder="What was this expense for?" />
              </div>
              <div class="form-group">
                <label>Reference #</label>
                <input type="text" [(ngModel)]="form.reference_number" class="form-control" />
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary btn-sm" (click)="modalOpen.set(false)">Cancel</button>
              <button type="button" class="btn btn-primary btn-sm" (click)="save()" [disabled]="saving()">
                {{ saving() ? 'Saving...' : 'Save Expense' }}
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .expenses-page { max-width: 1320px; margin: 0 auto; }
    .page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 12px; }
    .page-title { font-size: 22px; font-weight: 700; color: var(--primary-navy); }
    .page-subtitle { font-size: 13px; color: var(--text-secondary); }
    .summary-strip { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 16px; }
    .summary-chip { background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 16px; display: flex; gap: 12px; align-items: center; font-size: 13px; }
    .search-box { position: relative; min-width: 260px; }
    .search-box i { position: absolute; left: 10px; top: 50%; transform: translateY(-50%); color: #94a3b8; }
    .search-box input { padding-left: 32px; }
    .cat-badge { background: #f1f5f9; color: #334155; padding: 2px 8px; border-radius: 999px; font-size: 11.5px; font-weight: 600; }
    .data-table { width: 100%; border-collapse: collapse; }
    .data-table th, .data-table td { padding: 12px 10px; border-bottom: 1px solid #f1f5f9; font-size: 13px; }
    .data-table th { background: #f8fafc; text-align: left; font-size: 11.5px; color: #64748b; }
    .text-right { text-align: right; }
    .action-icon-btn { border: none; background: transparent; cursor: pointer; padding: 4px 7px; color: #475569; }
    .action-icon-btn.danger { color: #dc2626; }
    .loading-state, .empty-state { text-align: center; padding: 36px; color: #64748b; }
    .modal-overlay { position: fixed; inset: 0; background: rgba(15, 23, 42, 0.5); display: flex; align-items: center; justify-content: center; z-index: 1000; padding: 16px; }
    .modal-dialog { background: #fff; border-radius: 10px; width: 100%; max-width: 500px; max-height: 90vh; overflow-y: auto; }
    .modal-header { display: flex; justify-content: space-between; align-items: center; padding: 14px 18px; border-bottom: 1px solid #e2e8f0; }
    .modal-body { padding: 16px 18px; display: flex; flex-direction: column; gap: 12px; }
    .modal-footer { display: flex; justify-content: flex-end; gap: 10px; padding: 12px 18px; border-top: 1px solid #e2e8f0; }
    .form-row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .form-group label { display: block; font-size: 12px; font-weight: 600; margin-bottom: 4px; }
    .error-banner { background: #fef2f2; color: #b91c1c; padding: 8px 12px; border-radius: 6px; font-size: 12.5px; }
    .close-btn { border: none; background: transparent; font-size: 22px; cursor: pointer; }
  `],
})
export class ExpenseListComponent implements OnInit {
  private api = inject(ApiService);
  expenses = signal<any[]>([]);
  loading = signal(true);
  search = '';
  modalOpen = signal(false);
  saving = signal(false);
  editingId = signal<number | null>(null);
  errorMsg = signal<string | null>(null);

  form: any = {
    expense_date: new Date().toISOString().substring(0, 10),
    category: 'General',
    vendor_name: '',
    description: '',
    amount: 0,
    payment_method: 'BANK_TRANSFER',
    reference_number: '',
  };

  totalAmount = computed(() =>
    this.expenses().reduce((s, e) => s + Number(e.amount || 0), 0)
  );

  ngOnInit() {
    this.loadExpenses();
  }

  loadExpenses() {
    this.loading.set(true);
    this.api.getExpenses({ search: this.search.trim() || undefined }).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.expenses.set(res.data || []);
      },
      error: () => this.loading.set(false),
    });
  }

  openForm(row?: any) {
    this.errorMsg.set(null);
    if (row) {
      this.editingId.set(row.id);
      this.form = {
        expense_date: String(row.expense_date).substring(0, 10),
        category: row.category || 'General',
        vendor_name: row.vendor_name || '',
        description: row.description || '',
        amount: Number(row.amount || 0),
        payment_method: row.payment_method || 'BANK_TRANSFER',
        reference_number: row.reference_number || '',
      };
    } else {
      this.editingId.set(null);
      this.form = {
        expense_date: new Date().toISOString().substring(0, 10),
        category: 'General',
        vendor_name: '',
        description: '',
        amount: 0,
        payment_method: 'BANK_TRANSFER',
        reference_number: '',
      };
    }
    this.modalOpen.set(true);
  }

  save() {
    if (this.saving()) return;
    this.saving.set(true);
    this.errorMsg.set(null);
    const req$ = this.editingId()
      ? this.api.updateExpense(this.editingId()!, this.form)
      : this.api.createExpense(this.form);

    req$.subscribe({
      next: () => {
        this.saving.set(false);
        this.modalOpen.set(false);
        this.loadExpenses();
      },
      error: (err) => {
        this.saving.set(false);
        this.errorMsg.set(err?.error?.message || 'Failed to save expense.');
      },
    });
  }

  deleteExpense(id: number) {
    if (!confirm('Delete this expense entry?')) return;
    this.api.deleteExpense(id).subscribe({
      next: () => this.loadExpenses(),
      error: (err) => alert(err?.error?.message || 'Failed to delete expense.'),
    });
  }
}
