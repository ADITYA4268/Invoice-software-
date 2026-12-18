import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { User } from '../../core/models';

@Component({
  selector: 'app-user-management',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h2>User Accounts & Permissions</h2>
          <p class="subtitle">Role-based access control for Admin, Sales, and Accounts personnel</p>
        </div>
        <button (click)="openCreateModal()" class="btn btn-primary">
          <i class="fa fa-user-plus"></i> Add New User
        </button>
      </div>

      <!-- Users Table -->
      <div class="table-card card">
        <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>Full Name</th>
              <th>Official Email</th>
              <th>Role</th>
              <th>Status</th>
              <th>Created Date</th>
              <th class="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (u of users(); track u.id) {
              <tr>
                <td><strong>{{ u.full_name }}</strong></td>
                <td>{{ u.email }}</td>
                <td>
                  <span class="role-badge" [ngClass]="'role-' + u.role.toLowerCase()">
                    {{ u.role }}
                  </span>
                </td>
                <td>
                  <span class="badge" [ngClass]="u.is_active ? 'badge-active' : 'badge-inactive'">
                    {{ u.is_active ? 'Active' : 'Inactive' }}
                  </span>
                </td>
                <td>{{ u.created_at ? (u.created_at | date:'dd-MM-yyyy') : '-' }}</td>
                <td class="text-right">
                  <button (click)="openEditModal(u)" class="btn-icon" title="Edit User">
                    <i class="fa fa-pen"></i>
                  </button>
                  <button (click)="deleteUser(u)" class="btn-icon" style="color: #dc2626; margin-left: 6px;" title="Delete User">
                    <i class="fa fa-trash"></i>
                  </button>
                </td>
              </tr>
            }
          </tbody>
        </table>
        </div>
      </div>

      <!-- Add/Edit User Modal -->
      @if (showModal()) {
        <div class="modal-backdrop" (click)="closeModal()">
          <div class="modal-dialog" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>{{ editingUser() ? 'Edit User Details' : 'Create New User' }}</h3>
              <button type="button" class="close-btn" (click)="closeModal()">&times;</button>
            </div>

            <div class="modal-body">
              <div class="form-grid">
                <div class="form-group full-width">
                  <label>Full Name *</label>
                  <input type="text" [(ngModel)]="userForm.full_name" class="form-control" placeholder="e.g. Rahul Sharma" />
                </div>

                <div class="form-group full-width">
                  <label>Email Address *</label>
                  <input type="email" [(ngModel)]="userForm.email" class="form-control" placeholder="e.g. rahul@sednainfosystems.com" [disabled]="!!editingUser()" autocomplete="off" />
                </div>

                <div class="form-group full-width">
                  <label>{{ editingUser() ? 'New Password (leave blank to keep current)' : 'Password *' }}</label>
                  <input type="password" [(ngModel)]="userForm.password" class="form-control" autocomplete="new-password" />
                </div>

                <div class="form-group">
                  <label>Role Assignment *</label>
                  <select [(ngModel)]="userForm.role" class="form-control">
                    <option value="ADMIN">ADMIN (Full System Access)</option>
                    <option value="SALES">SALES (Quotations & Customers)</option>
                    <option value="ACCOUNTS">ACCOUNTS (Invoices & Payments)</option>
                  </select>
                </div>

                @if (editingUser()) {
                  <div class="form-group">
                    <label>Account Status</label>
                    <select [(ngModel)]="userForm.is_active" class="form-control">
                      <option [ngValue]="true">Active</option>
                      <option [ngValue]="false">Inactive</option>
                    </select>
                  </div>
                }
              </div>

              @if (errorMsg()) {
                <div class="error-msg">{{ errorMsg() }}</div>
              }
            </div>

            <div class="modal-footer">
              <button (click)="closeModal()" class="btn btn-secondary">Cancel</button>
              <button (click)="saveUser()" class="btn btn-primary" [disabled]="saving()">
                {{ saving() ? 'Saving...' : 'Save User' }}
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .page-container {
      max-width: 1000px;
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

    .table-card { padding: 0; overflow: hidden; }

    .role-badge {
      font-size: 0.75rem;
      font-weight: 700;
      padding: 0.2rem 0.5rem;
      border-radius: 4px;
    }

    .role-admin { background: #fee2e2; color: #991b1b; }
    .role-sales { background: #e0f2fe; color: #075985; }
    .role-accounts { background: #fef3c7; color: #92400e; }

    .badge-active { background: #dcfce7; color: #166534; }
    .badge-inactive { background: #f1f5f9; color: #64748b; }

    .btn-icon {
      background: none; border: none; cursor: pointer; padding: 0.4rem; color: var(--navy);
    }

    /* Modal */
    .modal-backdrop {
      position: fixed; inset: 0; background: rgba(0,0,0,0.5); padding: 12px;
      display: flex; align-items: center; justify-content: center; z-index: 1000;
    }
    .modal-dialog {
      background: white; width: 100%; max-width: 500px; border-radius: 8px;
      box-shadow: 0 10px 25px rgba(0,0,0,0.2); overflow: hidden; max-height: 92dvh;
      display: flex; flex-direction: column;
    }
    .modal-header {
      padding: 1.25rem 1.5rem; background: var(--navy, #061A43); color: white;
      display: flex; justify-content: space-between; align-items: center;
    }
    .modal-header h3 { margin: 0; font-size: 1.15rem; color: #ffffff !important; }
    .close-btn { background: none; border: none; color: white; font-size: 1.5rem; cursor: pointer; }
    .modal-body { padding: 1.5rem; overflow-y: auto; }
    .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
    .full-width { grid-column: span 2; }
    .error-msg { margin-top: 1rem; padding: 0.75rem; background: #fee2e2; color: #dc2626; border-radius: 4px; font-size: 0.85rem; }
    .modal-footer {
      padding: 1rem 1.5rem; background: #f8fafc; display: flex; justify-content: flex-end; gap: 0.75rem;
      border-top: 1px solid #e2e8f0;
    }
    @media (max-width: 600px) {
      .form-grid { grid-template-columns: 1fr; }
      .full-width { grid-column: span 1; }
      .modal-body { padding: 1rem; }
      .modal-footer { flex-wrap: wrap; }
    }
  `]
})
export class UserManagementComponent implements OnInit {
  private api = inject(ApiService);

  users = signal<User[]>([]);
  showModal = signal<boolean>(false);
  editingUser = signal<User | null>(null);
  saving = signal<boolean>(false);
  errorMsg = signal<string | null>(null);

  userForm = {
    full_name: '',
    email: '',
    password: '',
    role: 'SALES',
    is_active: true
  };

  ngOnInit() {
    this.loadUsers();
  }

  loadUsers() {
    this.api.getUsers().subscribe({
      next: (res) => this.users.set(res.data || []),
      error: (err) => console.error('Error loading users', err)
    });
  }

  openCreateModal() {
    this.editingUser.set(null);
    this.errorMsg.set(null);
    this.userForm = {
      full_name: '',
      email: '',
      password: '',
      role: 'SALES',
      is_active: true
    };
    this.showModal.set(true);
  }

  openEditModal(u: User) {
    this.editingUser.set(u);
    this.errorMsg.set(null);
    this.userForm = {
      full_name: u.full_name || u.name,
      email: u.email,
      password: '',
      role: u.role,
      is_active: u.is_active ?? true
    };
    this.showModal.set(true);
  }

  closeModal() {
    this.showModal.set(false);
  }

  saveUser() {
    if (!this.userForm.full_name.trim()) {
      this.errorMsg.set('Full name is required');
      return;
    }
    if (!this.userForm.email.trim()) {
      this.errorMsg.set('Email is required');
      return;
    }

    const edit = this.editingUser();
    if (!edit && !this.userForm.password.trim()) {
      this.errorMsg.set('Password is required for new user');
      return;
    }

    this.saving.set(true);
    this.errorMsg.set(null);

    if (edit) {
      this.api.updateUser(edit.id, this.userForm).subscribe({
        next: () => {
          this.saving.set(false);
          this.showModal.set(false);
          this.loadUsers();
        },
        error: (err) => {
          this.saving.set(false);
          this.errorMsg.set(err.error?.message || 'Failed to update user');
        }
      });
    } else {
      this.api.createUser(this.userForm).subscribe({
        next: () => {
          this.saving.set(false);
          this.showModal.set(false);
          this.loadUsers();
        },
        error: (err) => {
          this.saving.set(false);
          this.errorMsg.set(err.error?.message || 'Failed to create user');
        }
      });
    }
  }

  deleteUser(u: User) {
    const label = u.name || u.full_name || u.email;
    if (!confirm(`Are you sure you want to delete user "${label}"?`)) {
      return;
    }
    this.api.deleteUser(u.id).subscribe({
      next: () => {
        this.loadUsers();
      },
      error: (err) => {
        alert(err.error?.message || 'Failed to delete user.');
      }
    });
  }
}
