import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { Customer } from '../../core/models';
import { CustomerFormModalComponent } from './customer-form-modal.component';
import { CustomerProfilePanelComponent } from './customer-profile-panel.component';

@Component({
  selector: 'app-customer-list',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, CustomerFormModalComponent, CustomerProfilePanelComponent],
  template: `
    <div class="page-container" [class.has-profile]="selectedCustomerId() !== null">
      <div class="master-detail-layout">
      <div class="master-pane">
      <div class="page-header">
        <div>
          <h2>Customers Directory</h2>
          <p class="subtitle">Manage business clients, billing profiles, and contact details</p>
        </div>
        <button (click)="openCreateModal()" class="btn btn-primary">
          <i class="fa fa-user-plus"></i> Add New Customer
        </button>
      </div>

      <!-- Filters Row -->
      <div class="filter-card card">
        <div class="search-input-wrap">
          <i class="fa fa-search"></i>
          <input 
            type="text" 
            [(ngModel)]="searchQuery" 
            (ngModelChange)="onSearch()" 
            placeholder="Search by name, code, email, phone, or GSTIN..." 
            class="form-control"
          />
        </div>
        <div class="filter-selects">
          <select [(ngModel)]="statusFilter" (change)="loadCustomers()" class="form-control">
            <option value="">All Statuses</option>
            <option value="true">Active Only</option>
            <option value="false">Inactive Only</option>
          </select>
        </div>
      </div>

      <!-- Customers Table -->
      <div class="table-card card">
        @if (loading()) {
          <div class="loading-state">
            <i class="fa fa-spinner fa-spin"></i> Loading customers...
          </div>
        } @else if (customers().length === 0) {
          <div class="empty-state">
            <i class="fa fa-users-slash empty-icon"></i>
            <h3>No customers found</h3>
            <p>Try adjusting your search query or add a new customer.</p>
            <button (click)="openCreateModal()" class="btn btn-primary btn-sm">Add Customer</button>
          </div>
        } @else {
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Company / Customer Name</th>
                  <th>Contact Person</th>
                  <th>Phone / Mobile</th>
                  <th>City & State</th>
                  <th>GSTIN</th>
                  <th>Status</th>
                  <th class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (c of customers(); track c.id) {
                  <tr (click)="openProfile(c)" [class.selected-row]="selectedCustomerId() === c.id" style="cursor: pointer;">
                    <td><span class="code-badge">{{ c.customer_code }}</span></td>
                    <td>
                      <div class="customer-title">{{ c.name || c.customer_name }}</div>
                      @if (c.email) {
                        <div class="cust-email"><i class="fa fa-envelope"></i> {{ c.email }}</div>
                      }
                    </td>
                    <td>{{ c.contact_person || '-' }}</td>
                    <td>
                      <div class="cust-phone">{{ c.phone || c.mobile || '-' }}</div>
                      @if (c.alternate_phone) {
                        <div class="alt-phone">{{ c.alternate_phone }}</div>
                      }
                    </td>
                    <td>{{ c.city ? c.city + ', ' + c.state : '-' }}</td>
                    <td>
                      @if (c.gstin) {
                        <span class="gst-tag">{{ c.gstin }}</span>
                      } @else {
                        <span class="text-muted">-</span>
                      }
                    </td>
                    <td>
                      <span class="badge" [ngClass]="c.is_active ? 'badge-active' : 'badge-inactive'">
                        {{ c.is_active ? 'Active' : 'Inactive' }}
                      </span>
                    </td>
                    <td class="text-right" style="white-space: nowrap;" (click)="$event.stopPropagation()">
                      <a
                        [routerLink]="['/reports']"
                        [queryParams]="{ tab: 'statement', customerId: c.id }"
                        class="btn-icon"
                        title="Customer Statement & PDF"
                      >
                        <i class="fa fa-file-contract"></i>
                      </a>
                      <button (click)="openEditModal(c)" class="btn-icon" title="Edit Customer">
                        <i class="fa fa-pen"></i>
                      </button>
                      <button (click)="toggleCustomerStatus(c)" class="btn-icon" [title]="c.is_active ? 'Deactivate' : 'Activate'">
                        <i class="fa" [ngClass]="c.is_active ? 'fa-toggle-on text-success' : 'fa-toggle-off text-muted'"></i>
                      </button>
                      <button (click)="deleteCustomer(c)" class="btn-icon" style="color: #dc2626;" title="Delete Customer">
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
      </div>

      @if (selectedCustomerId() !== null) {
        <div class="detail-pane">
          <app-customer-profile-panel
            [customerId]="selectedCustomerId()!"
            (close)="selectedCustomerId.set(null)"
            (editCustomer)="openEditModal($event)"
          />
        </div>
      }
      </div>

      <!-- Add/Edit Customer Modal -->
      <app-customer-form-modal
        [open]="showModal()"
        [customer]="editingCustomer()"
        [existingCustomers]="customers()"
        (closed)="closeModal()"
        (saved)="onCustomerSaved()"
      />
    </div>
  `,
  styles: [`
    .page-container {
      max-width: 1200px;
      margin: 0 auto;
    }
    .page-container.has-profile {
      max-width: 1600px;
    }
    .master-detail-layout {
      display: flex;
      gap: 20px;
      align-items: flex-start;
    }
    .master-pane {
      flex: 1;
      min-width: 0;
    }
    .table-responsive {
      overflow-x: auto;
      width: 100%;
    }
    .detail-pane {
      width: 500px;
      max-width: 48vw;
      height: calc(100vh - 110px);
      position: sticky;
      top: 16px;
      flex-shrink: 0;
    }
    tr.selected-row td {
      background: #eff6ff !important;
    }
    @media (max-width: 1024px) {
      .detail-pane {
        position: fixed;
        inset: 0;
        width: 100%;
        max-width: 100%;
        height: 100vh;
        z-index: 1050;
        padding: 12px;
        background: rgba(15, 23, 42, 0.45);
      }
    }

    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 1.5rem;
    }

    .data-table {
      width: 100%;
    }
    .data-table th, .data-table td {
      padding: 10px 6px;
      font-size: 12.5px;
    }

    .page-header h2 {
      margin: 0;
      color: var(--navy);
      font-size: 1.6rem;
    }

    .subtitle {
      color: var(--text-muted);
      margin: 0.25rem 0 0;
      font-size: 0.9rem;
    }

    .filter-card {
      padding: 1rem 1.25rem;
      margin-bottom: 1.5rem;
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 1rem;
    }

    .search-input-wrap {
      flex: 1 1 240px;
      min-width: 0;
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

    .filter-selects {
      width: 200px;
      flex: 0 0 auto;
    }

    @media (max-width: 640px) {
      .filter-card {
        flex-direction: column;
      }
      .filter-selects {
        width: 100%;
      }
    }

    .table-card {
      padding: 0;
      overflow: hidden;
    }

    .code-badge {
      display: inline-block;
      font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, Courier, monospace;
      font-size: 0.8rem;
      font-weight: 700;
      color: #1e3a5f;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      padding: 3px 8px;
      border-radius: 6px;
      letter-spacing: 0.4px;
      white-space: nowrap;
    }

    .customer-title {
      font-size: 0.95rem;
      font-weight: 700;
      color: #0f172a;
    }

    .cust-email {
      font-size: 0.8rem;
      color: #64748b;
      margin-top: 0.25rem;
      display: flex;
      align-items: center;
      gap: 0.35rem;
    }

    .cust-email i {
      color: #94a3b8;
      font-size: 0.75rem;
    }

    .cust-phone {
      font-size: 0.9rem;
      font-weight: 600;
      color: #1e293b;
    }

    .alt-phone {
      font-size: 0.75rem;
      color: #64748b;
      margin-top: 0.15rem;
    }

    .gst-tag {
      background: #eff6ff;
      color: #1e40af;
      padding: 0.2rem 0.5rem;
      border-radius: 4px;
      font-family: monospace;
      font-size: 0.8rem;
    }

    .badge-active { background: #dcfce7; color: #166534; }
    .badge-inactive { background: #f1f5f9; color: #64748b; }

    .btn-icon {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: rgba(248, 250, 252, 0.9);
      border: 1px solid rgba(226, 232, 240, 0.9);
      cursor: pointer;
      font-size: 0.9rem;
      color: #64748b;
      transition: all 0.28s cubic-bezier(0.16, 1, 0.3, 1);
      margin: 0 3px;
    }

    .btn-icon:hover {
      background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
      color: #ffffff;
      border-color: transparent;
      box-shadow: 0 8px 20px -2px rgba(245, 158, 11, 0.45);
      transform: translateY(-2px) scale(1.1);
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
export class CustomerListComponent implements OnInit {
  private api = inject(ApiService);

  customers = signal<Customer[]>([]);
  loading = signal<boolean>(false);
  showModal = signal<boolean>(false);
  editingCustomer = signal<Customer | null>(null);

  searchQuery = '';
  statusFilter = '';

  selectedCustomerId = signal<number | null>(null);

  openProfile(c: any) {
    this.selectedCustomerId.set(c.id);
  }

  ngOnInit() {
    this.loadCustomers();
  }

  loadCustomers() {
    this.loading.set(true);
    this.api.getCustomers({ 
      search: this.searchQuery || undefined,
      is_active: this.statusFilter !== '' ? this.statusFilter === 'true' : undefined,
      limit: 500,
      sortBy: 'customer_code',
      sortOrder: 'ASC'
    }).subscribe({
      next: (res) => {
        this.customers.set(res.data || []);
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Error loading customers', err);
        this.loading.set(false);
      }
    });
  }

  onSearch() {
    this.loadCustomers();
  }

  openCreateModal() {
    this.editingCustomer.set(null);
    this.showModal.set(true);
  }

  openEditModal(c: Customer) {
    this.editingCustomer.set(c);
    this.showModal.set(true);
  }

  closeModal() {
    this.showModal.set(false);
  }

  onCustomerSaved() {
    this.showModal.set(false);
    this.loadCustomers();
  }

  toggleCustomerStatus(c: Customer) {
    const custName = c.name || c.customer_name || 'Customer';
    const action = c.is_active ? 'deactivate' : 'activate';
    if (!confirm(`Are you sure you want to ${action} "${custName}"?`)) return;

    this.api.updateCustomerStatus(c.id, !c.is_active).subscribe({
      next: () => this.loadCustomers(),
      error: (err) => alert(err.error?.message || 'Failed to update status')
    });
  }

  deleteCustomer(c: Customer) {
    const custName = c.name || c.customer_name || 'Customer';
    if (!confirm(`Are you sure you want to delete customer "${custName}"?`)) {
      return;
    }
    this.api.deleteCustomer(c.id).subscribe({
      next: () => {
        if (this.selectedCustomerId() === c.id) {
          this.selectedCustomerId.set(null);
        }
        this.loadCustomers();
      },
      error: (err) => alert(err.error?.error || err.error?.message || 'Failed to delete customer.')
    });
  }
}
