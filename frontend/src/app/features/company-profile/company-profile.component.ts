import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { CompanyProfile } from '../../core/models';

@Component({
  selector: 'app-company-profile',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h2>Company Profile & Branding Settings</h2>
          <p class="subtitle">Official business details, document templates, bank particulars, and signatories</p>
        </div>
        <button (click)="saveProfile()" class="btn btn-primary" [disabled]="saving()">
          <i class="fa fa-save"></i> {{ saving() ? 'Saving...' : 'Save Profile Changes' }}
        </button>
      </div>

      @if (successMsg()) {
        <div class="alert-success">
          <i class="fa fa-circle-check"></i> {{ successMsg() }}
        </div>
      }

      <div class="profile-layout">
        <!-- Main Form Column -->
        <div class="form-column">
          <!-- 1. Identity & Contact -->
          <div class="card form-section">
            <h3 class="section-title"><i class="fa fa-building"></i> Company Identity & Contact Details</h3>
            <div class="form-grid">
              <div class="form-group full-width">
                <label>Company Legal / Display Name *</label>
                <input type="text" [(ngModel)]="profile.company_name" class="form-control" />
              </div>

              <div class="form-group full-width">
                <label>Tagline / Motto</label>
                <input type="text" [(ngModel)]="profile.tagline" class="form-control" placeholder="#START #SUSTAIN #SUCCEED" />
              </div>

              <div class="form-group">
                <label>Primary Phone *</label>
                <input type="text" [(ngModel)]="profile.phone" class="form-control" />
              </div>

              <div class="form-group">
                <label>Secondary Phone / Mobile</label>
                <input type="text" [(ngModel)]="profile.secondary_phone" class="form-control" />
              </div>

              <div class="form-group">
                <label>Official Email *</label>
                <input type="email" [(ngModel)]="profile.email" class="form-control" />
              </div>

              <div class="form-group">
                <label>Website URL</label>
                <input type="text" [(ngModel)]="profile.website" class="form-control" />
              </div>

              <div class="form-group full-width">
                <label>Address Line 1 *</label>
                <input type="text" [(ngModel)]="profile.address_line1" class="form-control" />
              </div>

              <div class="form-group full-width">
                <label>Address Line 2 / Area</label>
                <input type="text" [(ngModel)]="profile.address_line2" class="form-control" />
              </div>

              <div class="form-group">
                <label>City</label>
                <input type="text" [(ngModel)]="profile.city" class="form-control" />
              </div>

              <div class="form-group">
                <label>State</label>
                <input type="text" [(ngModel)]="profile.state" class="form-control" />
              </div>

              <div class="form-group">
                <label>State Code (GST)</label>
                <input type="text" [(ngModel)]="profile.state_code" class="form-control" />
              </div>

              <div class="form-group">
                <label>PIN Code</label>
                <input type="text" [(ngModel)]="profile.pincode" class="form-control" />
              </div>
            </div>
          </div>

          <!-- 2. Tax & Statutory Registrations -->
          <div class="card form-section">
            <h3 class="section-title"><i class="fa fa-stamp"></i> Statutory & Tax Registrations</h3>
            <p class="note-text">Only enter company-confirmed numbers. Leave blank if not registered.</p>
            <div class="form-grid">
              <div class="form-group">
                <label>GSTIN</label>
                <input type="text" [(ngModel)]="profile.gstin" class="form-control" placeholder="Leave blank if unregistered" />
              </div>

              <div class="form-group">
                <label>PAN Number</label>
                <input type="text" [(ngModel)]="profile.pan" class="form-control" placeholder="Company PAN" />
              </div>
            </div>
          </div>

          <!-- 3. Bank & Payment Instructions -->
          <div class="card form-section">
            <h3 class="section-title"><i class="fa fa-university"></i> Bank Account & UPI Details</h3>
            <p class="note-text">These details will appear in the invoice footer for customer remittances.</p>
            <div class="form-grid">
              <div class="form-group">
                <label>Bank Name</label>
                <input type="text" [(ngModel)]="profile.bank_name" class="form-control" placeholder="e.g. HDFC Bank" />
              </div>

              <div class="form-group">
                <label>Account Holder Name</label>
                <input type="text" [(ngModel)]="profile.bank_account_holder" class="form-control" placeholder="e.g. Sedna Technologies" />
              </div>

              <div class="form-group">
                <label>Account Number</label>
                <input type="text" [(ngModel)]="profile.bank_account_number" class="form-control" placeholder="Account Number" />
              </div>

              <div class="form-group">
                <label>IFSC Code</label>
                <input type="text" [(ngModel)]="profile.bank_ifsc" class="form-control" placeholder="e.g. HDFC0001234" />
              </div>

              <div class="form-group">
                <label>Branch Name</label>
                <input type="text" [(ngModel)]="profile.bank_branch" class="form-control" placeholder="e.g. Dombivli East" />
              </div>

              <div class="form-group">
                <label>UPI ID (VPA)</label>
                <input type="text" [(ngModel)]="profile.bank_upi_id" class="form-control" placeholder="e.g. sedna@upi" />
              </div>
            </div>
          </div>

          <!-- 4. Default Document Notes & Signatory -->
          <div class="card form-section">
            <h3 class="section-title"><i class="fa fa-pen-nib"></i> Signatory & Default Quotation Text</h3>
            <div class="form-grid">
              <div class="form-group">
                <label>Authorized Signatory Name *</label>
                <input type="text" [(ngModel)]="profile.authorized_signatory_name" class="form-control" placeholder="e.g. Ashish Yadav" />
              </div>

              <div class="form-group">
                <label>Signatory Designation</label>
                <input type="text" [(ngModel)]="profile.authorized_signatory_designation" class="form-control" placeholder="e.g. Director / Head of Operations" />
              </div>

              <div class="form-group full-width">
                <label>Default Quotation Subject / Title</label>
                <input type="text" [(ngModel)]="profile.default_quotation_title" class="form-control" />
              </div>

              <div class="form-group full-width">
                <label>Default Introductory Note</label>
                <textarea rows="2" [(ngModel)]="profile.default_quotation_intro" class="form-control"></textarea>
              </div>

              <div class="form-group full-width">
                <label>Default Quotation Caveat / GST Note (from Q-508)</label>
                <textarea rows="2" [(ngModel)]="profile.default_quotation_note" class="form-control"></textarea>
              </div>

              <div class="form-group full-width">
                <label>Default Closing Message</label>
                <textarea rows="2" [(ngModel)]="profile.default_quotation_closing" class="form-control"></textarea>
              </div>
            </div>
          </div>
        </div>

        <!-- Right Preview Column -->
        <div class="preview-column">
          <div class="card sticky-preview">
            <h4 class="preview-title"><i class="fa fa-eye"></i> Header Live Preview</h4>
            <div class="header-preview-box">
              <div class="prev-top">
                <img src="/images/sedna-logo.png" alt="Sedna" class="prev-logo" />
                <div class="prev-company">
                  <div class="cname">{{ profile.company_name || profile.legal_name || 'SEDNA TECHNOLOGIES' }}</div>
                  <div class="caddr">{{ profile.address_line1 }}{{ profile.address_line2 ? ', ' + profile.address_line2 : '' }}</div>
                  <div class="caddr">{{ profile.city }} {{ profile.pincode }} | Phone: {{ profile.phone || profile.phone1 }}</div>
                  <div class="caddr">{{ profile.email }}</div>
                </div>
              </div>
              @if (profile.tagline) {
                <div class="prev-tagline">{{ profile.tagline }}</div>
              }
            </div>

            <div class="doc-specs-card">
              <div class="spec-row">
                <span class="spec-label">Primary Signatory</span>
                <span class="spec-val">
                  <i class="fa fa-user-check"></i> {{ profile.authorized_signatory_name || 'Authorized Signatory' }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container {
      max-width: 1200px;
      margin: 0 auto;
      padding-bottom: 3rem;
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

    .alert-success {
      background: #dcfce7;
      color: #166534;
      padding: 0.85rem 1.25rem;
      border-radius: 6px;
      margin-bottom: 1.5rem;
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-weight: 600;
    }

    .profile-layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 420px;
      gap: 1.5rem;
      align-items: start;
    }

    @media (max-width: 1100px) {
      .profile-layout {
        grid-template-columns: 1fr;
      }
      .sticky-preview {
        position: static !important;
      }
    }

    .form-section {
      margin-bottom: 1.5rem;
    }

    .section-title {
      margin: 0 0 1rem;
      font-size: 1.15rem;
      color: var(--navy);
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .note-text {
      font-size: 0.8rem;
      color: var(--text-muted);
      margin-top: -0.5rem;
      margin-bottom: 1rem;
    }

    .form-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
    }

    .full-width {
      grid-column: span 2;
    }

    @media (max-width: 640px) {
      .form-grid {
        grid-template-columns: 1fr;
      }
      .full-width {
        grid-column: span 1;
      }
      .prev-top {
        flex-direction: column;
        align-items: flex-start;
      }
      .prev-company {
        text-align: left;
      }
    }

    .sticky-preview {
      position: sticky;
      top: 1.5rem;
      border-radius: 12px;
    }

    .preview-title {
      margin: 0 0 1rem;
      font-size: 0.95rem;
      font-weight: 700;
      color: var(--navy);
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .header-preview-box {
      background: #ffffff;
      padding: 1rem 1.1rem;
      border: 1.5px solid #cbd5e1;
      border-radius: 10px;
      margin-bottom: 1.25rem;
      box-shadow: 0 3px 12px rgba(15, 23, 42, 0.04);
      overflow: hidden;
      box-sizing: border-box;
    }

    .prev-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
    }

    .prev-logo {
      height: 42px;
      max-width: 110px;
      object-fit: contain;
      flex-shrink: 0;
    }

    .prev-company {
      flex: 1;
      min-width: 0;
      text-align: right;
      font-size: 0.72rem;
      line-height: 1.4;
      color: #334155;
      overflow: hidden;
    }

    .cname {
      font-weight: 800;
      color: var(--navy);
      font-size: 0.88rem;
      letter-spacing: 0.3px;
      margin-bottom: 3px;
      line-height: 1.25;
      white-space: normal;
      word-break: break-word;
    }

    .caddr {
      font-size: 0.7rem;
      line-height: 1.4;
      color: #475569;
      word-break: break-word;
      overflow-wrap: anywhere;
    }

    .prev-tagline {
      text-align: center;
      font-size: 0.72rem;
      font-weight: 800;
      color: #d97706;
      margin-top: 0.85rem;
      padding-top: 0.55rem;
      border-top: 1px dashed #cbd5e1;
      letter-spacing: 0.8px;
      text-transform: uppercase;
    }

    .doc-specs-card {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .spec-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 9px 12px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      gap: 8px;
    }

    .spec-label {
      font-size: 0.78rem;
      font-weight: 600;
      color: #64748b;
      flex-shrink: 0;
    }

    .spec-val {
      font-size: 0.82rem;
      font-weight: 700;
      color: #0f172a;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      text-align: right;
    }

    .spec-val i {
      color: #059669;
    }

    .spec-badge {
      font-size: 0.72rem;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 6px;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      white-space: nowrap;
      text-align: right;
    }

    .badge-blue {
      background: #eff6ff;
      color: #1e40af;
      border: 1px solid #bfdbfe;
    }

    .badge-green {
      background: #ecfdf5;
      color: #065f46;
      border: 1px solid #a7f3d0;
    }
  `]
})
export class CompanyProfileComponent implements OnInit {
  private api = inject(ApiService);

  saving = signal<boolean>(false);
  successMsg = signal<string | null>(null);

  profile: CompanyProfile = {
    id: 1,
    legal_name: 'SEDNA TECHNOLOGIES',
    display_name: 'SEDNA TECHNOLOGIES',
    company_name: 'SEDNA TECHNOLOGIES',
    tagline: '#START #SUSTAIN #SUCCEED',
    address_line1: 'B-317, Jai Industrial Estate, Phase-1',
    address_line2: 'MIDC, Dombivli E',
    city: 'Dombivli',
    state: 'Maharashtra',
    state_code: '27',
    country: 'India',
    pincode: '421203',
    phone: '9421830074',
    phone1: '9421830074',
    secondary_phone: '8425043894',
    email: 'info@sednainfosystems.com',
    website: 'https://www.sednainfosystems.com',
    authorized_signatory_name: 'Ashish Yadav',
    authorized_signatory_designation: 'Head of Operations',
    default_quotation_title: 'QUOTATION',
    default_quotation_intro: '',
    default_quotation_note: 'GST, if applicable, will be charged extra.',
    default_quotation_closing: 'Thank you for considering Sedna Technologies. We look forward to building a long-term business relationship.',
    quotation_prefix: 'GL|',
    invoice_prefix: 'INV-'
  };

  ngOnInit() {
    this.loadProfile();
  }

  loadProfile() {
    this.api.getCompanyProfile().subscribe({
      next: (res) => {
        if (res.data) {
          this.profile = { ...this.profile, ...res.data };
        }
      },
      error: (err) => console.error('Error loading company profile', err)
    });
  }

  saveProfile() {
    this.saving.set(true);
    this.successMsg.set(null);

    this.api.updateCompanyProfile(this.profile).subscribe({
      next: (res) => {
        this.saving.set(false);
        this.profile = { ...this.profile, ...res.data };
        this.successMsg.set('Company profile and branding settings updated successfully!');
        setTimeout(() => this.successMsg.set(null), 4000);
      },
      error: (err) => {
        this.saving.set(false);
        alert(err.error?.message || 'Failed to update company profile');
      }
    });
  }
}
