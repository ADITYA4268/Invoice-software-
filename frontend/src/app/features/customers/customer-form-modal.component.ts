import { Component, OnDestroy, effect, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { Customer } from '../../core/models';

@Component({
  selector: 'app-customer-form-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    @if (open()) {
      <div class="modal-backdrop" (click)="close()">
        <div class="modal-dialog modal-lg" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>{{ customer() ? 'Edit Customer' : 'Add New Customer' }}</h3>
            <button type="button" class="close-btn" (click)="close()">&times;</button>
          </div>

          <div class="modal-body">
            @if (duplicateWarning()) {
              <div class="duplicate-warning">
                <i class="fa fa-triangle-exclamation"></i>
                <div>
                  <strong>Possible Duplicate Detected:</strong>
                  <div>{{ duplicateWarning() }}</div>
                </div>
              </div>
            }

            <div class="form-grid">
              <div class="form-group">
                <label>Customer Type *</label>
                <select [(ngModel)]="formData.customer_type" class="form-control">
                  <option value="BUSINESS">Business (B2B)</option>
                  <option value="INDIVIDUAL">Individual (B2C)</option>
                </select>
              </div>

              <div class="form-group">
                <label>Customer / Legal Name *</label>
                <input
                  type="text"
                  [(ngModel)]="formData.customer_name"
                  (ngModelChange)="formData.name = $event"
                  (blur)="checkForDuplicates()"
                  class="form-control"
                  placeholder="e.g. Kumkum mattresses"
                />
              </div>

              <div class="form-group">
                <label>Contact Person</label>
                <input type="text" [(ngModel)]="formData.contact_person" class="form-control" placeholder="e.g. Mr. Rajesh Sharma" />
              </div>

              <div class="form-group">
                <label>Mobile Number *</label>
                <input
                  type="text"
                  inputmode="numeric"
                  maxlength="10"
                  [ngModel]="formData.mobile"
                  (ngModelChange)="onMobileInput($event)"
                  (blur)="checkForDuplicates()"
                  class="form-control"
                  placeholder="10-digit mobile (e.g. 9820012345)"
                />
              </div>

              <div class="form-group">
                <label>Official Email *</label>
                <input
                  type="email"
                  required
                  [(ngModel)]="formData.email"
                  (blur)="checkForDuplicates()"
                  class="form-control"
                  placeholder="e.g. contact@client.com"
                />
              </div>

              <div class="form-group">
                <label>Alternate Phone</label>
                <input type="text" [(ngModel)]="formData.alternate_phone" class="form-control" placeholder="Landline or alt number" />
              </div>

              <div class="form-group full-width">
                <label>Billing Address Line 1 / Street *</label>
                <textarea [(ngModel)]="formData.billing_address" rows="2" class="form-control" placeholder="e.g. Dombivali East, Thane"></textarea>
              </div>

              <div class="form-group">
                <label>City</label>
                <input type="text" [(ngModel)]="formData.city" class="form-control" placeholder="e.g. Dombivli" />
              </div>

              <div class="form-group">
                <label>State</label>
                <input type="text" [(ngModel)]="formData.state" class="form-control" placeholder="e.g. Maharashtra" />
              </div>

              <div class="form-group">
                <label>PIN Code</label>
                <input
                  type="text"
                  name="pincode"
                  maxlength="6"
                  [(ngModel)]="formData.pincode"
                  (ngModelChange)="onPincodeChange($event)"
                  class="form-control"
                  placeholder="e.g. 421201"
                />
                @if (pinHint()) {
                  <div class="lookup-hint" [class.lookup-hint-warn]="pinHintIsWarn()" [class.lookup-hint-ok]="pinHintIsOk()">
                    @if (pinLoading()) {
                      <i class="fa fa-spinner fa-spin"></i>
                    }
                    <span>{{ pinHint() }}</span>
                  </div>
                }
              </div>

              <div class="form-group">
                <label>GSTIN (If confirmed)</label>
                <input
                  type="text"
                  name="gstin"
                  maxlength="15"
                  [(ngModel)]="formData.gstin"
                  (ngModelChange)="onGstinChange($event)"
                  (blur)="onGstinBlur()"
                  class="form-control"
                  placeholder="e.g. 27ABCDE1234F1Z5"
                />
                @if (gstinHint()) {
                  <div class="lookup-hint" [class.lookup-hint-warn]="gstinHintIsWarn()" [class.lookup-hint-ok]="gstinHintIsOk()">
                    @if (gstinLoading()) {
                      <i class="fa fa-spinner fa-spin"></i>
                    }
                    <span>{{ gstinHint() }}</span>
                  </div>
                }
              </div>
            </div>

            @if (errorMessage()) {
              <div class="error-msg">{{ errorMessage() }}</div>
            }
          </div>

          <div class="modal-footer">
            <button type="button" (click)="close()" class="btn btn-secondary">Cancel</button>
            <button type="button" (click)="saveCustomer()" class="btn btn-primary" [disabled]="saving()">
              {{ saving() ? 'Saving...' : (customer() ? 'Update Customer' : 'Create Customer') }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1100;
    }

    .modal-dialog {
      background: white;
      width: 100%;
      max-width: 650px;
      border-radius: 8px;
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
      overflow: hidden;
      max-height: 90vh;
      display: flex;
      flex-direction: column;
    }

    .modal-header {
      padding: 1.25rem 1.5rem;
      background: var(--navy, #061A43);
      color: white;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .modal-header h3 {
      margin: 0;
      font-size: 1.15rem;
      color: #ffffff !important;
      font-weight: 700;
    }

    .close-btn {
      background: none;
      border: none;
      color: white;
      font-size: 1.5rem;
      cursor: pointer;
    }

    .modal-body {
      padding: 1.5rem;
      overflow-y: auto;
    }

    .form-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
    }

    .full-width {
      grid-column: span 2;
    }

    .duplicate-warning {
      background: #fffbeb;
      border-left: 4px solid #f59e0b;
      padding: 0.75rem 1rem;
      border-radius: 4px;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      color: #b45309;
      font-size: 0.85rem;
      margin-bottom: 1rem;
    }

    .error-msg {
      margin-top: 1rem;
      padding: 0.75rem;
      background: #fee2e2;
      color: #dc2626;
      border-radius: 4px;
      font-size: 0.85rem;
    }

    .lookup-hint {
      margin-top: 4px;
      font-size: 11.5px;
      color: #64748b;
      display: flex;
      align-items: center;
      gap: 5px;
      line-height: 1.3;
    }

    .lookup-hint-ok {
      color: #15803d;
    }

    .lookup-hint-warn {
      color: #b45309;
    }

    .modal-footer {
      padding: 1rem 1.5rem;
      background: #f8fafc;
      display: flex;
      justify-content: flex-end;
      gap: 0.75rem;
      border-top: 1px solid #e2e8f0;
    }

    @media (max-width: 640px) {
      .modal-backdrop {
        padding: 10px;
      }
      .modal-dialog {
        max-height: 92dvh;
        border-radius: 12px;
      }
      .modal-header {
        padding: 0.9rem 1.1rem;
      }
      .modal-body {
        padding: 1rem;
      }
      .form-grid {
        grid-template-columns: 1fr;
        gap: 0.75rem;
      }
      .full-width {
        grid-column: span 1;
      }
      .modal-footer {
        padding: 0.85rem 1rem;
        flex-wrap: wrap;
      }
    }
  `],
})
export class CustomerFormModalComponent implements OnDestroy {
  private api = inject(ApiService);

  open = input<boolean>(false);
  customer = input<Customer | null>(null);
  existingCustomers = input<Customer[]>([]);

  closed = output<void>();
  saved = output<Customer>();

  saving = signal<boolean>(false);
  errorMessage = signal<string | null>(null);
  duplicateWarning = signal<string | null>(null);
  pinLoading = signal<boolean>(false);
  pinHint = signal<string | null>(null);
  pinHintIsOk = signal<boolean>(false);
  pinHintIsWarn = signal<boolean>(false);
  gstinLoading = signal<boolean>(false);
  gstinHint = signal<string | null>(null);
  gstinHintIsOk = signal<boolean>(false);
  gstinHintIsWarn = signal<boolean>(false);

  private pinTimer: ReturnType<typeof setTimeout> | null = null;
  private gstinTimer: ReturnType<typeof setTimeout> | null = null;
  private lastLookedUpPin = '';
  private lastLookedUpGstin = '';

  formData = this.createEmptyForm();

  constructor() {
    effect(() => {
      const isOpen = this.open();
      const c = this.customer();
      if (!isOpen) return;

      this.clearLookupTimers();
      this.duplicateWarning.set(null);
      this.errorMessage.set(null);
      this.saving.set(false);
      this.resetLookupHints();

      if (c) {
        const cName = c.name || c.customer_name || '';
        const cPhone = c.phone || c.mobile || '';
        this.lastLookedUpPin = (c.pincode || '').trim();
        this.lastLookedUpGstin = (c.gstin || '').trim().toUpperCase();
        this.formData = {
          customer_type: c.customer_type || 'BUSINESS',
          name: cName,
          customer_name: cName,
          contact_person: c.contact_person || '',
          phone: cPhone,
          mobile: cPhone,
          alternate_phone: c.alternate_phone || '',
          email: c.email || '',
          billing_address: c.billing_address || '',
          city: c.city || '',
          state: c.state || 'Maharashtra',
          state_code: c.state_code || '27',
          country: c.country || 'India',
          pincode: c.pincode || '',
          gstin: c.gstin || '',
          pan: c.pan || '',
          notes: c.notes || '',
        };
      } else {
        this.lastLookedUpPin = '';
        this.lastLookedUpGstin = '';
        this.formData = this.createEmptyForm();
      }
    });
  }

  ngOnDestroy(): void {
    this.clearLookupTimers();
  }

  private clearLookupTimers(): void {
    if (this.pinTimer) {
      clearTimeout(this.pinTimer);
      this.pinTimer = null;
    }
    if (this.gstinTimer) {
      clearTimeout(this.gstinTimer);
      this.gstinTimer = null;
    }
  }

  private resetLookupHints(): void {
    this.pinLoading.set(false);
    this.pinHint.set(null);
    this.pinHintIsOk.set(false);
    this.pinHintIsWarn.set(false);
    this.gstinLoading.set(false);
    this.gstinHint.set(null);
    this.gstinHintIsOk.set(false);
    this.gstinHintIsWarn.set(false);
  }

  onPincodeChange(rawValue: string): void {
    const cleaned = (rawValue || '').replace(/\D/g, '').slice(0, 6);
    if (cleaned !== this.formData.pincode) {
      this.formData.pincode = cleaned;
    }

    if (this.pinTimer) {
      clearTimeout(this.pinTimer);
      this.pinTimer = null;
    }

    if (cleaned.length < 6) {
      this.lastLookedUpPin = '';
      this.pinLoading.set(false);
      this.pinHint.set(null);
      this.pinHintIsOk.set(false);
      this.pinHintIsWarn.set(false);
      return;
    }

    if (cleaned === this.lastLookedUpPin) return;

    this.pinTimer = setTimeout(() => {
      this.fetchPincodeDetails(cleaned);
    }, 260);
  }

  private fetchPincodeDetails(pin: string): void {
    if (!/^[1-9][0-9]{5}$/.test(pin)) {
      this.pinLoading.set(false);
      this.pinHintIsOk.set(false);
      this.pinHintIsWarn.set(true);
      this.pinHint.set('Enter a valid 6-digit Indian PIN code.');
      return;
    }

    this.lastLookedUpPin = pin;
    this.pinLoading.set(true);
    this.pinHintIsOk.set(false);
    this.pinHintIsWarn.set(false);
    this.pinHint.set('Fetching city & state...');

    this.api.lookupPincode(pin).subscribe({
      next: (res) => {
        if ((this.formData.pincode || '').trim() !== pin) return;
        this.pinLoading.set(false);
        const info = res?.data;
        if (info) {
          if (info.city) this.formData.city = info.city;
          if (info.state) this.formData.state = info.state;
          if (info.state_code) this.formData.state_code = info.state_code;
          if (info.country) this.formData.country = info.country;
          this.pinHintIsWarn.set(false);
          this.pinHintIsOk.set(true);
          this.pinHint.set(
            `Fetched: ${[info.city, info.state].filter(Boolean).join(', ')} (editable)`
          );
        }
      },
      error: (err) => {
        if ((this.formData.pincode || '').trim() !== pin) return;
        this.pinLoading.set(false);
        this.pinHintIsOk.set(false);
        this.pinHintIsWarn.set(true);
        this.pinHint.set(
          err?.error?.message || 'Could not auto-fetch PIN code; you can enter city & state manually.'
        );
      },
    });
  }

  onGstinChange(rawValue: string): void {
    const cleaned = (rawValue || '').toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 15);
    if (cleaned !== this.formData.gstin) {
      this.formData.gstin = cleaned;
    }

    if (this.gstinTimer) {
      clearTimeout(this.gstinTimer);
      this.gstinTimer = null;
    }

    if (cleaned.length < 15) {
      this.lastLookedUpGstin = '';
      this.gstinLoading.set(false);
      this.gstinHint.set(null);
      this.gstinHintIsOk.set(false);
      this.gstinHintIsWarn.set(false);
      return;
    }

    if (cleaned === this.lastLookedUpGstin) return;

    this.gstinTimer = setTimeout(() => {
      this.fetchGstinDetails(cleaned);
    }, 260);
  }

  onGstinBlur(): void {
    this.checkForDuplicates();
    const cleaned = (this.formData.gstin || '').trim().toUpperCase();
    if (cleaned.length === 15 && cleaned !== this.lastLookedUpGstin) {
      if (this.gstinTimer) {
        clearTimeout(this.gstinTimer);
        this.gstinTimer = null;
      }
      this.fetchGstinDetails(cleaned);
    }
  }

  private fetchGstinDetails(gstin: string): void {
    if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)) {
      this.gstinLoading.set(false);
      this.gstinHintIsOk.set(false);
      this.gstinHintIsWarn.set(true);
      this.gstinHint.set('GSTIN format appears invalid (expected 15 alphanumeric characters).');
      return;
    }

    this.lastLookedUpGstin = gstin;
    this.gstinLoading.set(true);
    this.gstinHintIsOk.set(false);
    this.gstinHintIsWarn.set(false);
    this.gstinHint.set('Fetching GSTIN details...');

    this.api.lookupGstin(gstin).subscribe({
      next: (res) => {
        if ((this.formData.gstin || '').trim().toUpperCase() !== gstin) return;
        this.gstinLoading.set(false);
        const info = res?.data;
        if (!info) return;

        if (info.state) this.formData.state = info.state;
        if (info.state_code) this.formData.state_code = info.state_code;
        if (info.pan) this.formData.pan = info.pan;
        if (info.customer_type) this.formData.customer_type = info.customer_type;

        if (info.customer_name) {
          this.formData.customer_name = info.customer_name;
          this.formData.name = info.customer_name;
        }
        if (info.billing_address) {
          this.formData.billing_address = info.billing_address;
        }
        if (info.city) {
          this.formData.city = info.city;
        }
        if (info.pincode) {
          this.formData.pincode = info.pincode;
          this.lastLookedUpPin = info.pincode;
        }

        if (info.registry_lookup) {
          this.gstinHintIsWarn.set(!info.checksum_valid);
          this.gstinHintIsOk.set(info.checksum_valid);
          this.gstinHint.set(
            `GSTIN verified${info.gst_status ? ` (${info.gst_status})` : ''} — details auto-filled (editable).`
          );
        } else {
          this.gstinHintIsOk.set(info.checksum_valid);
          this.gstinHintIsWarn.set(!info.checksum_valid);
          this.gstinHint.set(
            info.checksum_valid
              ? info.state
                ? `Valid GSTIN · State auto-filled: ${info.state} (${info.state_code})`
                : 'Valid GSTIN format.'
              : 'GSTIN checksum warning; please verify characters. State auto-filled from prefix.'
          );
        }
      },
      error: (err) => {
        if ((this.formData.gstin || '').trim().toUpperCase() !== gstin) return;
        this.gstinLoading.set(false);
        this.gstinHintIsOk.set(false);
        this.gstinHintIsWarn.set(true);
        this.gstinHint.set(err?.error?.message || 'Unable to verify GSTIN automatically.');
      },
    });
  }

  private createEmptyForm() {
    return {
      customer_type: 'BUSINESS',
      name: '',
      customer_name: '',
      contact_person: '',
      phone: '',
      mobile: '',
      alternate_phone: '',
      email: '',
      billing_address: '',
      city: '',
      state: 'Maharashtra',
      state_code: '27',
      country: 'India',
      pincode: '',
      gstin: '',
      pan: '',
      notes: '',
    };
  }

  close() {
    this.closed.emit();
  }

  checkForDuplicates() {
    if (this.customer()) return;
    const name = (this.formData.name || this.formData.customer_name || '').trim().toLowerCase();
    const phone = (this.formData.phone || this.formData.mobile || '').trim();
    const gstin = (this.formData.gstin || '').trim().toLowerCase();

    if (!name && !phone && !gstin) {
      this.duplicateWarning.set(null);
      return;
    }

    const matches = this.existingCustomers().filter((c) => {
      const cName = (c.name || c.customer_name || '').toLowerCase();
      const cPhone = c.phone || c.mobile || '';
      if (name && cName === name) return true;
      if (phone && cPhone === phone) return true;
      if (gstin && c.gstin && c.gstin.toLowerCase() === gstin) return true;
      return false;
    });

    if (matches.length > 0) {
      const matchedName = matches[0].name || matches[0].customer_name;
      this.duplicateWarning.set(
        `Found ${matches.length} existing customer(s) with matching name, phone, or GSTIN: "${matchedName}" (${matches[0].customer_code}).`
      );
    } else {
      this.duplicateWarning.set(null);
    }
  }

  onMobileInput(val: string) {
    const digitsOnly = String(val || '').replace(/\D/g, '').slice(0, 10);
    this.formData.mobile = digitsOnly;
    this.formData.phone = digitsOnly;
  }

  saveCustomer() {
    const custName = (this.formData.name || this.formData.customer_name || '').trim();
    const custPhone = (this.formData.phone || this.formData.mobile || '').replace(/\D/g, '').trim();
    const custEmail = (this.formData.email || '').trim();

    if (!custName) {
      this.errorMessage.set('Customer name is required');
      return;
    }
    if (!/^\d{10}$/.test(custPhone)) {
      this.errorMessage.set('Mobile number must be exactly 10 digits');
      return;
    }
    if (!custEmail) {
      this.errorMessage.set('Official email is required');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(custEmail)) {
      this.errorMessage.set('Please enter a valid official email address');
      return;
    }
    if (!this.formData.billing_address.trim()) {
      this.errorMessage.set('Billing address is required');
      return;
    }

    this.saving.set(true);
    this.errorMessage.set(null);

    const payload = {
      ...this.formData,
      name: custName,
      customer_name: custName,
      email: custEmail,
      phone: custPhone,
      mobile: custPhone,
      alternate_phone: (this.formData.alternate_phone || '').trim(),
    };

    const edit = this.customer();
    if (edit) {
      this.api.updateCustomer(edit.id, payload).subscribe({
        next: (res) => {
          this.saving.set(false);
          this.saved.emit(res.data || res);
        },
        error: (err) => {
          this.saving.set(false);
          this.errorMessage.set(err.error?.message || err.error?.error || 'Failed to update customer');
        },
      });
    } else {
      this.api.createCustomer(payload).subscribe({
        next: (res) => {
          this.saving.set(false);
          this.saved.emit(res.data || res);
        },
        error: (err) => {
          this.saving.set(false);
          this.errorMessage.set(err.error?.message || err.error?.error || 'Failed to create customer');
        },
      });
    }
  }
}
