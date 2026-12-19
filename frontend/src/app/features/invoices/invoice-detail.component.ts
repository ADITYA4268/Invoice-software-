import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { Invoice, Payment } from '../../core/models';

@Component({
  selector: 'app-invoice-detail',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  template: `
    @if (invoice()) {
      <div class="detail-page">
        <!-- Top Action Bar -->
        <div class="detail-topbar">
          <div class="topbar-left">
            <a routerLink="/invoices" class="back-link">
              <i class="fa fa-arrow-left"></i> Back to Invoices
            </a>
            <div class="doc-title-row">
              <h1 class="doc-number">{{ invoice()!.invoice_number }}</h1>
              <span class="badge" [ngClass]="'badge-' + invoice()!.payment_status.toLowerCase()">
                {{ invoice()!.payment_status }}
              </span>
              <span class="status-chip">{{ invoice()!.status }}</span>
              @if (invoice()!.source_quotation_number || invoice()!.source_quotation_id || invoice()!.quotation_id) {
                <a [routerLink]="['/quotations', invoice()!.source_quotation_id || invoice()!.quotation_id]" class="source-link" title="Source Quotation">
                  <i class="fa fa-file-contract"></i> From Quote: {{ invoice()!.source_quotation_number || ('#' + (invoice()!.source_quotation_id || invoice()!.quotation_id)) }}
                </a>
              }
            </div>
          </div>

          <div class="topbar-actions">
            @if (invoice()!.status === 'DRAFT') {
              <a [routerLink]="['/invoices', invoice()!.id, 'edit']" class="btn btn-warning btn-sm">
                <i class="fa fa-pen"></i> Edit
              </a>
              <button (click)="issueInvoice()" class="btn btn-primary btn-sm">
                <i class="fa fa-check-circle"></i> Issue Invoice
              </button>
            }

            @if (invoice()!.balance_due > 0 && invoice()!.status !== 'CANCELLED') {
              <button (click)="openPaymentModal()" class="btn btn-success btn-sm">
                <i class="fa fa-money-bill-wave"></i> Record Payment
              </button>
            }

            <!-- Send Dropdown -->
            <div class="action-dropdown-wrap">
              <button type="button" class="btn btn-secondary btn-sm" (click)="toggleDropdown('send', $event)">
                <i class="fa fa-envelope"></i> Send <i class="fa fa-chevron-down caret-sm"></i>
              </button>
              @if (openDropdown() === 'send') {
                <div class="action-dropdown-menu" (click)="$event.stopPropagation()">
                  <button type="button" class="dd-item" (click)="openEmailComposer()">
                    <i class="fa fa-envelope"></i> Send Email
                  </button>
                  <button type="button" class="dd-item disabled" disabled title="No SMS gateway configured">
                    <i class="fa fa-comment-sms"></i> Send SMS <span class="dd-tag">Not Configured</span>
                  </button>
                </div>
              }
            </div>

            <!-- Edit Button -->
            <a [routerLink]="['/invoices', invoice()!.id, 'edit']" class="btn btn-secondary btn-sm" title="Edit Invoice">
              <i class="fa fa-pen"></i> Edit
            </a>

            <!-- Share Button -->
            <button type="button" class="btn btn-secondary btn-sm" (click)="openShareModal()">
              <i class="fa fa-share-from-square"></i> Share
            </button>

            <!-- PDF/Print Dropdown -->
            <div class="action-dropdown-wrap">
              <button type="button" class="btn btn-info btn-sm" (click)="toggleDropdown('pdf', $event)">
                <i class="fa fa-file-pdf"></i> PDF/Print <i class="fa fa-chevron-down caret-sm"></i>
              </button>
              @if (openDropdown() === 'pdf') {
                <div class="action-dropdown-menu" (click)="$event.stopPropagation()">
                  <button type="button" class="dd-item" (click)="downloadPdf(); openDropdown.set(null)">
                    <i class="fa fa-file-pdf"></i> PDF
                  </button>
                  <button type="button" class="dd-item" (click)="printDocument(); openDropdown.set(null)" [disabled]="printing()">
                    <i class="fa fa-print"></i> Print
                  </button>
                  <button type="button" class="dd-item" (click)="printSpecialDoc('delivery-note')">
                    <i class="fa fa-truck"></i> Print Delivery Note
                  </button>
                  <button type="button" class="dd-item" (click)="printSpecialDoc('packing-slip')">
                    <i class="fa fa-box-open"></i> Print Packing Slip
                  </button>
                </div>
              }
            </div>

            <!-- More Actions Dropdown -->
            <div class="action-dropdown-wrap">
              <button type="button" class="btn btn-secondary btn-sm" (click)="toggleDropdown('more', $event)">
                <i class="fa fa-ellipsis"></i>
              </button>
              @if (openDropdown() === 'more') {
                <div class="action-dropdown-menu right" (click)="$event.stopPropagation()">
                  <button type="button" class="dd-item" (click)="openDebitNoteModal()">
                    <i class="fa fa-file-circle-plus"></i> Create Debit Note
                  </button>
                  <button type="button" class="dd-item" (click)="cloneInvoice()">
                    <i class="fa fa-copy"></i> Clone
                  </button>
                  @if (invoice()!.status === 'DRAFT') {
                    <button type="button" class="dd-item danger" (click)="deleteDraftInvoice()">
                      <i class="fa fa-trash"></i> Delete
                    </button>
                  }
                  <button type="button" class="dd-item" (click)="openPreferencesModal()">
                    <i class="fa fa-sliders"></i> Invoice Preferences
                  </button>
                </div>
              }
            </div>
          </div>
        </div>

        <!-- Balance Alert / Status Banner -->
        <div class="stats-cards-grid">
          <div class="stat-card">
            <div class="stat-label">Total Invoiced</div>
            <div class="stat-val">₹{{ invoice()!.grand_total | number:'1.2-2' }}</div>
          </div>
          <div class="stat-card stat-success">
            <div class="stat-label">Amount Paid</div>
            <div class="stat-val">₹{{ (invoice()!.amount_paid || invoice()!.paid_amount || 0) | number:'1.2-2' }}</div>
          </div>
          <div class="stat-card" [ngClass]="invoice()!.balance_due > 0 ? 'stat-warning' : 'stat-neutral'">
            <div class="stat-label">Balance Due</div>
            <div class="stat-val">₹{{ invoice()!.balance_due | number:'1.2-2' }}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Due Date</div>
            <div class="stat-val date-val">{{ invoice()!.due_date ? (invoice()!.due_date | date:'dd MMM yyyy') : 'On Receipt' }}</div>
          </div>
        </div>

        <!-- Invoice Canvas Preview (Exact Zoho Indian GST Tax Invoice Standard) -->
        <div class="document-canvas">
          <!-- Top Header -->
          <div class="doc-header-row">
            <div class="supplier-info">
              <img src="/images/sedna-logo.png" alt="Sedna Technologies" class="doc-logo" />
              <div class="supplier-text">
                <div class="comp-title">Sedna Technologies</div>
                <div>B-317, Jai Estate, Dombivli E-421203</div>
                <div>9421830074 / 8425043894</div>
                <div>info@sednainfosystems.com</div>
                <div>India</div>
                <div class="comp-gstin">GSTIN 27ABWPN8632L1ZP</div>
              </div>
            </div>
            <div class="doc-title-box">
              <h1 class="main-doc-title">{{ invoice()!.invoice_type || 'TAX INVOICE' }}</h1>
            </div>
          </div>

          <!-- Metadata Box (2 columns) -->
          <div class="meta-box-grid">
            <div class="meta-left-col">
              <div class="meta-row">
                <span class="meta-label">#</span>
                <span class="meta-colon">:</span>
                <span class="meta-val">{{ invoice()!.invoice_number }}</span>
              </div>
              <div class="meta-row">
                <span class="meta-label">Invoice Date</span>
                <span class="meta-colon">:</span>
                <span class="meta-val">{{ invoice()!.issue_date | date:'dd/MM/yyyy' }}</span>
              </div>
              <div class="meta-row">
                <span class="meta-label">Terms</span>
                <span class="meta-colon">:</span>
                <span class="meta-val">{{ invoice()!.payment_terms || 'Due on Receipt' }}</span>
              </div>
              <div class="meta-row">
                <span class="meta-label">Due Date</span>
                <span class="meta-colon">:</span>
                <span class="meta-val">{{ invoice()!.due_date | date:'dd/MM/yyyy' }}</span>
              </div>
              @if (invoice()!.source_quotation_number) {
                <div class="meta-row">
                  <span class="meta-label">Ref Quotation</span>
                  <span class="meta-colon">:</span>
                  <span class="meta-val font-mono">{{ invoice()!.source_quotation_number }}</span>
                </div>
              }
            </div>

            <div class="meta-right-col">
              <div class="meta-row">
                <span class="meta-label">Place Of Supply</span>
                <span class="meta-colon">:</span>
                <span class="meta-val">{{ invoice()!.place_of_supply || 'Maharashtra (27)' }}</span>
              </div>
              @if (invoice()!.po_number) {
                <div class="meta-row">
                  <span class="meta-label">PO Number</span>
                  <span class="meta-colon">:</span>
                  <span class="meta-val">{{ invoice()!.po_number }}</span>
                </div>
              }
            </div>
          </div>

          <!-- Bill To Box -->
          <div class="bill-to-card">
            <div class="bill-to-header">Bill To</div>
            <div class="bill-to-content">
              <div class="client-name">{{ invoice()!.customer_name }}</div>
              @if (invoice()!.customer_gstin) {
                <div>GSTIN {{ invoice()!.customer_gstin }}</div>
              }
              @if (invoice()!.customer_address) {
                <div style="white-space: pre-line;">{{ invoice()!.customer_address }}</div>
              }
            </div>
          </div>

          <!-- Items Table (Zoho GST Grouped Columns) -->
          <div class="table-responsive">
            <table class="gst-items-table">
            <thead>
              @if (isIntraState()) {
                <tr>
                  <th rowspan="2" style="width: 4%;">#</th>
                  <th rowspan="2" class="text-left" style="width: 33%;">Item &amp; Description</th>
                  <th rowspan="2" style="width: 9%;">HSN/SAC</th>
                  <th rowspan="2" style="width: 8%;">Qty</th>
                  <th rowspan="2" class="text-right" style="width: 11%;">Rate</th>
                  <th colspan="2" style="width: 13%;">CGST</th>
                  <th colspan="2" style="width: 13%;">SGST</th>
                  <th rowspan="2" class="text-right" style="width: 9%;">Amount</th>
                </tr>
                <tr>
                  <th class="th-sub" style="width: 5%;">%</th>
                  <th class="th-sub text-right" style="width: 8%;">Amt</th>
                  <th class="th-sub" style="width: 5%;">%</th>
                  <th class="th-sub text-right" style="width: 8%;">Amt</th>
                </tr>
              } @else {
                <tr>
                  <th rowspan="2" style="width: 5%;">#</th>
                  <th rowspan="2" class="text-left" style="width: 40%;">Item &amp; Description</th>
                  <th rowspan="2" style="width: 10%;">HSN/SAC</th>
                  <th rowspan="2" style="width: 8%;">Qty</th>
                  <th rowspan="2" class="text-right" style="width: 12%;">Rate</th>
                  <th colspan="2" style="width: 15%;">IGST</th>
                  <th rowspan="2" class="text-right" style="width: 10%;">Amount</th>
                </tr>
                <tr>
                  <th class="th-sub" style="width: 6%;">%</th>
                  <th class="th-sub text-right" style="width: 9%;">Amt</th>
                </tr>
              }
            </thead>
            <tbody>
              @for (item of invoice()!.items; track $index) {
                <tr>
                  <td class="text-center">{{ $index + 1 }}</td>
                  <td class="text-left">
                    <div class="item-name-bold">{{ getItemTitle(item) }}</div>
                    @if (shouldShowItemDescription(item)) {
                      <div class="item-desc-text" style="white-space: pre-line;">{{ item.description }}</div>
                    }
                  </td>
                  <td class="text-center font-mono">{{ item.hsn_sac || '-' }}</td>
                  <td class="text-center">
                    {{ item.quantity | number:'1.2-2' }}<br>
                    <span class="unit-text">{{ item.unit || 'pcs' }}</span>
                  </td>
                  <td class="text-right font-mono">{{ item.unit_price | number:'1.2-2' }}</td>
                  @if (isIntraState()) {
                    <td class="text-center">{{ item.cgst_rate || 9 }}%</td>
                    <td class="text-right font-mono">{{ item.cgst_amount | number:'1.2-2' }}</td>
                    <td class="text-center">{{ item.sgst_rate || 9 }}%</td>
                    <td class="text-right font-mono">{{ item.sgst_amount | number:'1.2-2' }}</td>
                  } @else {
                    <td class="text-center">{{ item.igst_rate || 18 }}%</td>
                    <td class="text-right font-mono">{{ item.igst_amount | number:'1.2-2' }}</td>
                  }
                  <td class="text-right font-mono font-bold">{{ (item.taxable_amount || (item.quantity * item.unit_price)) | number:'1.2-2' }}</td>
                </tr>
              }
            </tbody>
          </table>
          </div>

          <!-- Bottom Split Section -->
          <div class="bottom-split-grid">
            <div class="bottom-left-col">
              <div class="words-block">
                <div class="section-title">Total In Words</div>
                <div class="words-value">
                  Indian Rupee {{ getWordsClean() }} Only
                </div>
              </div>

              <div class="notes-block">
                <div class="section-title">Notes</div>
                <div class="notes-content">{{ invoice()!.notes || 'Thanks for your business.' }}</div>
              </div>

              <div class="terms-block">
                <div class="section-title">Terms &amp; Conditions</div>
                <div class="bank-details-box">
                  <div class="bank-heading">Bank Details:</div>
                  <div>IDBI Bank</div>
                  <div>A/c No: 0669102000023791</div>
                  <div>A/c Name: Sedna Technologies</div>
                  <div>IFSC: IBKL0000669</div>
                  <div>GST IN No: 27ABWPN8632L1ZP</div>
                  <div>State: Maharashtra</div>
                  <div>Code: 27</div>
                </div>
              </div>
            </div>

            <div class="bottom-right-col">
              <table class="calc-table">
                <tr>
                  <td class="calc-label">Sub Total</td>
                  <td class="calc-val">{{ invoice()!.subtotal | number:'1.2-2' }}</td>
                </tr>
                @if (isIntraState()) {
                  <tr>
                    <td class="calc-label">CGST - 9%</td>
                    <td class="calc-val">{{ invoice()!.cgst_amount | number:'1.2-2' }}</td>
                  </tr>
                  <tr>
                    <td class="calc-label">SGST - 9%</td>
                    <td class="calc-val">{{ invoice()!.sgst_amount | number:'1.2-2' }}</td>
                  </tr>
                } @else {
                  <tr>
                    <td class="calc-label">IGST - 18%</td>
                    <td class="calc-val">{{ invoice()!.igst_amount | number:'1.2-2' }}</td>
                  </tr>
                }
                @if (invoice()!.round_off && invoice()!.round_off !== 0) {
                  <tr>
                    <td class="calc-label">Round Off</td>
                    <td class="calc-val">{{ invoice()!.round_off > 0 ? '+' : '' }}{{ invoice()!.round_off | number:'1.2-2' }}</td>
                  </tr>
                }
                <tr class="total-row">
                  <td class="calc-label">Total</td>
                  <td class="calc-val">&#8377;{{ invoice()!.grand_total | number:'1.2-2' }}</td>
                </tr>
                <tr>
                  <td class="calc-label">Payment Made</td>
                  <td class="calc-val paid-val">(-) {{ (invoice()!.amount_paid || invoice()!.paid_amount || 0) | number:'1.2-2' }}</td>
                </tr>
                <tr class="balance-due-row">
                  <td class="calc-label">Balance Due</td>
                  <td class="calc-val">&#8377;{{ invoice()!.balance_due | number:'1.2-2' }}</td>
                </tr>
              </table>

              <div class="signatory-wrapper">
                <div class="sig-comp">For Sedna Technologies</div>
                <div class="sig-line-box">
                  <div class="sig-line">Authorized Signature</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Payment Ledger Section -->
        <div class="ledger-section card">
          <div class="ledger-header">
            <h3><i class="fa fa-history"></i> Payment Ledger ({{ payments().length }} entries)</h3>
            @if (invoice()!.balance_due > 0) {
              <button (click)="openPaymentModal()" class="btn btn-primary btn-sm">
                <i class="fa fa-plus"></i> Record Payment
              </button>
            }
          </div>

          @if (payments().length === 0) {
            <div class="empty-payments">
              <p>No payments recorded yet against this invoice.</p>
            </div>
          } @else {
            <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Receipt / Ref #</th>
                  <th>Method</th>
                  <th>Transaction / Bank Ref</th>
                  <th>Recorded By</th>
                  <th>Notes</th>
                  <th>Status</th>
                  <th class="text-right">Amount (₹)</th>
                  <th class="text-center">Receipt</th>
                </tr>
              </thead>
              <tbody>
                @for (p of payments(); track p.id) {
                  <tr [class.is-reversed-row]="p.status === 'REVERSED'">
                    <td style="white-space: nowrap;">{{ p.payment_date | date:'dd MMM yyyy' }}</td>
                    <td style="white-space: nowrap;">
                      <span class="receipt-pill">{{ p.payment_number }}</span>
                    </td>
                    <td><span class="method-tag">{{ formatMethod(p.payment_method) }}</span></td>
                    <td>{{ p.transaction_reference || p.reference_number || '-' }}</td>
                    <td>{{ p.recorded_by_name || '-' }}</td>
                    <td>{{ p.notes || '-' }}</td>
                    <td style="white-space: nowrap;">
                      <span class="pay-status-badge" [class.is-void]="p.status === 'REVERSED'">
                        {{ p.status === 'REVERSED' ? 'REVERSED / VOID' : 'RECORDED' }}
                      </span>
                    </td>
                    <td class="text-right payment-amount" [class.amount-void]="p.status === 'REVERSED'" style="white-space: nowrap;">
                      ₹{{ p.amount | number:'1.2-2' }}
                    </td>
                    <td class="text-center" style="white-space: nowrap;">
                      <div class="receipt-actions-wrap">
                        <button
                          type="button"
                          class="btn-receipt-dl"
                          (click)="downloadReceipt(p)"
                          [disabled]="downloadingReceiptId() === p.id"
                          [title]="p.status === 'REVERSED' ? 'Download Void Audit Receipt' : 'Download Payment Receipt PDF'"
                        >
                          <i class="fa" [ngClass]="downloadingReceiptId() === p.id ? 'fa-spinner fa-spin' : 'fa-download'"></i>
                          {{ downloadingReceiptId() === p.id ? 'Generating...' : 'Download Receipt' }}
                        </button>
                        <button
                          type="button"
                          class="btn-receipt-print"
                          (click)="printReceipt(p)"
                          [disabled]="printingReceiptId() === p.id"
                          title="Print Receipt"
                        >
                          <i class="fa" [ngClass]="printingReceiptId() === p.id ? 'fa-spinner fa-spin' : 'fa-print'"></i>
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

        <!-- Saved Payment Drafts Banner -->
        @if (paymentDrafts().length > 0 && invoice()!.balance_due > 0) {
          <div class="card ledger-card" style="margin-bottom: 16px;">
            <div class="ledger-header">
              <h3><i class="fa fa-file-pen"></i> Saved Payment Drafts ({{ paymentDrafts().length }})</h3>
            </div>
            <div class="drafts-strip">
              @for (d of paymentDrafts(); track d.id) {
                <div class="draft-chip">
                  <span>₹{{ d.amount | number:'1.2-2' }} • {{ d.payment_date | date:'dd/MM/yyyy' }} • {{ formatMethod(d.payment_method) }}</span>
                  <button type="button" class="btn btn-primary btn-sm" (click)="resumeDraft(d)">Resume / Mark Paid</button>
                </div>
              }
            </div>
          </div>
        }

        <!-- Email Activity / History & Auto-Reminder Card -->
        <div class="card ledger-card" style="margin-top: 20px;">
          <div class="ledger-header">
            <div>
              <h3><i class="fa fa-envelope-open-text"></i> Email Activity &amp; Payment Reminders</h3>
              <div class="email-meta-line">
                <span>
                  <strong>Last Email Sent:</strong>
                  {{ emailSummary()?.lastEmailSent?.sent_at ? (emailSummary().lastEmailSent.sent_at | date:'dd MMM yyyy, hh:mm a':'Asia/Kolkata') : 'Never' }}
                </span>
                @if (emailSummary()?.reminderSchedule) {
                  <span>
                    • <strong>Next Reminder:</strong>
                    {{ emailSummary().reminderSchedule.is_enabled && emailSummary().reminderSchedule.next_reminder_at ? (emailSummary().reminderSchedule.next_reminder_at | date:'dd MMM yyyy, hh:mm a':'Asia/Kolkata') : 'Not scheduled' }}
                  </span>
                  <span>
                    • <strong>Reminders Sent:</strong> {{ emailSummary().reminderSchedule.reminders_sent_count || 0 }}
                  </span>
                }
              </div>
            </div>
            <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
              <label class="reminder-toggle-label">
                <input
                  type="checkbox"
                  [checked]="!!emailSummary()?.reminderSchedule?.is_enabled"
                  (change)="toggleReminder($any($event.target).checked)"
                />
                <span>2-Day Auto Reminders</span>
              </label>
              <button type="button" class="btn btn-primary btn-sm" (click)="openEmailComposer()">
                <i class="fa fa-paper-plane"></i> Send Email
              </button>
            </div>
          </div>

          @if ((emailSummary()?.history || []).length === 0) {
            <div class="empty-ledger">
              <i class="fa fa-envelope"></i> No emails sent for this invoice yet.
            </div>
          } @else {
            <div class="ledger-table-wrap">
              <table class="ledger-table">
                <thead>
                  <tr>
                    <th>Date &amp; Time (IST)</th>
                    <th>Type</th>
                    <th>Recipient</th>
                    <th>Subject</th>
                    <th>Trigger</th>
                    <th>Status</th>
                    <th>Attachment</th>
                    <th class="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  @for (em of emailSummary().history; track em.id) {
                    <tr>
                      <td>{{ (em.sent_at || em.last_attempted_at || em.created_at) | date:'dd/MM/yyyy hh:mm a':'Asia/Kolkata' }}</td>
                      <td><span class="method-tag">{{ em.email_type }}</span></td>
                      <td>{{ em.recipient_email }}</td>
                      <td>{{ em.subject }}</td>
                      <td>{{ em.trigger_type }}</td>
                      <td>
                        <span class="pay-status-badge" [class.is-void]="em.status === 'FAILED'">{{ em.status }}</span>
                        @if (em.status === 'FAILED' && em.error_message) {
                          <div style="font-size:11px; color:#dc2626;">{{ em.error_message }}</div>
                        }
                      </td>
                      <td>{{ formatAttachments(em.attachments_json) }}</td>
                      <td class="text-right">
                        <button type="button" class="btn-receipt-dl" (click)="selectedEmailDetail.set(em)">View</button>
                        @if (em.status === 'FAILED') {
                          <button type="button" class="btn-receipt-dl" style="margin-left:4px; color:#dc2626;" (click)="retryEmail(em.id)">Retry</button>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </div>

        <!-- Debit Notes Card (if any) -->
        @if (debitNotes().length > 0) {
          <div class="card ledger-card" style="margin-top: 16px;">
            <div class="ledger-header">
              <h3><i class="fa fa-file-circle-plus"></i> Linked Debit Notes ({{ debitNotes().length }})</h3>
            </div>
            <div class="ledger-table-wrap">
              <table class="ledger-table">
                <thead>
                  <tr>
                    <th>Debit Note #</th>
                    <th>Date</th>
                    <th>Reason</th>
                    <th class="text-right">Amount</th>
                    <th class="text-right">Print</th>
                  </tr>
                </thead>
                <tbody>
                  @for (dn of debitNotes(); track dn.id) {
                    <tr>
                      <td><strong>{{ dn.debit_note_number }}</strong></td>
                      <td>{{ dn.issue_date | date:'dd/MM/yyyy' }}</td>
                      <td>{{ dn.reason }}</td>
                      <td class="text-right"><strong>₹{{ dn.grand_total | number:'1.2-2' }}</strong></td>
                      <td class="text-right">
                        <button type="button" class="btn-receipt-dl" (click)="printDebitNote(dn.id)">Print / View</button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }

        <!-- Record Payment Modal (Enhanced with Drafts, TDS, Bank Charges, Attachments, Thank-You Email) -->
        @if (showPaymentModal()) {
          <div class="modal-backdrop" (click)="closePaymentModal()">
            <div class="modal-dialog modal-lg" (click)="$event.stopPropagation()">
              <div class="modal-header">
                <h3>Payment for {{ invoice()!.invoice_number }}</h3>
                <button type="button" class="close-btn" (click)="closePaymentModal()">&times;</button>
              </div>

              <div class="modal-body">
                <div class="payment-info-box">
                  <div>Customer: <strong>{{ invoice()!.customer_name }}</strong> @if (invoice()!.customer_pan) { <span class="pan-chip">PAN: {{ invoice()!.customer_pan }}</span> }</div>
                  <div>Balance Due: <strong class="text-warning">₹{{ invoice()!.balance_due | number:'1.2-2' }}</strong></div>
                </div>

                <div class="form-grid">
                  <div class="form-group">
                    <label>Customer Name *</label>
                    <input type="text" [value]="invoice()!.customer_name" class="form-control" readonly />
                  </div>

                  <div class="form-group">
                    <label>Payment # *</label>
                    <input type="text" [value]="editingDraftId() ? 'Draft #' + editingDraftId() : 'Auto-generated on Save'" class="form-control" readonly />
                  </div>

                  <div class="form-group">
                    <label>Amount Received (INR) *</label>
                    <input type="number" [(ngModel)]="paymentForm.amount" class="form-control" [max]="invoice()!.balance_due" min="0.01" step="0.01" />
                    <small class="hint">Cannot exceed balance ₹{{ invoice()!.balance_due }}</small>
                  </div>

                  <div class="form-group">
                    <label>Bank Charges (if any)</label>
                    <input type="number" [(ngModel)]="paymentForm.bank_charges" class="form-control" min="0" step="0.01" />
                  </div>

                  <div class="form-group">
                    <label>Payment Date *</label>
                    <input type="date" [(ngModel)]="paymentForm.payment_date" class="form-control" />
                  </div>

                  <div class="form-group">
                    <label>Payment Mode *</label>
                    <select [(ngModel)]="paymentForm.payment_method" class="form-control">
                      <option value="BANK_TRANSFER">Bank Transfer (NEFT/RTGS/IMPS)</option>
                      <option value="UPI">UPI / QR Code</option>
                      <option value="CHEQUE">Cheque</option>
                      <option value="CASH">Cash</option>
                      <option value="CARD">Credit/Debit Card</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>

                  <div class="form-group full-width">
                    <label>TDS Deducted?</label>
                    <div style="display:flex; gap:18px; align-items:center; margin-top:4px;">
                      <label style="font-weight:500;"><input type="radio" name="tdsOpt" [value]="false" [(ngModel)]="paymentForm.tds_deducted" /> No</label>
                      <label style="font-weight:500;"><input type="radio" name="tdsOpt" [value]="true" [(ngModel)]="paymentForm.tds_deducted" /> Yes, Income TDS</label>
                    </div>
                  </div>

                  @if (paymentForm.tds_deducted) {
                    <div class="form-group">
                      <label>TDS Amount (₹)</label>
                      <input type="number" [(ngModel)]="paymentForm.tds_amount" class="form-control" min="0" step="0.01" />
                    </div>
                    <div class="form-group">
                      <label>TDS Section / Details</label>
                      <input type="text" [(ngModel)]="paymentForm.tds_details" class="form-control" placeholder="e.g. 194J - 10%" />
                    </div>
                  }

                  <div class="form-group">
                    <label>Reference / UTR / Cheque #</label>
                    <input type="text" [(ngModel)]="paymentForm.transaction_reference" class="form-control" placeholder="e.g. UTR12345678" />
                  </div>

                  <div class="form-group full-width">
                    <label>Notes</label>
                    <textarea [(ngModel)]="paymentForm.notes" class="form-control" rows="2" placeholder="Payment notes or remarks"></textarea>
                  </div>

                  <div class="form-group full-width">
                    <label>Attachments (Max 3 files, 5MB each)</label>
                    <input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp" (change)="onPaymentFilesSelected($event)" class="form-control" />
                    @if (paymentSelectedFiles().length > 0) {
                      <div class="att-list">
                        @for (f of paymentSelectedFiles(); track $index) {
                          <span class="att-chip">
                            {{ f.name }} ({{ (f.size / 1024).toFixed(0) }} KB)
                            <button type="button" (click)="removePaymentFile($index)">&times;</button>
                          </span>
                        }
                      </div>
                    }
                  </div>

                  <div class="form-group full-width">
                    <label style="display:flex; gap:8px; align-items:center; cursor:pointer;">
                      <input type="checkbox" [(ngModel)]="paymentForm.send_thank_you" />
                      <span>Send a "Thank you" note for this payment</span>
                    </label>
                    @if (paymentForm.send_thank_you) {
                      <div class="recipient-box">
                        @for (em of paymentRecipients(); track em) {
                          <span class="recip-chip">
                            {{ em }}
                            <button type="button" (click)="removePaymentRecipient(em)">&times;</button>
                          </span>
                        }
                        <div class="add-recip-inline">
                          <input type="email" [(ngModel)]="newPaymentRecipient" placeholder="Add recipient email..." class="form-control" />
                          <button type="button" class="btn btn-secondary btn-sm" (click)="addPaymentRecipient()">Add</button>
                        </div>
                      </div>
                    }
                  </div>
                </div>

                @if (paymentError()) {
                  <div class="error-msg">{{ paymentError() }}</div>
                }
              </div>

              <div class="modal-footer">
                <button type="button" (click)="savePaymentDraft()" class="btn btn-secondary" [disabled]="submittingPayment()">Save as Draft</button>
                <button type="button" (click)="submitPayment()" class="btn btn-success" [disabled]="submittingPayment()">
                  {{ submittingPayment() ? 'Saving...' : 'Save as Paid' }}
                </button>
                <button type="button" (click)="closePaymentModal()" class="btn btn-secondary">Cancel</button>
              </div>
            </div>
          </div>
        }

        <!-- Send Email Composer Modal (Reference Image 2) -->
        @if (showEmailModal()) {
          <div class="modal-backdrop" (click)="showEmailModal.set(false)">
            <div class="modal-dialog modal-lg" (click)="$event.stopPropagation()">
              <div class="modal-header">
                <h3>Email To {{ invoice()!.customer_name }}</h3>
                <button type="button" class="close-btn" (click)="showEmailModal.set(false)">&times;</button>
              </div>
              <div class="modal-body">
                @if (emailError()) {
                  <div class="error-msg" style="margin-bottom:10px;">{{ emailError() }}</div>
                }
                <div class="email-composer-grid">
                  <div class="ec-row">
                    <label>From</label>
                    <div class="ec-val">{{ company()?.display_name || auth.activeOrganization()?.name }} &lt;{{ company()?.email }}&gt;</div>
                  </div>
                  <div class="ec-row">
                    <label>Send To</label>
                    <div class="ec-val">
                      <div class="recip-chips-wrap">
                        @for (em of emailToList(); track em) {
                          <span class="recip-chip">{{ em }} <button type="button" (click)="removeEmailTo(em)">&times;</button></span>
                        }
                      </div>
                      <div class="add-recip-inline">
                        <input type="email" [(ngModel)]="newEmailToInput" placeholder="Add email address..." class="form-control" />
                        <button type="button" class="btn btn-secondary btn-sm" (click)="addEmailTo()">Add Email</button>
                      </div>
                      @if (newlyAddedCustomerEmails().length > 0) {
                        <label style="display:flex; gap:6px; align-items:center; margin-top:6px; font-size:12px;">
                          <input type="checkbox" [(ngModel)]="saveNewEmailsToCustomer" />
                          <span>Save newly added email(s) to {{ invoice()!.customer_name }}'s contact records</span>
                        </label>
                      }
                    </div>
                  </div>
                  <div class="ec-row">
                    <label>Cc</label>
                    <input type="text" [(ngModel)]="emailCcInput" class="form-control" placeholder="Comma-separated CC emails (optional)" />
                  </div>
                  <div class="ec-row">
                    <label>Bcc</label>
                    <input type="text" [(ngModel)]="emailBccInput" class="form-control" placeholder="Comma-separated BCC emails (optional)" />
                  </div>
                  <div class="ec-row">
                    <label>Subject</label>
                    <input type="text" [(ngModel)]="emailSubject" class="form-control" />
                  </div>
                  <div class="ec-row">
                    <label>Attachment</label>
                    <div class="ec-val"><span class="att-chip"><i class="fa fa-file-pdf" style="color:#dc2626;"></i> {{ invoice()!.invoice_number }}.pdf</span></div>
                  </div>
                  <div class="ec-row">
                    <label>Body</label>
                    <textarea [(ngModel)]="emailBody" rows="10" class="form-control"></textarea>
                  </div>
                </div>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-success" (click)="sendInvoiceEmailNow()" [disabled]="sendingEmail()">
                  <i class="fa fa-paper-plane"></i> {{ sendingEmail() ? 'Sending...' : 'Send' }}
                </button>
                <button type="button" class="btn btn-secondary" (click)="showEmailModal.set(false)">Cancel</button>
              </div>
            </div>
          </div>
        }

        <!-- Email Detail Modal -->
        @if (selectedEmailDetail()) {
          <div class="modal-backdrop" (click)="selectedEmailDetail.set(null)">
            <div class="modal-dialog" (click)="$event.stopPropagation()">
              <div class="modal-header">
                <h3>Email Details</h3>
                <button type="button" class="close-btn" (click)="selectedEmailDetail.set(null)">&times;</button>
              </div>
              <div class="modal-body">
                <div><strong>Type:</strong> {{ selectedEmailDetail()!.email_type }} ({{ selectedEmailDetail()!.trigger_type }})</div>
                <div><strong>Status:</strong> {{ selectedEmailDetail()!.status }}</div>
                <div><strong>Recipient:</strong> {{ selectedEmailDetail()!.recipient_email }}</div>
                <div><strong>Subject:</strong> {{ selectedEmailDetail()!.subject }}</div>
                @if (selectedEmailDetail()!.error_message) {
                  <div class="error-msg" style="margin-top:8px;">{{ selectedEmailDetail()!.error_message }}</div>
                }
                <div style="margin-top:10px; border:1px solid #e2e8f0; border-radius:6px; padding:10px; max-height:260px; overflow:auto;" [innerHTML]="selectedEmailDetail()!.body_html"></div>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-secondary" (click)="selectedEmailDetail.set(null)">Close</button>
              </div>
            </div>
          </div>
        }

        <!-- Share Invoice Link Modal (Reference Image 9) -->
        @if (showShareModal()) {
          <div class="modal-backdrop" (click)="showShareModal.set(false)">
            <div class="modal-dialog" (click)="$event.stopPropagation()">
              <div class="modal-header">
                <h3>Share Invoice Link</h3>
                <button type="button" class="close-btn" (click)="showShareModal.set(false)">&times;</button>
              </div>
              <div class="modal-body">
                <div class="form-group" style="margin-bottom:10px;">
                  <label>Visibility</label>
                  <select [(ngModel)]="shareVisibility" class="form-control">
                    <option value="PUBLIC">Public</option>
                    <option value="PRIVATE">Private (Authenticated Organization User)</option>
                  </select>
                </div>
                <p style="font-size:12.5px; color:#64748b; margin-bottom:10px;">
                  Select an expiration date and generate the link to share it with your customer. Anyone with access to a public link can view, print, or download it.
                </p>
                <div class="form-group" style="margin-bottom:8px;">
                  <label>Link Expiration Date *</label>
                  <input type="date" [(ngModel)]="shareExpiresAt" [disabled]="shareNeverExpire" class="form-control" />
                </div>
                <label style="display:flex; gap:8px; align-items:center; font-size:13px; margin-bottom:12px;">
                  <input type="checkbox" [(ngModel)]="shareNeverExpire" />
                  <span>Set as never expire</span>
                </label>

                @if (shareError()) {
                  <div class="error-msg" style="margin-bottom:10px;">{{ shareError() }}</div>
                }
                @if (generatedShareUrl()) {
                  <div class="share-url-box">
                    <input type="text" [value]="generatedShareUrl()" readonly class="form-control" />
                    <button type="button" class="btn btn-primary btn-sm" (click)="copyShareUrl()">Copy Link</button>
                  </div>
                }
                @if (shareStatusMsg()) {
                  <div style="font-size:12.5px; color:#16a34a; margin-top:6px;">{{ shareStatusMsg() }}</div>
                }
              </div>
              <div class="modal-footer" style="justify-content:flex-start;">
                <button type="button" class="btn btn-success" (click)="generateShareLink()" [disabled]="generatingShare()">
                  {{ generatingShare() ? 'Generating...' : 'Generate Link' }}
                </button>
                <button type="button" class="btn btn-secondary" (click)="disableAllShareLinks()">
                  Disable All Active Links
                </button>
              </div>
            </div>
          </div>
        }

        <!-- Create Debit Note Modal -->
        @if (showDebitNoteModal()) {
          <div class="modal-backdrop" (click)="showDebitNoteModal.set(false)">
            <div class="modal-dialog" (click)="$event.stopPropagation()">
              <div class="modal-header">
                <h3>Create Debit Note for {{ invoice()!.invoice_number }}</h3>
                <button type="button" class="close-btn" (click)="showDebitNoteModal.set(false)">&times;</button>
              </div>
              <div class="modal-body">
                <div class="form-group" style="margin-bottom:10px;">
                  <label>Reason *</label>
                  <input type="text" [(ngModel)]="dnForm.reason" class="form-control" placeholder="e.g. Additional charges / rate adjustment" />
                </div>
                <div class="form-group" style="margin-bottom:10px;">
                  <label>Item Description *</label>
                  <input type="text" [(ngModel)]="dnForm.description" class="form-control" />
                </div>
                <div class="form-grid">
                  <div class="form-group">
                    <label>Quantity</label>
                    <input type="number" [(ngModel)]="dnForm.quantity" class="form-control" min="1" />
                  </div>
                  <div class="form-group">
                    <label>Unit Price (₹)</label>
                    <input type="number" [(ngModel)]="dnForm.unit_price" class="form-control" min="0.01" step="0.01" />
                  </div>
                </div>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-secondary" (click)="showDebitNoteModal.set(false)">Cancel</button>
                <button type="button" class="btn btn-primary" (click)="submitDebitNote()">Create Debit Note</button>
              </div>
            </div>
          </div>
        }

        <!-- Invoice Preferences Modal -->
        @if (showPreferencesModal()) {
          <div class="modal-backdrop" (click)="showPreferencesModal.set(false)">
            <div class="modal-dialog" (click)="$event.stopPropagation()">
              <div class="modal-header">
                <h3>Invoice Preferences ({{ auth.activeOrganization()?.name }})</h3>
                <button type="button" class="close-btn" (click)="showPreferencesModal.set(false)">&times;</button>
              </div>
              <div class="modal-body">
                <div class="form-group" style="margin-bottom:10px;">
                  <label>Default Payment Terms</label>
                  <input type="text" [(ngModel)]="prefForm.default_payment_terms" class="form-control" />
                </div>
                <div class="form-group" style="margin-bottom:10px;">
                  <label>Invoice Numbering Pattern</label>
                  <input type="text" [(ngModel)]="prefForm.invoice_number_pattern" class="form-control" />
                </div>
                <div class="form-group">
                  <label>Default Notes</label>
                  <textarea [(ngModel)]="prefForm.default_note" class="form-control" rows="2"></textarea>
                </div>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-secondary" (click)="showPreferencesModal.set(false)">Cancel</button>
                <button type="button" class="btn btn-primary" (click)="savePreferences()">Save Preferences</button>
              </div>
            </div>
          </div>
        }

        <!-- Payment Confirmation & Receipt Modal -->
        @if (lastRecordedReceipt()) {
          <div class="modal-backdrop" (click)="closeReceiptConfirmation()">
            <div class="modal-dialog receipt-confirm-dialog" (click)="$event.stopPropagation()">
              <div class="modal-header receipt-confirm-header">
                <h3><i class="fa fa-check-circle" style="margin-right: 8px; color: #22c55e;"></i>Payment Recorded Successfully</h3>
                <button type="button" class="close-btn" (click)="closeReceiptConfirmation()">&times;</button>
              </div>
              <div class="modal-body">
                <div class="receipt-confirm-summary">
                  <div class="rc-row">
                    <span>Receipt Number</span>
                    <strong class="receipt-pill">{{ lastRecordedReceipt()!.paymentNumber }}</strong>
                  </div>
                  <div class="rc-row">
                    <span>Invoice Number</span>
                    <strong>{{ lastRecordedReceipt()!.invoiceNumber }}</strong>
                  </div>
                  <div class="rc-row">
                    <span>Payment Amount</span>
                    <strong class="rc-amount">₹{{ lastRecordedReceipt()!.amount | number:'1.2-2' }}</strong>
                  </div>
                  <div class="rc-row">
                    <span>Status</span>
                    <span class="badge" [ngClass]="lastRecordedReceipt()!.balanceAfter <= 0 ? 'badge-paid' : 'badge-partially_paid'">
                      {{ lastRecordedReceipt()!.statusLabel }}
                    </span>
                  </div>
                  <div class="rc-row">
                    <span>Remaining Balance</span>
                    <strong>₹{{ lastRecordedReceipt()!.balanceAfter | number:'1.2-2' }}</strong>
                  </div>
                </div>

                @if (receiptPdfError()) {
                  <div class="receipt-warn-msg">
                    <i class="fa fa-exclamation-triangle"></i>
                    <span>{{ receiptPdfError() }}</span>
                  </div>
                } @else {
                  <p class="rc-hint">
                    <i class="fa fa-file-pdf"></i>
                    Your payment receipt has been generated and is ready to download or print.
                  </p>
                }
              </div>
              <div class="modal-footer">
                <button type="button" (click)="closeReceiptConfirmation()" class="btn btn-secondary">Close</button>
                <button
                  type="button"
                  (click)="printReceiptById(lastRecordedReceipt()!.paymentId)"
                  class="btn btn-info"
                  [disabled]="printingReceiptId() === lastRecordedReceipt()!.paymentId"
                >
                  <i class="fa" [ngClass]="printingReceiptId() === lastRecordedReceipt()!.paymentId ? 'fa-spinner fa-spin' : 'fa-print'"></i>
                  Print Receipt
                </button>
                <button
                  type="button"
                  (click)="downloadReceiptById(lastRecordedReceipt()!.paymentId, lastRecordedReceipt()!.paymentNumber)"
                  class="btn btn-primary"
                  [disabled]="downloadingReceiptId() === lastRecordedReceipt()!.paymentId"
                >
                  <i class="fa" [ngClass]="downloadingReceiptId() === lastRecordedReceipt()!.paymentId ? 'fa-spinner fa-spin' : 'fa-download'"></i>
                  {{ downloadingReceiptId() === lastRecordedReceipt()!.paymentId ? 'Generating...' : 'Download Receipt' }}
                </button>
              </div>
            </div>
          </div>
        }
      </div>
    }
  `,
  styles: [`
    .detail-page {
      max-width: 1020px;
      margin: 0 auto;
      padding-bottom: 3rem;
    }

    .detail-topbar {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 1rem;
      margin-bottom: 1.5rem;
      background: white;
      padding: 1.25rem 1.75rem;
      border-radius: 8px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.06);
    }

    .back-link {
      font-size: 0.85rem;
      color: var(--navy-light);
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      margin-bottom: 0.4rem;
    }

    .doc-title-row {
      display: flex;
      align-items: center;
      gap: 0.85rem;
    }

    .doc-number {
      margin: 0;
      font-size: 1.6rem;
      font-family: var(--font-heading);
      color: var(--navy);
      white-space: nowrap;
    }

    .status-chip {
      background: #e2e8f0;
      color: #334155;
      font-size: 0.75rem;
      padding: 0.2rem 0.6rem;
      border-radius: 4px;
      font-weight: 600;
    }

    .source-link {
      font-size: 0.8rem;
      color: #0284c7;
      text-decoration: none;
    }

    .topbar-actions {
      display: flex;
      gap: 0.5rem;
    }

    .stats-cards-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 1rem;
      margin-bottom: 1.5rem;
    }

    .stat-card {
      background: white;
      padding: 1rem 1.25rem;
      border-radius: 8px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.05);
      border-left: 4px solid var(--navy-light);
    }

    .stat-label {
      font-size: 0.8rem;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .stat-val {
      font-size: 1.4rem;
      font-weight: 700;
      color: var(--text-dark);
      margin-top: 0.25rem;
    }

    .stat-success { border-left-color: #10b981; }
    .stat-warning { border-left-color: #f59e0b; }
    .stat-neutral { border-left-color: #64748b; }
    .date-val { font-size: 1rem; font-weight: 600; color: #475569; }

    /* Exact Zoho Standard Invoice Canvas */
    .document-canvas {
      background: #ffffff;
      padding: 48px 56px;
      border-radius: 4px;
      border: 1px solid #d1d5db;
      box-shadow: 0 4px 15px rgba(0, 0, 0, 0.05);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 13.5px;
      line-height: 1.45;
      color: #111827;
      margin-bottom: 2rem;
    }

    .doc-header-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 18px;
    }

    .supplier-info {
      display: flex;
      gap: 20px;
      align-items: flex-start;
      max-width: 65%;
    }

    .doc-logo {
      max-width: 140px;
      max-height: 70px;
      object-fit: contain;
    }

    .supplier-text {
      font-size: 13px;
      color: #1f2937;
      line-height: 1.4;
    }

    .comp-title {
      font-size: 17px;
      font-weight: 700;
      color: #000000;
      margin-bottom: 3px;
    }

    .comp-gstin {
      font-weight: 600;
      color: #111827;
      margin-top: 3px;
    }

    .doc-title-box {
      text-align: right;
    }

    .main-doc-title {
      font-size: 24px;
      font-weight: 700;
      letter-spacing: 0.5px;
      color: #000000;
      margin: 45px 0 0 0;
      text-transform: uppercase;
    }

    /* Meta Box Grid */
    .meta-box-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      border: 1px solid #9ca3af;
      margin-bottom: 14px;
      font-size: 13px;
    }

    .meta-left-col {
      padding: 8px 12px;
      border-right: 1px solid #9ca3af;
    }

    .meta-right-col {
      padding: 8px 12px;
    }

    .meta-row {
      display: flex;
      margin-bottom: 3px;
    }

    .meta-label {
      width: 125px;
      color: #374151;
    }

    .meta-colon {
      width: 14px;
      text-align: center;
    }

    .meta-val {
      font-weight: 600;
      color: #000000;
      flex: 1;
    }

    /* Bill To Card */
    .bill-to-card {
      border: 1px solid #9ca3af;
      margin-bottom: 14px;
      font-size: 13px;
    }

    .bill-to-header {
      background-color: #ffffff;
      padding: 6px 12px;
      font-weight: 700;
      color: #111827;
      border-bottom: 1px solid #e5e7eb;
    }

    .bill-to-content {
      padding: 8px 12px;
      line-height: 1.45;
    }

    .client-name {
      font-size: 14px;
      font-weight: 700;
      color: #000000;
      margin-bottom: 2px;
    }

    /* GST Items Table */
    .gst-items-table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #9ca3af;
      margin-bottom: 14px;
      font-size: 13px;
    }

    .gst-items-table th, .gst-items-table td {
      border: 1px solid #9ca3af;
      padding: 7px 8px;
    }

    .gst-items-table th {
      background-color: #f9fafb;
      font-weight: 700;
      color: #111827;
      text-align: center;
      font-size: 12px;
    }

    .th-sub {
      border-top: 1px solid #9ca3af;
      font-size: 11px;
    }

    .gst-items-table td {
      vertical-align: top;
    }

    .text-center { text-align: center; }
    .text-right { text-align: right; }
    .text-left { text-align: left; }

    .item-name-bold {
      font-weight: 500;
      color: #1e293b;
      font-size: 15px;
    }

    .item-desc-text {
      color: #475569;
      font-size: 14px;
      margin-top: 3px;
      line-height: 1.4;
    }

    .item-badge-add {
      display: inline-block;
      font-size: 9px;
      font-weight: 700;
      background: #fef3c7;
      color: #92400e;
      border: 1px solid #fde68a;
      padding: 1px 5px;
      border-radius: 3px;
      margin-bottom: 3px;
      text-transform: uppercase;
    }

    .unit-text {
      font-size: 11px;
      color: #4b5563;
    }

    /* Bottom Split Section */
    .bottom-split-grid {
      display: grid;
      grid-template-columns: 55% 45%;
      gap: 16px;
    }

    .section-title {
      font-size: 13px;
      font-weight: 600;
      color: #374151;
      margin-bottom: 3px;
    }

    .words-block {
      margin-bottom: 16px;
    }

    .words-value {
      font-size: 13.5px;
      font-weight: 700;
      font-style: italic;
      color: #000000;
      line-height: 1.4;
    }

    .notes-block {
      margin-bottom: 16px;
      font-size: 13px;
      line-height: 1.45;
    }

    .terms-block {
      font-size: 13px;
      line-height: 1.45;
      color: #1f2937;
    }

    .bank-details-box {
      font-size: 15px;
      line-height: 1.55;
      color: #111827;
      font-weight: 500;
      margin-top: 4px;
    }

    .bank-heading {
      font-size: 15.5px;
      font-weight: 700;
      color: #111827;
      margin-bottom: 3px;
    }

    /* Calculation Table */
    .calc-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
      margin-bottom: 28px;
    }

    .calc-table td {
      padding: 4px 0;
    }

    .calc-label {
      text-align: right;
      padding-right: 20px;
      color: #374151;
    }

    .calc-val {
      text-align: right;
      font-weight: 600;
      color: #111827;
      width: 110px;
    }

    .total-row td {
      border-top: 1px solid #9ca3af;
      padding-top: 6px;
      font-size: 14.5px;
      font-weight: 700;
      color: #000000;
    }

    .paid-val {
      color: #dc2626;
      font-weight: 600;
    }

    .balance-due-row td {
      border-top: 1px solid #e5e7eb;
      padding-top: 6px;
      font-size: 14.5px;
      font-weight: 700;
      color: #000000;
    }

    /* Signature Box */
    .signatory-wrapper {
      text-align: right;
      margin-top: 16px;
    }

    .sig-comp {
      font-size: 13px;
      font-weight: 600;
      color: #111827;
      margin-bottom: 50px;
    }

    .sig-line-box {
      display: inline-block;
      text-align: center;
      width: 200px;
    }

    .sig-line {
      border-top: 1px solid #6b7280;
      padding-top: 5px;
      font-size: 12px;
      color: #374151;
    }

    /* Payment Ledger Section */
    .ledger-section {
      background: white;
      padding: 1.5rem;
      border-radius: 8px;
    }

    .ledger-section .data-table th,
    .ledger-section .data-table td {
      padding: 10px 8px;
      font-size: 12.5px;
    }

    .ledger-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 1rem;
    }

    .ledger-header h3 {
      margin: 0;
      color: var(--navy);
      font-size: 1.15rem;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .receipt-pill {
      font-family: 'JetBrains Mono', 'Consolas', monospace;
      font-weight: 700;
      color: #1e3a8a;
      font-size: 12px;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      padding: 3px 8px;
      border-radius: 6px;
      display: inline-block;
      white-space: nowrap;
    }

    .method-tag {
      background: #f1f5f9;
      padding: 3px 8px;
      border-radius: 20px;
      font-size: 11.5px;
      font-weight: 600;
      color: #334155;
      border: 1px solid #e2e8f0;
      white-space: nowrap;
      display: inline-block;
    }

    .payment-amount {
      color: #059669;
      font-weight: 700;
    }

    .empty-payments {
      text-align: center;
      padding: 2rem;
      color: var(--text-muted);
    }

    /* Modal */
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(0,0,0,0.5);
      padding: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
    }

    .modal-dialog {
      background: white;
      width: 100%;
      max-width: 550px;
      max-height: 92dvh;
      border-radius: 8px;
      box-shadow: 0 10px 25px rgba(0,0,0,0.2);
      overflow: hidden;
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

    .modal-header h3 { margin: 0; font-size: 1.1rem; color: #ffffff !important; }
    .close-btn { background: none; border: none; color: white; font-size: 1.5rem; cursor: pointer; }

    .modal-body {
      padding: 1.5rem;
      overflow-y: auto;
    }

    .payment-info-box {
      background: #f8fafc;
      padding: 0.85rem;
      border-radius: 4px;
      margin-bottom: 1.25rem;
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
    }

    .form-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
    }

    .full-width {
      grid-column: span 2;
    }

    .hint {
      color: var(--text-muted);
      font-size: 0.75rem;
    }

    .error-msg {
      margin-top: 1rem;
      padding: 0.75rem;
      background: #fee2e2;
      color: #dc2626;
      border-radius: 4px;
      font-size: 0.85rem;
    }

    .modal-footer {
      padding: 1rem 1.5rem;
      background: #f8fafc;
      display: flex;
      justify-content: flex-end;
      gap: 0.75rem;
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

    .is-reversed-row {
      background: #fef2f2;
    }

    .amount-void {
      color: #dc2626;
      text-decoration: line-through;
    }

    .receipt-actions-wrap {
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }

    .btn-receipt-dl {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 4px 9px;
      font-size: 11.5px;
      font-weight: 600;
      color: #0d2238;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      border-radius: 6px;
      cursor: pointer;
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
      padding: 4px 8px;
      font-size: 11.5px;
      color: #475569;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      cursor: pointer;
    }

    .receipt-confirm-header {
      background: #0d2238;
      border-bottom: 3px solid #d97706;
    }

    .receipt-confirm-summary {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 0.9rem 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.55rem;
      margin-bottom: 1rem;
    }

    .rc-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.9rem;
    }

    .rc-amount {
      font-size: 1.1rem;
      color: #059669;
    }

    .rc-hint {
      margin: 0;
      font-size: 0.85rem;
      color: #475569;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .receipt-warn-msg {
      padding: 0.75rem;
      background: #fffbeb;
      color: #92400e;
      border: 1px solid #fcd34d;
      border-radius: 6px;
      font-size: 0.85rem;
      display: flex;
      align-items: flex-start;
      gap: 0.5rem;
    }

    @media (max-width: 960px) {
      .detail-topbar {
        flex-wrap: wrap;
        gap: 12px;
        padding: 1rem 1.25rem;
      }
      .topbar-actions {
        flex-wrap: wrap;
      }
      .stats-cards-grid {
        grid-template-columns: repeat(2, 1fr);
      }
      .document-canvas {
        padding: 26px 22px;
      }
    }

    @media (max-width: 680px) {
      .stats-cards-grid {
        grid-template-columns: 1fr;
      }
      .doc-title-row {
        flex-wrap: wrap;
        gap: 8px;
      }
      .doc-number {
        font-size: 1.25rem;
      }
      .document-canvas {
        padding: 16px 12px;
      }
      .doc-header-row {
        flex-direction: column;
        gap: 12px;
      }
      .supplier-info {
        max-width: 100%;
        flex-direction: column;
        gap: 10px;
      }
      .doc-title-box {
        text-align: left;
      }
      .main-doc-title {
        margin-top: 8px;
        font-size: 20px;
      }
      .meta-box-grid {
        grid-template-columns: 1fr;
      }
      .meta-left-col {
        border-right: none;
        border-bottom: 1px solid #9ca3af;
      }
      .meta-label {
        width: 102px;
      }
      .gst-items-table {
        min-width: 640px;
      }
      .bottom-split-grid {
        grid-template-columns: 1fr;
      }
      .form-grid {
        grid-template-columns: 1fr;
      }
      .full-width {
        grid-column: span 1;
      }
      .modal-body {
        padding: 1rem;
      }
      .modal-footer {
        flex-wrap: wrap;
      }
    }

    /* Action Dropdowns & Modals */
    .action-dropdown-wrap { position: relative; display: inline-block; }
    .caret-sm { font-size: 10px; margin-left: 3px; }
    .action-dropdown-menu {
      position: absolute; top: calc(100% + 4px); left: 0; min-width: 195px;
      background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px;
      box-shadow: 0 12px 30px rgba(15, 23, 42, 0.14); z-index: 600; padding: 4px;
      display: flex; flex-direction: column;
    }
    .action-dropdown-menu.right { left: auto; right: 0; }
    .dd-item {
      display: flex; align-items: center; gap: 8px; width: 100%; padding: 8px 10px;
      border: none; background: transparent; text-align: left; font-size: 12.5px;
      font-weight: 600; color: #1e293b; border-radius: 6px; cursor: pointer;
    }
    .dd-item:hover:not(:disabled) { background: #eff6ff; color: #2563eb; }
    .dd-item.danger { color: #dc2626; }
    .dd-item.disabled { opacity: 0.55; cursor: not-allowed; }
    .dd-tag { margin-left: auto; font-size: 10px; background: #f1f5f9; padding: 1px 6px; border-radius: 999px; }

    .email-meta-line { font-size: 12px; color: #64748b; margin-top: 4px; display: flex; flex-wrap: wrap; gap: 8px; }
    .reminder-toggle-label { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 600; cursor: pointer; }
    .drafts-strip { display: flex; flex-wrap: wrap; gap: 10px; padding: 12px 16px; }
    .draft-chip { display: flex; align-items: center; gap: 10px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 6px 12px; font-size: 12.5px; }
    .modal-lg { max-width: 720px; width: 95%; }
    .pan-chip { margin-left: 8px; background: #e0f2fe; color: #0369a1; font-size: 11px; padding: 1px 7px; border-radius: 999px; font-weight: 700; }
    .att-list, .recip-chips-wrap { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
    .att-chip, .recip-chip {
      display: inline-flex; align-items: center; gap: 6px; background: #f1f5f9;
      border: 1px solid #cbd5e1; padding: 3px 8px; border-radius: 999px; font-size: 12px;
    }
    .att-chip button, .recip-chip button { border: none; background: transparent; cursor: pointer; font-weight: 700; color: #64748b; }
    .recipient-box { margin-top: 8px; padding: 8px; border: 1px solid #e2e8f0; border-radius: 8px; background: #f8fafc; }
    .add-recip-inline { display: flex; gap: 6px; margin-top: 6px; }
    .email-composer-grid { display: flex; flex-direction: column; gap: 10px; }
    .ec-row { display: grid; grid-template-columns: 95px 1fr; gap: 10px; align-items: start; }
    .ec-row label { font-size: 12.5px; font-weight: 600; color: #475569; padding-top: 6px; }
    .ec-val { font-size: 13px; color: #0f172a; padding-top: 4px; }
    .share-url-box { display: flex; gap: 8px; margin-top: 8px; }
  `]
})
export class InvoiceDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiService);
  auth = inject(AuthService);

  invoice = signal<Invoice | null>(null);
  payments = signal<Payment[]>([]);
  company = signal<any>(null);
  emailSummary = signal<any>(null);
  paymentDrafts = signal<any[]>([]);
  debitNotes = signal<any[]>([]);
  openDropdown = signal<'send' | 'pdf' | 'more' | null>(null);

  showPaymentModal = signal<boolean>(false);
  submittingPayment = signal<boolean>(false);
  paymentError = signal<string | null>(null);
  editingDraftId = signal<number | null>(null);
  paymentSelectedFiles = signal<File[]>([]);
  paymentRecipients = signal<string[]>([]);
  newPaymentRecipient = '';

  showEmailModal = signal<boolean>(false);
  sendingEmail = signal<boolean>(false);
  emailError = signal<string | null>(null);
  emailToList = signal<string[]>([]);
  newlyAddedCustomerEmails = signal<string[]>([]);
  saveNewEmailsToCustomer = false;
  newEmailToInput = '';
  emailCcInput = '';
  emailBccInput = '';
  emailSubject = '';
  emailBody = '';
  selectedEmailDetail = signal<any>(null);

  showShareModal = signal<boolean>(false);
  generatingShare = signal<boolean>(false);
  shareVisibility: 'PUBLIC' | 'PRIVATE' = 'PUBLIC';
  shareExpiresAt = new Date(Date.now() + 90 * 86400000).toISOString().substring(0, 10);
  shareNeverExpire = false;
  generatedShareUrl = signal<string | null>(null);
  shareError = signal<string | null>(null);
  shareStatusMsg = signal<string | null>(null);

  showDebitNoteModal = signal<boolean>(false);
  dnForm = { reason: '', description: '', quantity: 1, unit_price: 0 };

  showPreferencesModal = signal<boolean>(false);
  prefForm = { default_payment_terms: '', invoice_number_pattern: '', default_note: '' };
  printing = signal<boolean>(false);
  downloadingReceiptId = signal<number | null>(null);
  printingReceiptId = signal<number | null>(null);
  receiptPdfError = signal<string | null>(null);
  lastRecordedReceipt = signal<{
    paymentId: number;
    paymentNumber: string;
    invoiceNumber: string;
    amount: number;
    balanceAfter: number;
    statusLabel: string;
  } | null>(null);

  paymentForm: any = {
    amount: 0,
    payment_date: new Date().toISOString().substring(0, 10),
    payment_method: 'BANK_TRANSFER',
    transaction_reference: '',
    bank_charges: 0,
    tds_deducted: false,
    tds_amount: 0,
    tds_details: '',
    notes: '',
    send_thank_you: true,
  };

  formatAttachments(raw: any): string {
    if (!raw) return 'PDF';
    try {
      const arr = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return Array.isArray(arr) ? arr.join(', ') : String(raw);
    } catch {
      return String(raw);
    }
  }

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

  ngOnInit() {
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (id) {
        this.loadInvoice(Number(id));
      }
    });
  }

  loadInvoice(id: number) {
    this.api.getInvoice(id).subscribe({
      next: (res) => {
        this.invoice.set(res.data);
        this.paymentForm.amount = res.data.balance_due;
        this.loadPayments(id);
        this.loadExtras(id);
      },
      error: (err) => console.error('Error loading invoice', err)
    });
    this.api.getCompanyProfile().subscribe({
      next: (res) => this.company.set(res.data),
      error: () => {},
    });
  }

  loadExtras(invoiceId: number) {
    this.api.getInvoiceEmails(invoiceId).subscribe({
      next: (res) => this.emailSummary.set(res.data),
      error: () => {},
    });
    this.api.getPaymentDrafts(invoiceId).subscribe({
      next: (res) => this.paymentDrafts.set(res.data || []),
      error: () => {},
    });
    this.api.getInvoiceDebitNotes(invoiceId).subscribe({
      next: (res) => this.debitNotes.set(res.data || []),
      error: () => {},
    });
  }

  toggleDropdown(name: 'send' | 'pdf' | 'more', event: MouseEvent) {
    event.stopPropagation();
    this.openDropdown.update((cur) => (cur === name ? null : name));
  }

  openEmailComposer() {
    this.openDropdown.set(null);
    const inv = this.invoice();
    if (!inv) return;
    const comp = this.company() || {};
    const orgName = comp.display_name || comp.legal_name || this.auth.activeOrganization()?.name || 'Sedna';
    this.emailError.set(null);
    this.emailToList.set(inv.customer_email ? [inv.customer_email] : []);
    this.newlyAddedCustomerEmails.set([]);
    this.saveNewEmailsToCustomer = false;
    this.newEmailToInput = '';
    this.emailCcInput = '';
    this.emailBccInput = '';
    this.emailSubject = `Invoice - ${inv.invoice_number} from ${orgName}`;
    this.emailBody = `Dear ${inv.customer_name},

Greetings from ${orgName}.
Please find attached your invoice ${inv.invoice_number}.

Invoice Amount: ₹${Number(inv.grand_total || 0).toFixed(2)}
Amount Already Paid: ₹${Number(inv.paid_amount || 0).toFixed(2)}
Outstanding Balance: ₹${Number(inv.balance_due || 0).toFixed(2)}
Due Date: ${inv.due_date ? String(inv.due_date).substring(0, 10) : 'On Receipt'}

We kindly request you to arrange payment of the outstanding amount at your earliest convenience.
Please contact us if you have any questions.

Regards,
${comp.signatory_name || 'Authorized Signatory'}
${orgName}
${comp.phone1 || ''} ${comp.email ? '| ' + comp.email : ''}`;
    this.showEmailModal.set(true);
  }

  addEmailTo() {
    const em = this.newEmailToInput.trim().toLowerCase();
    if (!em || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
      this.emailError.set('Please enter a valid email address.');
      return;
    }
    this.emailError.set(null);
    if (!this.emailToList().includes(em)) {
      this.emailToList.update((l) => [...l, em]);
      if (em !== this.invoice()?.customer_email?.toLowerCase()) {
        this.newlyAddedCustomerEmails.update((l) => (l.includes(em) ? l : [...l, em]));
      }
    }
    this.newEmailToInput = '';
  }

  removeEmailTo(em: string) {
    this.emailToList.update((l) => l.filter((x) => x !== em));
  }

  sendInvoiceEmailNow() {
    const inv = this.invoice();
    if (!inv || this.sendingEmail()) return;
    if (this.emailToList().length === 0) {
      this.emailError.set('Please add at least one recipient email.');
      return;
    }
    this.sendingEmail.set(true);
    this.emailError.set(null);
    this.api.sendInvoiceEmail(inv.id, {
      to: this.emailToList(),
      cc: this.emailCcInput,
      bcc: this.emailBccInput,
      subject: this.emailSubject,
      body: this.emailBody,
      saveNewEmailsToCustomer: this.saveNewEmailsToCustomer ? this.newlyAddedCustomerEmails() : [],
      enableReminders: true,
    }).subscribe({
      next: () => {
        this.sendingEmail.set(false);
        this.showEmailModal.set(false);
        this.loadExtras(inv.id);
      },
      error: (err) => {
        this.sendingEmail.set(false);
        this.emailError.set(err?.error?.message || err?.error?.error || 'Failed to send email. Please check SMTP configuration.');
        this.loadExtras(inv.id);
      },
    });
  }

  toggleReminder(enabled: boolean) {
    const inv = this.invoice();
    if (!inv) return;
    this.api.toggleInvoiceReminder(inv.id, enabled).subscribe({
      next: () => this.loadExtras(inv.id),
      error: (err) => alert(err?.error?.message || 'Failed to update reminder setting.'),
    });
  }

  retryEmail(logId: number) {
    const inv = this.invoice();
    if (!inv) return;
    this.api.retryInvoiceEmail(inv.id, logId).subscribe({
      next: () => this.loadExtras(inv.id),
      error: (err) => {
        alert(err?.error?.message || 'Retry failed.');
        this.loadExtras(inv.id);
      },
    });
  }

  openShareModal() {
    this.openDropdown.set(null);
    this.shareError.set(null);
    this.shareStatusMsg.set(null);
    this.generatedShareUrl.set(null);
    this.showShareModal.set(true);
  }

  generateShareLink() {
    const inv = this.invoice();
    if (!inv || this.generatingShare()) return;
    this.generatingShare.set(true);
    this.shareError.set(null);
    this.shareStatusMsg.set(null);
    this.api.generateShareLink(inv.id, {
      visibility: this.shareVisibility,
      expiresAt: this.shareExpiresAt,
      neverExpire: this.shareNeverExpire,
      publicBaseUrl: window.location.origin,
    }).subscribe({
      next: (res) => {
        this.generatingShare.set(false);
        this.generatedShareUrl.set(res.data?.shareUrl || '');
      },
      error: (err) => {
        this.generatingShare.set(false);
        this.shareError.set(err?.error?.message || 'Failed to generate share link.');
      },
    });
  }

  copyShareUrl() {
    const url = this.generatedShareUrl();
    if (!url) return;
    navigator.clipboard?.writeText(url);
    this.shareStatusMsg.set('Link copied to clipboard.');
  }

  disableAllShareLinks() {
    const inv = this.invoice();
    if (!inv) return;
    this.api.disableAllShareLinks(inv.id).subscribe({
      next: (res) => {
        this.generatedShareUrl.set(null);
        this.shareStatusMsg.set(`Disabled ${res.data?.revokedCount || 0} active link(s).`);
      },
      error: (err) => this.shareError.set(err?.error?.message || 'Failed to disable links.'),
    });
  }

  printSpecialDoc(kind: 'delivery-note' | 'packing-slip') {
    this.openDropdown.set(null);
    const inv = this.invoice();
    if (!inv) return;
    this.api.getPreviewHtml(`/invoices/${inv.id}/${kind}/preview-html`).subscribe({
      next: (html) => {
        const w = window.open('', '_blank');
        if (!w) return;
        w.document.open();
        w.document.write(html);
        w.document.close();
        setTimeout(() => w.print(), 300);
      },
      error: () => alert('Failed to prepare document for printing.'),
    });
  }

  openDebitNoteModal() {
    this.openDropdown.set(null);
    this.dnForm = { reason: '', description: '', quantity: 1, unit_price: 0 };
    this.showDebitNoteModal.set(true);
  }

  submitDebitNote() {
    const inv = this.invoice();
    if (!inv) return;
    this.api.createDebitNote(inv.id, {
      reason: this.dnForm.reason,
      items: [{ description: this.dnForm.description, quantity: this.dnForm.quantity, unit_price: this.dnForm.unit_price }],
    }).subscribe({
      next: () => {
        this.showDebitNoteModal.set(false);
        this.loadExtras(inv.id);
      },
      error: (err) => alert(err?.error?.message || 'Failed to create debit note.'),
    });
  }

  printDebitNote(dnId: number) {
    const inv = this.invoice();
    if (!inv) return;
    this.api.getPreviewHtml(`/invoices/${inv.id}/debit-notes/${dnId}/preview-html`).subscribe({
      next: (html) => {
        const w = window.open('', '_blank');
        if (!w) return;
        w.document.open();
        w.document.write(html);
        w.document.close();
        setTimeout(() => w.print(), 300);
      },
    });
  }

  cloneInvoice() {
    this.openDropdown.set(null);
    const inv = this.invoice();
    if (!inv) return;
    this.api.cloneInvoice(inv.id).subscribe({
      next: (res) => {
        if (res.data?.id) {
          this.router.navigate(['/invoices', res.data.id, 'edit']);
        }
      },
      error: (err) => alert(err?.error?.message || 'Failed to clone invoice.'),
    });
  }

  deleteDraftInvoice() {
    this.openDropdown.set(null);
    const inv = this.invoice();
    if (!inv || !confirm(`Delete draft invoice ${inv.invoice_number}?`)) return;
    this.api.deleteDraftInvoice(inv.id).subscribe({
      next: () => this.router.navigate(['/invoices']),
      error: (err) => alert(err?.error?.message || 'Failed to delete draft invoice.'),
    });
  }

  openPreferencesModal() {
    this.openDropdown.set(null);
    const comp = this.company() || {};
    this.prefForm = {
      default_payment_terms: comp.default_payment_terms || '',
      invoice_number_pattern: comp.invoice_number_pattern || '',
      default_note: comp.default_note || '',
    };
    this.showPreferencesModal.set(true);
  }

  savePreferences() {
    this.api.updateCompanyProfile(this.prefForm).subscribe({
      next: (res) => {
        this.company.set(res.data);
        this.showPreferencesModal.set(false);
      },
      error: (err) => alert(err?.error?.message || 'Failed to save preferences.'),
    });
  }

  loadPayments(invoiceId: number) {
    this.api.getInvoicePayments(invoiceId).subscribe({
      next: (res) => this.payments.set(res.data || []),
      error: (err) => console.error('Error loading payments', err)
    });
  }

  isIntraState(): boolean {
    const inv = this.invoice();
    if (!inv) return true;
    return Number(inv.cgst_amount || 0) > 0 || Number(inv.sgst_amount || 0) > 0 || (!inv.igst_amount && (inv.place_of_supply || '').includes('27'));
  }

  getWordsClean(): string {
    const inv = this.invoice();
    if (!inv || !inv.amount_in_words) return '';
    return inv.amount_in_words.replace(/^(Rupees|Indian Rupee)\s*/i, '').replace(/\s*Only$/i, '').trim();
  }

  issueInvoice() {
    const inv = this.invoice();
    if (!inv) return;
    this.api.issueInvoice(inv.id).subscribe({
      next: (res) => {
        this.invoice.set(res.data);
      },
      error: (err) => alert(err.error?.message || 'Error issuing invoice')
    });
  }

  downloadPdf() {
    const inv = this.invoice();
    if (!inv) return;
    this.api.downloadInvoicePdf(inv.id, inv.invoice_number);
  }

  printDocument() {
    const inv = this.invoice();
    if (!inv) return;

    this.printing.set(true);
    this.api.getPreviewHtml(`/invoices/${inv.id}/preview-html`).subscribe({
      next: (html) => {
        this.printing.set(false);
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
        this.printing.set(false);
        alert('Failed to prepare invoice document for printing.');
      },
    });
  }

  openPaymentModal() {
    const inv = this.invoice();
    if (!inv) return;
    this.editingDraftId.set(null);
    this.paymentForm.amount = inv.balance_due;
    this.paymentForm.payment_date = new Date().toISOString().substring(0, 10);
    this.paymentForm.transaction_reference = '';
    this.paymentForm.bank_charges = 0;
    this.paymentForm.tds_deducted = false;
    this.paymentForm.tds_amount = 0;
    this.paymentForm.tds_details = '';
    this.paymentForm.notes = '';
    this.paymentForm.send_thank_you = Boolean(inv.customer_email);
    this.paymentRecipients.set(inv.customer_email ? [inv.customer_email] : []);
    this.paymentSelectedFiles.set([]);
    this.paymentError.set(null);
    this.showPaymentModal.set(true);
  }

  resumeDraft(d: any) {
    const inv = this.invoice();
    if (!inv) return;
    this.editingDraftId.set(d.id);
    this.paymentForm.amount = Number(d.amount || inv.balance_due);
    this.paymentForm.payment_date = String(d.payment_date).substring(0, 10);
    this.paymentForm.payment_method = d.payment_method || 'BANK_TRANSFER';
    this.paymentForm.transaction_reference = d.reference_number || '';
    this.paymentForm.bank_charges = Number(d.bank_charges || 0);
    this.paymentForm.tds_deducted = Boolean(d.tds_deducted);
    this.paymentForm.tds_amount = Number(d.tds_amount || 0);
    this.paymentForm.tds_details = d.tds_details || '';
    this.paymentForm.notes = d.notes || '';
    this.paymentForm.send_thank_you = Boolean(d.send_thank_you);
    try {
      const rec = typeof d.recipient_emails_json === 'string' ? JSON.parse(d.recipient_emails_json) : d.recipient_emails_json;
      this.paymentRecipients.set(Array.isArray(rec) ? rec : []);
    } catch {
      this.paymentRecipients.set(inv.customer_email ? [inv.customer_email] : []);
    }
    this.paymentSelectedFiles.set([]);
    this.paymentError.set(null);
    this.showPaymentModal.set(true);
  }

  onPaymentFilesSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files) return;
    const files = Array.from(input.files);
    if (this.paymentSelectedFiles().length + files.length > 3) {
      this.paymentError.set('Maximum 3 attachments allowed.');
      return;
    }
    for (const f of files) {
      if (f.size > 5 * 1024 * 1024) {
        this.paymentError.set(`File "${f.name}" exceeds the 5 MB limit.`);
        return;
      }
    }
    this.paymentError.set(null);
    this.paymentSelectedFiles.update((cur) => [...cur, ...files]);
  }

  removePaymentFile(index: number) {
    this.paymentSelectedFiles.update((cur) => cur.filter((_, i) => i !== index));
  }

  addPaymentRecipient() {
    const em = this.newPaymentRecipient.trim().toLowerCase();
    if (!em || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return;
    if (!this.paymentRecipients().includes(em)) {
      this.paymentRecipients.update((r) => [...r, em]);
    }
    this.newPaymentRecipient = '';
  }

  removePaymentRecipient(em: string) {
    this.paymentRecipients.update((r) => r.filter((x) => x !== em));
  }

  savePaymentDraft() {
    const inv = this.invoice();
    if (!inv || this.submittingPayment()) return;
    this.submittingPayment.set(true);
    this.paymentError.set(null);
    this.api.savePaymentDraft({
      id: this.editingDraftId() || undefined,
      invoice_id: inv.id,
      amount: Number(this.paymentForm.amount || 0),
      payment_date: this.paymentForm.payment_date,
      payment_method: this.paymentForm.payment_method,
      transaction_reference: this.paymentForm.transaction_reference,
      bank_charges: Number(this.paymentForm.bank_charges || 0),
      tds_deducted: Boolean(this.paymentForm.tds_deducted),
      tds_amount: Number(this.paymentForm.tds_amount || 0),
      tds_details: this.paymentForm.tds_details,
      notes: this.paymentForm.notes,
      send_thank_you: Boolean(this.paymentForm.send_thank_you),
      recipient_emails: this.paymentRecipients(),
    }).subscribe({
      next: (res) => {
        const draftId = res.data?.id;
        const files = this.paymentSelectedFiles();
        if (draftId && files.length > 0) {
          this.api.uploadPaymentAttachments(draftId, files, true).subscribe({
            next: () => {
              this.submittingPayment.set(false);
              this.showPaymentModal.set(false);
              this.loadExtras(inv.id);
            },
            error: () => {
              this.submittingPayment.set(false);
              this.showPaymentModal.set(false);
              this.loadExtras(inv.id);
            },
          });
        } else {
          this.submittingPayment.set(false);
          this.showPaymentModal.set(false);
          this.loadExtras(inv.id);
        }
      },
      error: (err) => {
        this.submittingPayment.set(false);
        this.paymentError.set(err?.error?.message || 'Failed to save payment draft.');
      },
    });
  }

  closePaymentModal() {
    this.showPaymentModal.set(false);
  }

  submitPayment() {
    const inv = this.invoice();
    if (!inv || this.submittingPayment()) return;

    if (!this.paymentForm.amount || this.paymentForm.amount <= 0) {
      this.paymentError.set('Please enter a valid payment amount');
      return;
    }

    if (this.paymentForm.amount > inv.balance_due + 0.001) {
      this.paymentError.set(`Amount cannot exceed outstanding balance of ₹${inv.balance_due}`);
      return;
    }

    this.submittingPayment.set(true);
    this.paymentError.set(null);

    this.api.recordPayment({
      invoice_id: inv.id,
      amount: Number(this.paymentForm.amount),
      payment_date: this.paymentForm.payment_date,
      payment_method: this.paymentForm.payment_method,
      transaction_reference: this.paymentForm.transaction_reference,
      bank_charges: Number(this.paymentForm.bank_charges || 0),
      tds_deducted: Boolean(this.paymentForm.tds_deducted),
      tds_amount: Number(this.paymentForm.tds_amount || 0),
      tds_details: this.paymentForm.tds_details,
      notes: this.paymentForm.notes,
      send_thank_you: Boolean(this.paymentForm.send_thank_you),
      recipient_emails: this.paymentRecipients(),
      draft_id: this.editingDraftId() || undefined,
    }).subscribe({
      next: (res: any) => {
        const created = res.data;
        const paymentId = Number(created.paymentId ?? created.id);
        const files = this.paymentSelectedFiles();
        if (paymentId && files.length > 0) {
          this.api.uploadPaymentAttachments(paymentId, files, false).subscribe({ next: () => {}, error: () => {} });
        }
        if (created?.warning) {
          alert(created.warning);
        }
        this.submittingPayment.set(false);
        this.showPaymentModal.set(false);
        const paymentNumber = String(created.paymentNumber ?? created.payment_number ?? `PAY-${paymentId}`);
        const recordedAmount = Number(created.amount ?? this.paymentForm.amount);
        const paidBefore = Number(created.paid_before_snapshot ?? (inv.paid_amount || 0));
        const balanceAfter = Number(
          created.balance_after_snapshot ?? Math.max(0, Number(inv.balance_due) - recordedAmount)
        );
        const statusLabel =
          balanceAfter <= 0
            ? paidBefore > 0
              ? 'FULL AND FINAL PAYMENT RECEIVED'
              : 'FULL PAYMENT RECEIVED'
            : 'PARTIAL PAYMENT RECEIVED';

        this.receiptPdfError.set(null);
        this.lastRecordedReceipt.set({
          paymentId,
          paymentNumber,
          invoiceNumber: inv.invoice_number,
          amount: recordedAmount,
          balanceAfter,
          statusLabel,
        });

        this.loadInvoice(inv.id);
        this.downloadReceiptById(paymentId, paymentNumber, true);
      },
      error: (err) => {
        this.submittingPayment.set(false);
        this.paymentError.set(err.error?.error || err.error?.message || 'Failed to record payment');
      }
    });
  }

  closeReceiptConfirmation() {
    this.lastRecordedReceipt.set(null);
    this.receiptPdfError.set(null);
  }

  downloadReceipt(p: Payment) {
    if (!p?.id) return;
    this.downloadReceiptById(p.id, p.payment_number, false);
  }

  downloadReceiptById(paymentId: number, paymentNumber: string, fromModal: boolean = false) {
    if (!paymentId || this.downloadingReceiptId() === paymentId) return;
    this.downloadingReceiptId.set(paymentId);
    if (fromModal) {
      this.receiptPdfError.set(null);
    }

    this.api.downloadPaymentReceiptPdf(
      paymentId,
      paymentNumber,
      () => {
        this.downloadingReceiptId.set(null);
      },
      () => {
        this.downloadingReceiptId.set(null);
        if (this.lastRecordedReceipt()?.paymentId === paymentId) {
          this.receiptPdfError.set(
            'Payment recorded successfully, but the receipt could not be generated. Please try downloading the receipt again.'
          );
        } else {
          alert('Failed to download payment receipt. Please try again.');
        }
      }
    );
  }

  private isPackageItem(item: any): boolean {
    const code = String(item?.item_code || '').trim().toUpperCase();
    const unit = String(item?.unit || '').trim().toLowerCase();
    const desc = String(item?.description || '');
    return code.startsWith('PKG') || unit === 'package' || /services included\s*:/i.test(desc);
  }

  getItemTitle(item: any): string {
    const rawName = String(item?.item_name || '').trim();
    const stripSeq = (val: string) => val.replace(/^\s*(?:\d+[.)]\s*)+/, '').trim();
    if (rawName) {
      return this.isPackageItem(item) ? stripSeq(rawName) || rawName : rawName;
    }
    const desc = String(item?.description || '').trim();
    if (/services included\s*:/i.test(desc)) {
      const firstLine = desc.split(/\r?\n/)[0]?.trim();
      if (firstLine && !/^services included\s*:/i.test(firstLine)) {
        return stripSeq(firstLine) || firstLine;
      }
    }
    return this.isPackageItem(item) ? stripSeq(desc) || desc : desc;
  }

  shouldShowItemDescription(item: any): boolean {
    const desc = String(item?.description || '').trim();
    if (!desc) return false;
    if (this.isPackageItem(item)) return false;
    return desc !== String(item?.item_name || '').trim();
  }

  printReceipt(p: Payment) {
    if (!p?.id) return;
    this.printReceiptById(p.id);
  }

  printReceiptById(paymentId: number) {
    if (!paymentId || this.printingReceiptId() === paymentId) return;
    this.printingReceiptId.set(paymentId);
    this.api.getPaymentReceiptPreviewHtml(paymentId).subscribe({
      next: (html) => {
        this.printingReceiptId.set(null);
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
        this.printingReceiptId.set(null);
        alert('Failed to prepare payment receipt for printing.');
      },
    });
  }
}
