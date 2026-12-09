import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { ServicePackage, ProductService } from '../../core/models';
import { CountUpDirective } from '../../shared/directives/count-up.directive';

@Component({
  selector: 'app-catalog',
  standalone: true,
  imports: [CommonModule, FormsModule, CountUpDirective],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h2>Products, Services & Package Catalog</h2>
          <p class="subtitle">Manage reusable service packages with deliverables and itemized pricing</p>
        </div>
        <div class="header-actions">
          @if (activeTab() === 'packages') {
            <button (click)="openPackageModal()" class="btn btn-primary">
              <i class="fa fa-folder-plus"></i> New Service Package
            </button>
          } @else {
            <button (click)="openProductModal()" class="btn btn-primary">
              <i class="fa fa-plus-circle"></i> New Product / Service
            </button>
          }
        </div>
      </div>

      <!-- Tab Navigation -->
      <div class="catalog-tabs">
        <button 
          (click)="activeTab.set('packages')" 
          class="tab-btn" 
          [class.active]="activeTab() === 'packages'">
          <i class="fa fa-boxes-stacked"></i> Service Packages (Q-508 Mode A)
        </button>
        <button 
          (click)="activeTab.set('products')" 
          class="tab-btn" 
          [class.active]="activeTab() === 'products'">
          <i class="fa fa-table-list"></i> Products & Line Items (Mode B)
        </button>
      </div>

      <!-- Tab 1: Service Packages -->
      @if (activeTab() === 'packages') {
        <div class="packages-grid">
          @for (pkg of packages(); track pkg.id) {
            <div class="pkg-card card">
              <div class="pkg-card-header">
                <div>
                  <span class="pkg-code">{{ pkg.code || pkg.package_code }}</span>
                  <h3 class="pkg-title">{{ pkg.title || pkg.package_title }}</h3>
                </div>
                <div class="pkg-price-badge">
                  <div class="price" [appCountUp]="pkg.price || pkg.default_price" countPrefix="₹" [countDecimals]="2">₹{{ (pkg.price || pkg.default_price) | number:'1.2-2' }}</div>
                  <div class="basis">{{ pkg.price_basis }}</div>
                </div>
              </div>

              <div class="pkg-duration">
                <i class="fa fa-clock"></i> Duration: <strong>{{ pkg.duration || (pkg.duration_value + ' ' + (pkg.duration_unit || '')) }}</strong>
              </div>

              @if (pkg.description) {
                <p class="pkg-desc">{{ pkg.description }}</p>
              }

              <div class="deliverables-box">
                <div class="del-heading">Services Included:</div>
                <ul class="del-list">
                  @for (del of pkg.deliverables; track del.id) {
                    <li>{{ del.deliverable_text }}</li>
                  }
                </ul>
              </div>

              <div class="pkg-actions">
                <button (click)="editPackage(pkg)" class="btn btn-secondary btn-sm">
                  <i class="fa fa-pen"></i> Edit Package
                </button>
              </div>
            </div>
          }
        </div>
      }

      <!-- Tab 2: Products & Line Items -->
      @if (activeTab() === 'products') {
        <div class="table-card card">
          <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th class="col-code">Code / SKU</th>
                <th>Product / Service Name</th>
                <th>Category</th>
                <th>HSN / SAC</th>
                <th>Unit</th>
                <th class="text-right">Default Rate (₹)</th>
                <th class="text-right">GST Rate</th>
                <th class="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (p of products(); track p.id) {
                <tr>
                  <td class="col-code">
                    <span class="sku-pill-badge">{{ p.code }}</span>
                  </td>
                  <td>
                    <div><strong>{{ p.name }}</strong></div>
                    @if (p.description) {
                      <div class="text-muted text-sm">{{ p.description }}</div>
                    }
                  </td>
                  <td>{{ p.category || 'General' }}</td>
                  <td>{{ p.hsn_sac || '-' }}</td>
                  <td>{{ p.unit }}</td>
                  <td class="text-right" [appCountUp]="p.default_price" countPrefix="₹" [countDecimals]="2">₹{{ p.default_price | number:'1.2-2' }}</td>
                  <td class="text-right">{{ p.tax_rate }}%</td>
                  <td class="text-right">
                    <button (click)="editProduct(p)" class="btn-icon"><i class="fa fa-pen"></i></button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
          </div>
        </div>
      }

      <!-- Package Modal -->
      @if (showPackageModal()) {
        <div class="modal-backdrop" (click)="closePackageModal()">
          <div class="modal-dialog modal-lg" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>{{ editingPackage() ? 'Edit Service Package' : 'Create Service Package' }}</h3>
              <button type="button" class="close-btn" (click)="closePackageModal()">&times;</button>
            </div>

            <div class="modal-body">
              <div class="form-grid">
                <div class="form-group full-width">
                  <label>Package Title *</label>
                  <input type="text" [(ngModel)]="packageForm.package_title" class="form-control" placeholder="e.g. Basic Digital Marketing Package" />
                </div>

                <div class="form-group">
                  <label>Package Code</label>
                  <input type="text" [(ngModel)]="packageForm.package_code" class="form-control" placeholder="e.g. PKG-DM-01" />
                </div>

                <div class="form-group">
                  <label>Default Package Price (₹) *</label>
                  <input type="number" [(ngModel)]="packageForm.default_price" class="form-control" />
                </div>

                <div class="form-group">
                  <label>Duration Value *</label>
                  <input type="text" [(ngModel)]="packageForm.duration_value" class="form-control" placeholder="e.g. 1 Year or 3 Months" />
                </div>

                <div class="form-group">
                  <label>Price Basis Text *</label>
                  <input type="text" [(ngModel)]="packageForm.price_basis" class="form-control" placeholder="e.g. per year, for 3 months, one-time" />
                </div>

                <div class="form-group full-width">
                  <label>Description / Intro (Optional)</label>
                  <input type="text" [(ngModel)]="packageForm.description" class="form-control" placeholder="Short intro about the package" />
                </div>
              </div>

              <!-- Deliverables Builder -->
              <div class="deliverables-builder">
                <div class="del-top">
                  <label><strong>Included Service Deliverables:</strong></label>
                  <button type="button" (click)="addDeliverableRow()" class="btn btn-secondary btn-sm">
                    <i class="fa fa-plus"></i> Add Deliverable
                  </button>
                </div>

                @for (d of packageDeliverables(); track $index) {
                  <div class="del-input-row">
                    <span class="bullet-idx">&bull;</span>
                    <input type="text" [(ngModel)]="d.deliverable_text" class="form-control" placeholder="e.g. 40 Social Media Creative Designs" />
                    <button type="button" (click)="removeDeliverableRow($index)" class="btn-remove">&times;</button>
                  </div>
                }
              </div>
            </div>

            <div class="modal-footer">
              <button (click)="closePackageModal()" class="btn btn-secondary">Cancel</button>
              <button (click)="savePackage()" class="btn btn-primary" [disabled]="savingPackage()">
                {{ savingPackage() ? 'Saving...' : 'Save Package' }}
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Product Modal -->
      @if (showProductModal()) {
        <div class="modal-backdrop" (click)="closeProductModal()">
          <div class="modal-dialog" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>{{ editingProduct() ? 'Edit Product / Service' : 'Add Product / Service' }}</h3>
              <button type="button" class="close-btn" (click)="closeProductModal()">&times;</button>
            </div>

            <div class="modal-body">
              <div class="form-grid">
                <div class="form-group full-width">
                  <label>Product / Service Name *</label>
                  <input type="text" [(ngModel)]="productForm.name" class="form-control" placeholder="e.g. Web Development Consulting" />
                </div>

                <div class="form-group">
                  <label>Code / SKU</label>
                  <input type="text" [(ngModel)]="productForm.code" class="form-control" placeholder="e.g. SERV-WEB-01" />
                </div>

                <div class="form-group">
                  <label>Category</label>
                  <input type="text" [(ngModel)]="productForm.category" class="form-control" placeholder="e.g. IT Services" />
                </div>

                <div class="form-group">
                  <label>HSN / SAC Code</label>
                  <input type="text" [(ngModel)]="productForm.hsn_sac" class="form-control" placeholder="e.g. 998314" />
                </div>

                <div class="form-group">
                  <label>Unit of Measurement</label>
                  <select [(ngModel)]="productForm.unit" class="form-control">
                    <option value="Nos">Nos</option>
                    <option value="Hrs">Hrs</option>
                    <option value="Month">Month</option>
                    <option value="Year">Year</option>
                    <option value="Set">Set</option>
                    <option value="Project">Project</option>
                  </select>
                </div>

                <div class="form-group">
                  <label>Default Rate (₹) *</label>
                  <input type="number" [(ngModel)]="productForm.default_price" class="form-control" />
                </div>

                <div class="form-group">
                  <label>Applicable GST Rate (%)</label>
                  <select [(ngModel)]="productForm.tax_rate" class="form-control">
                    <option [ngValue]="0">0% (Nil / Exempt)</option>
                    <option [ngValue]="5">5%</option>
                    <option [ngValue]="12">12%</option>
                    <option [ngValue]="18">18% (Standard Services)</option>
                    <option [ngValue]="28">28%</option>
                  </select>
                </div>
              </div>
            </div>

            <div class="modal-footer">
              <button (click)="closeProductModal()" class="btn btn-secondary">Cancel</button>
              <button (click)="saveProduct()" class="btn btn-primary" [disabled]="savingProduct()">
                {{ savingProduct() ? 'Saving...' : 'Save Product' }}
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .page-container {
      max-width: 1200px;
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

    .catalog-tabs {
      display: flex;
      gap: 0.5rem;
      margin-bottom: 1.5rem;
      border-bottom: 2px solid #e2e8f0;
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
    }

    .tab-btn {
      padding: 0.75rem 1.5rem;
      background: none;
      border: none;
      font-size: 0.95rem;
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

    .packages-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
      gap: 1.25rem;
    }

    .pkg-card {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      border-top: 4px solid var(--navy);
    }

    .pkg-card-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 0.75rem;
    }

    .pkg-code {
      font-size: 0.75rem;
      background: #f1f5f9;
      color: #475569;
      padding: 0.15rem 0.4rem;
      border-radius: 4px;
      font-family: monospace;
    }

    .pkg-title {
      margin: 0.35rem 0 0;
      font-size: 1.15rem;
      color: var(--navy);
    }

    .pkg-price-badge {
      text-align: right;
    }

    .pkg-price-badge .price {
      font-size: 1.3rem;
      font-weight: 700;
      color: #059669;
    }

    .pkg-price-badge .basis {
      font-size: 0.75rem;
      color: var(--text-muted);
    }

    .pkg-duration {
      font-size: 0.85rem;
      color: #475569;
      margin-bottom: 0.75rem;
    }

    .pkg-desc {
      font-size: 0.85rem;
      color: #64748b;
      margin-bottom: 1rem;
    }

    .deliverables-box {
      background: #f8fafc;
      padding: 0.85rem;
      border-radius: 6px;
      margin-bottom: 1.25rem;
      flex: 1;
    }

    .del-heading {
      font-size: 0.8rem;
      font-weight: 700;
      color: var(--navy);
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 0.5rem;
    }

    .del-list {
      margin: 0;
      padding-left: 1.2rem;
      font-size: 0.85rem;
      line-height: 1.6;
      color: #334155;
    }

    .pkg-actions {
      border-top: 1px solid #f1f5f9;
      padding-top: 0.75rem;
      display: flex;
      justify-content: flex-end;
    }

    .table-card { padding: 0; overflow: hidden; }

    .col-code {
      width: 150px;
      min-width: 140px;
      white-space: nowrap;
    }

    .sku-pill-badge {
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
    }
    .btn-icon:hover {
      background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
      color: #ffffff;
      border-color: transparent;
      box-shadow: 0 8px 20px -2px rgba(245, 158, 11, 0.45);
      transform: translateY(-2px) scale(1.1);
    }
    .btn-remove {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: rgba(254, 242, 242, 0.9);
      border: 1px solid rgba(254, 202, 202, 0.85);
      font-size: 1.1rem;
      color: #ef4444;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .btn-remove:hover {
      background: linear-gradient(135deg, #7c3aed 0%, #ef4444 100%);
      color: #ffffff;
      border-color: transparent;
      box-shadow: 0 6px 16px rgba(124, 58, 237, 0.4);
      transform: scale(1.15);
    }

    /* Modals */
    .modal-backdrop {
      position: fixed; inset: 0; background: rgba(0,0,0,0.5); padding: 12px;
      display: flex; align-items: center; justify-content: center; z-index: 1000;
    }
    .modal-dialog {
      background: white; width: 100%; max-width: 600px; border-radius: 8px;
      box-shadow: 0 10px 25px rgba(0,0,0,0.2); overflow: hidden;
      max-height: 92dvh; display: flex; flex-direction: column;
    }
    .modal-dialog.modal-lg { max-width: 750px; }
    .modal-header {
      padding: 1.25rem 1.5rem; background: var(--navy, #061A43); color: white;
      display: flex; justify-content: space-between; align-items: center;
    }
    .modal-header h3 { margin: 0; font-size: 1.15rem; color: #ffffff !important; }
    .close-btn { background: none; border: none; color: white; font-size: 1.5rem; cursor: pointer; }
    .modal-body { padding: 1.5rem; overflow-y: auto; }
    .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
    .full-width { grid-column: span 2; }

    .deliverables-builder { margin-top: 1.5rem; border-top: 1px solid #e2e8f0; padding-top: 1rem; }
    .del-top { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 0.75rem; }
    .del-input-row { display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.5rem; }
    .bullet-idx { font-size: 1.2rem; color: var(--gold); }

    .modal-footer {
      padding: 1rem 1.5rem; background: #f8fafc; display: flex; justify-content: flex-end; gap: 0.75rem;
      border-top: 1px solid #e2e8f0;
    }

    @media (max-width: 640px) {
      .pkg-card-header {
        flex-direction: column;
        gap: 8px;
      }
      .pkg-price-badge {
        text-align: left;
      }
      .form-grid { grid-template-columns: 1fr; }
      .full-width { grid-column: span 1; }
      .modal-body { padding: 1rem; }
      .modal-footer { flex-wrap: wrap; }
    }
  `]
})
export class CatalogComponent implements OnInit {
  private api = inject(ApiService);

  activeTab = signal<'packages' | 'products'>('packages');
  packages = signal<ServicePackage[]>([]);
  products = signal<ProductService[]>([]);

  showPackageModal = signal<boolean>(false);
  editingPackage = signal<ServicePackage | null>(null);
  savingPackage = signal<boolean>(false);

  packageDeliverables = signal<{ deliverable_text: string }[]>([]);

  packageForm = {
    package_title: '',
    package_code: '',
    default_price: 0,
    duration_value: '1 Year',
    duration_unit: 'Year',
    price_basis: 'per year',
    description: ''
  };

  showProductModal = signal<boolean>(false);
  editingProduct = signal<ProductService | null>(null);
  savingProduct = signal<boolean>(false);

  productForm = {
    name: '',
    code: '',
    category: '',
    hsn_sac: '',
    unit: 'Nos',
    default_price: 0,
    tax_rate: 18
  };

  ngOnInit() {
    this.loadCatalog();
  }

  loadCatalog() {
    this.api.getPackages().subscribe({
      next: (res) => this.packages.set(res.data || []),
      error: (err) => console.error('Error loading packages', err)
    });

    this.api.getProducts().subscribe({
      next: (res) => this.products.set(res.data || []),
      error: (err) => console.error('Error loading products', err)
    });
  }

  openPackageModal() {
    this.editingPackage.set(null);
    this.packageForm = {
      package_title: '',
      package_code: '',
      default_price: 10000,
      duration_value: '1 Year',
      duration_unit: 'Year',
      price_basis: 'per year',
      description: ''
    };
    this.packageDeliverables.set([
      { deliverable_text: '' },
      { deliverable_text: '' }
    ]);
    this.showPackageModal.set(true);
  }

  editPackage(pkg: ServicePackage) {
    this.editingPackage.set(pkg);
    this.packageForm = {
      package_title: pkg.package_title || pkg.title || '',
      package_code: pkg.package_code || pkg.code || '',
      default_price: pkg.default_price ?? pkg.price ?? 0,
      duration_value: pkg.duration_value || pkg.duration || '1 Year',
      duration_unit: pkg.duration_unit || 'Year',
      price_basis: pkg.price_basis || 'per year',
      description: pkg.description || ''
    };
    this.packageDeliverables.set(
      pkg.deliverables && pkg.deliverables.length > 0 
        ? pkg.deliverables.map(d => ({ deliverable_text: d.deliverable_text }))
        : [{ deliverable_text: '' }]
    );
    this.showPackageModal.set(true);
  }

  closePackageModal() {
    this.showPackageModal.set(false);
  }

  addDeliverableRow() {
    this.packageDeliverables.update(list => [...list, { deliverable_text: '' }]);
  }

  removeDeliverableRow(index: number) {
    this.packageDeliverables.update(list => list.filter((_, i) => i !== index));
  }

  savePackage() {
    if (!this.packageForm.package_title.trim()) {
      alert('Package title is required');
      return;
    }

    const payload = {
      ...this.packageForm,
      deliverables: this.packageDeliverables().filter(d => d.deliverable_text.trim())
    };

    this.savingPackage.set(true);
    const edit = this.editingPackage();

    if (edit) {
      this.api.updatePackage(edit.id, payload).subscribe({
        next: () => {
          this.savingPackage.set(false);
          this.showPackageModal.set(false);
          this.loadCatalog();
        },
        error: (err) => {
          this.savingPackage.set(false);
          alert(err.error?.message || 'Failed to update package');
        }
      });
    } else {
      this.api.createPackage(payload).subscribe({
        next: () => {
          this.savingPackage.set(false);
          this.showPackageModal.set(false);
          this.loadCatalog();
        },
        error: (err) => {
          this.savingPackage.set(false);
          alert(err.error?.message || 'Failed to create package');
        }
      });
    }
  }

  openProductModal() {
    this.editingProduct.set(null);
    this.productForm = {
      name: '',
      code: '',
      category: '',
      hsn_sac: '',
      unit: 'Nos',
      default_price: 0,
      tax_rate: 18
    };
    this.showProductModal.set(true);
  }

  editProduct(p: ProductService) {
    this.editingProduct.set(p);
    this.productForm = {
      name: p.name,
      code: p.code,
      category: p.category || '',
      hsn_sac: p.hsn_sac || '',
      unit: p.unit || 'Nos',
      default_price: p.default_price,
      tax_rate: p.tax_rate
    };
    this.showProductModal.set(true);
  }

  closeProductModal() {
    this.showProductModal.set(false);
  }

  saveProduct() {
    if (!this.productForm.name.trim()) {
      alert('Product/Service name is required');
      return;
    }

    this.savingProduct.set(true);
    const edit = this.editingProduct();

    if (edit) {
      this.api.updateProduct(edit.id, this.productForm).subscribe({
        next: () => {
          this.savingProduct.set(false);
          this.showProductModal.set(false);
          this.loadCatalog();
        },
        error: (err) => {
          this.savingProduct.set(false);
          alert(err.error?.message || 'Failed to update product');
        }
      });
    } else {
      this.api.createProduct(this.productForm).subscribe({
        next: () => {
          this.savingProduct.set(false);
          this.showProductModal.set(false);
          this.loadCatalog();
        },
        error: (err) => {
          this.savingProduct.set(false);
          alert(err.error?.message || 'Failed to create product');
        }
      });
    }
  }
}
