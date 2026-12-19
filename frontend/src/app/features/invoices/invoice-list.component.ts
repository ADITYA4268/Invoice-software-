import { Component, OnInit, OnDestroy, ViewChild, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { Customer, Invoice } from '../../core/models';
import { DateFilterBarComponent, DateFilterPayload } from '../../shared/components/date-filter-bar.component';
import { CountUpDirective } from '../../shared/directives/count-up.directive';

@Component({
  selector: 'app-invoice-list',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, DateFilterBarComponent, CountUpDirective],
  host: { '(document:click)': 'openDropdown.set(null); statusDropdownOpen.set(false)' },
  template: `
    @if (!selectedInvoiceId()) {
      <!-- ==================== FULL LIST VIEW (Zoho-style) ==================== -->
      <div class="zoho-list-page">
        <!-- Top Header Bar -->
        <div class="zoho-topbar">
          <div class="topbar-left">
            <div class="status-dropdown-wrap">
              <button
                type="button"
                class="status-trigger-btn"
                [class.open]="statusDropdownOpen()"
                (click)="toggleStatusDropdown($event)"
                aria-label="Filter invoices by status"
              >
                <span>{{ selectedStatusLabel() }}</span>
                <i class="fa fa-chevron-down status-caret"></i>
              </button>

              <div
                class="status-dropdown-menu"
                [class.open]="statusDropdownOpen()"
                (click)="$event.stopPropagation()"
              >
                @for (tab of statusTabs; track tab.value) {
                  <button
                    type="button"
                    class="status-option-item"
                    [class.active]="tab.value === selectedStatus()"
                    [style.--idx]="$index"
                    (click)="selectStatusOption(tab.value)"
                  >
                    <span class="status-opt-dot" [attr.data-status]="tab.value || 'ALL'"></span>
                    <span class="status-opt-label">{{ tab.dropdownLabel }}</span>
                    @if (tab.value === selectedStatus()) {
                      <i class="fa fa-check status-opt-check"></i>
                    }
                  </button>
                }
              </div>
            </div>

            <div class="topbar-search">
              <i class="fa fa-search search-icon"></i>
              <input
                type="text"
                [(ngModel)]="searchQuery"
                (ngModelChange)="onSearchChange()"
                placeholder="Search in Invoices ( / )"
                class="search-input"
              />
            </div>
          </div>

          <div class="topbar-right">
            <button
              type="button"
              class="btn-filter-toggle"
              [class.active]="showAdvancedFilters()"
              (click)="showAdvancedFilters.set(!showAdvancedFilters())"
              title="Toggle customer & date filters"
            >
              <i class="fa fa-sliders"></i> Filters
            </button>
            <a routerLink="/invoices/new" class="btn-zoho-new">
              <i class="fa fa-plus"></i> New
            </a>
          </div>
        </div>

        <!-- Optional Collapsible Filters (Customer & Date) -->
        @if (showAdvancedFilters()) {
          <div class="advanced-filters-bar">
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
            <app-date-filter-bar
              [autoApply]="true"
              (applied)="onDateApplied($event)"
              (reset)="onDateReset()"
            />
          </div>
        }

        <!-- PAYMENT SUMMARY Card -->
        <div class="payment-summary-card">
          <div class="summary-header-row">
            <span class="summary-title">PAYMENT SUMMARY</span>
          </div>
          <div class="summary-metrics-row">
            <div class="summary-metric primary-metric">
              <div class="metric-icon-circle">
                <i class="fa fa-arrow-down-left"></i>
              </div>
              <div class="metric-body">
                <div class="metric-label">Total Outstanding Receivables</div>
                <div class="metric-value-row">
                  <span class="metric-value" [appCountUp]="totalOutstanding()" countPrefix="₹" [countDecimals]="2">₹{{ totalOutstanding() | number:'1.2-2' }}</span>
                  <button type="button" class="refresh-link" (click)="loadInvoices()" title="Refresh">
                    <i class="fa fa-rotate-right" [class.fa-spin]="loading()"></i> Refresh
                  </button>
                </div>
              </div>
            </div>

            <div class="metric-dot">•</div>

            <div class="summary-metric">
              <div class="metric-label">Due Today</div>
              <div class="metric-value amber" [appCountUp]="dueToday()" countPrefix="₹" [countDecimals]="2">₹{{ dueToday() | number:'1.2-2' }}</div>
            </div>

            <div class="metric-dot">•</div>

            <div class="summary-metric">
              <div class="metric-label">Due Within 30 Days</div>
              <div class="metric-value" [appCountUp]="dueWithin30Days()" countPrefix="₹" [countDecimals]="2">₹{{ dueWithin30Days() | number:'1.2-2' }}</div>
            </div>

            <div class="metric-dot">•</div>

            <div class="summary-metric">
              <div class="metric-label">Overdue Invoice</div>
              <div class="metric-value" [class.danger]="overdueAmount() > 0" [appCountUp]="overdueAmount()" countPrefix="₹" [countDecimals]="2">
                ₹{{ overdueAmount() | number:'1.2-2' }}
              </div>
            </div>

            <div class="metric-dot">•</div>

            <div class="summary-metric">
              <div class="metric-label">Total Collected</div>
              <div class="metric-value success" [appCountUp]="totalCollected()" countPrefix="₹" [countDecimals]="2">₹{{ totalCollected() | number:'1.2-2' }}</div>
            </div>
          </div>
        </div>

        <!-- Clean Quotation-style Invoices Table -->
        <div class="card inv-table-card">
          @if (loading()) {
            <div class="loading-state">
              <i class="fa fa-spinner fa-spin fa-2x"></i>
              <p>Loading invoices...</p>
            </div>
          } @else {
            <div class="table-responsive">
              <table class="data-table">
                <thead>
                  <tr>
                    <th class="col-docno">Doc. No</th>
                    <th class="col-date">Date</th>
                    <th class="col-customer">Customer</th>
                    <th class="col-subject">Invoice Details / Due</th>
                    <th class="col-mode">Balance</th>
                    <th class="col-amount">Grand Total</th>
                    <th class="col-status">Status</th>
                    <th class="text-right col-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  @for (inv of invoices(); track inv.id) {
                    <tr (click)="selectInvoice(inv.id)" class="clickable-row">
                      <td class="col-docno">
                        <a
                          href="javascript:void(0)"
                          (click)="selectInvoice(inv.id); $event.preventDefault(); $event.stopPropagation()"
                          class="doc-link"
                        >
                          {{ inv.invoice_number }}
                        </a>
                      </td>
                      <td class="col-date">{{ inv.issue_date | date:'dd MMM yyyy' }}</td>
                      <td class="col-customer">
                        <strong>{{ inv.customer_name }}</strong>
                        <div class="sub-text">{{ inv.customer_phone || inv.customer_email || '—' }}</div>
                      </td>
                      <td class="col-subject">
                        <div class="quote-subject">{{ inv.po_number || inv.source_quotation_number || inv.invoice_type || 'Tax Invoice' }}</div>
                        <div class="sub-text">Due: {{ inv.due_date ? (inv.due_date | date:'dd MMM yyyy') : 'On Receipt' }}</div>
                      </td>
                      <td class="col-mode">
                        <span class="mode-badge" [class.mode-pkg]="inv.balance_due > 0" [class.mode-cleared]="inv.balance_due <= 0">
                          {{ inv.balance_due > 0 ? ('₹' + (inv.balance_due | number:'1.0-0')) : 'PAID' }}
                        </span>
                      </td>
                      <td class="col-amount">
                        <strong class="price-val">₹{{ inv.grand_total | number:'1.0-0' }}</strong>
                      </td>
                      <td class="col-status">
                        <span class="inv-pill-badge" [ngClass]="getStatusClass(inv)">
                          <span class="pill-dot"></span>
                          {{ getDisplayStatus(inv) }}
                        </span>
                      </td>
                      <td class="text-right actions-cell col-actions" (click)="$event.stopPropagation()">
                        <button
                          type="button"
                          class="action-icon-btn"
                          (click)="selectInvoice(inv.id)"
                          title="View Details"
                        >
                          <i class="fa fa-eye"></i>
                        </button>
                        <button
                          type="button"
                          class="action-icon-btn"
                          (click)="downloadPdf(inv.id, inv.invoice_number)"
                          title="Open / Download PDF"
                        >
                          <i class="fa fa-file-pdf"></i>
                        </button>
                        <button
                          type="button"
                          class="action-icon-btn"
                          (click)="downloadPdf(inv.id, inv.invoice_number)"
                          title="Download PDF"
                        >
                          <i class="fa fa-download"></i>
                        </button>
                        <button
                          type="button"
                          class="action-icon-btn"
                          style="color: #dc2626;"
                          (click)="deleteInvoice(inv)"
                          title="Delete Invoice"
                        >
                          <i class="fa fa-trash"></i>
                        </button>
                      </td>
                    </tr>
                  } @empty {
                    <tr>
                      <td colspan="8">
                        <div class="empty-state">
                          <i class="fa fa-file-invoice empty-icon"></i>
                          <p>No invoices found matching criteria.</p>
                          <a routerLink="/invoices/new" class="btn-zoho-new btn-sm mt-2">
                            <i class="fa fa-plus"></i> Create New Invoice
                          </a>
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
    } @else {
      <!-- ==================== SPLIT MASTER-DETAIL SIDE VIEW ==================== -->
      <div class="split-workspace">
        <!-- Left Master List Pane -->
        <aside class="split-left-pane">
          <div class="split-left-header">
            <div class="status-dropdown-wrap compact">
              <button
                type="button"
                class="status-trigger-btn compact"
                [class.open]="statusDropdownOpen()"
                (click)="toggleStatusDropdown($event)"
                aria-label="Filter invoices"
              >
                <span>{{ selectedStatusLabel() }}</span>
                <i class="fa fa-chevron-down status-caret"></i>
              </button>

              <div
                class="status-dropdown-menu"
                [class.open]="statusDropdownOpen()"
                (click)="$event.stopPropagation()"
              >
                @for (tab of statusTabs; track tab.value) {
                  <button
                    type="button"
                    class="status-option-item"
                    [class.active]="tab.value === selectedStatus()"
                    [style.--idx]="$index"
                    (click)="selectStatusOption(tab.value)"
                  >
                    <span class="status-opt-dot" [attr.data-status]="tab.value || 'ALL'"></span>
                    <span class="status-opt-label">{{ tab.dropdownLabel }}</span>
                    @if (tab.value === selectedStatus()) {
                      <i class="fa fa-check status-opt-check"></i>
                    }
                  </button>
                }
              </div>
            </div>

            <a routerLink="/invoices/new" class="btn-zoho-plus" title="New Invoice">
              <i class="fa fa-plus"></i>
            </a>
          </div>

          <div class="split-left-search">
            <i class="fa fa-search"></i>
            <input
              type="text"
              [(ngModel)]="searchQuery"
              (ngModelChange)="onSearchChange()"
              placeholder="Search invoices..."
            />
          </div>

          <div class="split-list-scroll">
            @for (inv of invoices(); track inv.id) {
              <div
                class="split-list-item"
                [class.active]="inv.id === selectedInvoiceId()"
                (click)="selectInvoice(inv.id)"
              >
                <div class="item-top-row">
                  <div class="item-check-name">
                    <input
                      type="checkbox"
                      (click)="$event.stopPropagation()"
                      [attr.aria-label]="'Select ' + inv.invoice_number"
                    />
                    <span class="item-customer">{{ inv.customer_name }}</span>
                  </div>
                  <span class="item-amount">₹{{ inv.grand_total | number:'1.2-2' }}</span>
                </div>
                <div class="item-mid-row">
                  <span>{{ inv.invoice_number }}</span>
                  <span class="dot-sep">•</span>
                  <span>{{ inv.issue_date | date:'dd/MM/yyyy' }}</span>
                </div>
                <div class="item-bottom-row">
                  <span class="zoho-status-text sm" [ngClass]="getStatusClass(inv)">
                    {{ getDisplayStatus(inv) }}
                  </span>
                  @if (inv.status === 'ISSUED') {
                    <i class="fa fa-envelope-open-text sent-icon"></i>
                  }
                </div>
              </div>
            }
          </div>
        </aside>

        <!-- Right Detail & Preview Pane -->
        <section class="split-right-pane">
          @if (detailLoading() && !selectedInvoice()) {
            <div class="detail-loading">
              <i class="fa fa-spinner fa-spin fa-2x"></i>
              <p>Loading invoice details...</p>
            </div>
          } @else if (selectedInvoice()) {
            <!-- Top Title & Close Bar -->
            <div class="detail-header-bar">
              <div class="detail-title-group">
                <h2 class="detail-inv-title">{{ selectedInvoice()!.invoice_number }}</h2>
                @if (selectedInvoice()!.source_quotation_number || selectedInvoice()!.quotation_id) {
                  <a
                    [routerLink]="['/quotations', selectedInvoice()!.source_quotation_id || selectedInvoice()!.quotation_id]"
                    class="quote-ref-chip"
                  >
                    <i class="fa fa-file-contract"></i>
                    {{ selectedInvoice()!.source_quotation_number || ('Quote #' + selectedInvoice()!.quotation_id) }}
                  </a>
                }
              </div>

              <div class="detail-header-right">
                <a [routerLink]="['/invoices', selectedInvoice()!.id]" class="header-icon-btn" title="Open Full Page">
                  <i class="fa fa-up-right-from-square"></i>
                </a>
                <button type="button" class="header-close-btn" (click)="closeSplitView()" title="Close side view">
                  <i class="fa fa-xmark"></i>
                </button>
              </div>
            </div>

            <!-- Action Toolbar -->
            <div class="detail-action-toolbar">
              <a [routerLink]="['/invoices', selectedInvoice()!.id, 'edit']" class="toolbar-btn">
                <i class="fa fa-pen"></i> Edit
              </a>
              @if (selectedInvoice()!.status === 'DRAFT') {
                <button type="button" class="toolbar-btn primary" (click)="issueSelectedInvoice()">
                  <i class="fa fa-check-circle"></i> Issue
                </button>
              }

              <!-- Send Dropdown -->
              <div class="action-dropdown-wrap">
                <button type="button" class="toolbar-btn" (click)="toggleDropdown('send', $event)">
                  <i class="fa fa-envelope"></i> Send <i class="fa fa-chevron-down caret-sm"></i>
                </button>
                @if (openDropdown() === 'send') {
                  <div class="action-dropdown-menu" (click)="$event.stopPropagation()">
                    <button type="button" class="dd-item" (click)="openEmailComposer()">
                      <i class="fa fa-envelope"></i> Send Email
                    </button>
                    <button type="button" class="dd-item disabled" disabled title="SMS gateway is not configured">
                      <i class="fa fa-comment-sms"></i> Send SMS <span class="dd-tag">Not Configured</span>
                    </button>
                  </div>
                }
              </div>

              <!-- Share Button -->
              <button type="button" class="toolbar-btn" (click)="openShareModal()">
                <i class="fa fa-share-from-square"></i> Share
              </button>

              <!-- PDF/Print Dropdown -->
              <div class="action-dropdown-wrap">
                <button type="button" class="toolbar-btn" (click)="toggleDropdown('pdf', $event)">
                  <i class="fa fa-file-pdf"></i> PDF/Print <i class="fa fa-chevron-down caret-sm"></i>
                </button>
                @if (openDropdown() === 'pdf') {
                  <div class="action-dropdown-menu" (click)="$event.stopPropagation()">
                    <button type="button" class="dd-item" (click)="downloadPdf(selectedInvoice()!.id, selectedInvoice()!.invoice_number); openDropdown.set(null)">
                      <i class="fa fa-file-pdf"></i> PDF
                    </button>
                    <button type="button" class="dd-item" (click)="printSelectedInvoice(); openDropdown.set(null)" [disabled]="printing()">
                      <i class="fa fa-print"></i> {{ printing() ? 'Preparing...' : 'Print' }}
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
                <button type="button" class="toolbar-btn" (click)="toggleDropdown('more', $event)" title="More Actions">
                  <i class="fa fa-ellipsis"></i>
                </button>
                @if (openDropdown() === 'more') {
                  <div class="action-dropdown-menu right" (click)="$event.stopPropagation()">
                    <button type="button" class="dd-item" (click)="openDebitNoteModal()">
                      <i class="fa fa-file-circle-plus"></i> Create Debit Note
                    </button>
                    <button type="button" class="dd-item" (click)="cloneSelectedInvoice()">
                      <i class="fa fa-copy"></i> Clone
                    </button>
                    @if (selectedInvoice()!.status === 'DRAFT') {
                      <button type="button" class="dd-item danger" (click)="deleteSelectedDraftInvoice()">
                        <i class="fa fa-trash"></i> Delete
                      </button>
                    }
                    <button type="button" class="dd-item" (click)="openPreferencesModal()">
                      <i class="fa fa-sliders"></i> Invoice Preferences
                    </button>
                  </div>
                }
              </div>

              @if (selectedInvoice()!.balance_due > 0 && selectedInvoice()!.status !== 'CANCELLED') {
                <button type="button" class="toolbar-btn success" (click)="openPaymentModal()">
                  <i class="fa fa-money-bill-wave"></i> Record Payment
                </button>
              }
            </div>

            <!-- Scrollable Content Area -->
            <div class="detail-scroll-body">
              <!-- Payments Received Collapsible Accordion -->
              <div class="payments-accordion">
                <button
                  type="button"
                  class="accordion-trigger"
                  (click)="paymentsExpanded.set(!paymentsExpanded())"
                >
                  <div class="accordion-left">
                    <span>Payments Received</span>
                    <span class="count-pill">{{ selectedInvoice()!.payments?.length || 0 }}</span>
                  </div>
                  <i class="fa" [ngClass]="paymentsExpanded() ? 'fa-caret-down' : 'fa-caret-right'"></i>
                </button>

                @if (paymentsExpanded()) {
                  <div class="accordion-content">
                    @if (selectedInvoice()!.payments && selectedInvoice()!.payments!.length > 0) {
                      <table class="mini-pay-table">
                        <thead>
                          <tr>
                            <th>Date</th>
                            <th>Payment #</th>
                            <th>Mode</th>
                            <th class="text-right">Amount</th>
                            <th class="text-right">Receipt</th>
                          </tr>
                        </thead>
                        <tbody>
                          @for (p of selectedInvoice()!.payments; track p.id) {
                            <tr>
                              <td>{{ p.payment_date | date:'dd/MM/yyyy' }}</td>
                              <td class="font-mono">{{ p.payment_number }}</td>
                              <td>{{ p.payment_method }}</td>
                              <td class="text-right font-bold">₹{{ p.amount | number:'1.2-2' }}</td>
                              <td class="text-right">
                                <button
                                  type="button"
                                  class="mini-receipt-btn"
                                  (click)="downloadPaymentReceipt(p.id, p.payment_number)"
                                  title="Download Receipt PDF"
                                >
                                  <i class="fa fa-download"></i>
                                </button>
                              </td>
                            </tr>
                          }
                        </tbody>
                      </table>
                    } @else {
                      <div class="no-payments-msg">
                        No payments recorded yet.
                        @if (selectedInvoice()!.balance_due > 0 && selectedInvoice()!.status !== 'CANCELLED') {
                          <button type="button" class="inline-pay-link" (click)="openPaymentModal()">
                            Record Payment
                          </button>
                        }
                      </div>
                    }
                  </div>
                }
              </div>

              <!-- Saved Payment Drafts -->
              @if (paymentDrafts().length > 0) {
                <div class="payments-accordion" style="margin-bottom: 12px;">
                  <div class="accordion-trigger" style="cursor:default;">
                    <div class="accordion-left">
                      <span>Saved Payment Drafts</span>
                      <span class="count-pill">{{ paymentDrafts().length }}</span>
                    </div>
                  </div>
                  <div class="drafts-strip">
                    @for (d of paymentDrafts(); track d.id) {
                      <div class="draft-chip">
                        <span><strong>₹{{ d.amount | number:'1.2-2' }}</strong> ({{ d.payment_method }}) • {{ d.payment_date | date:'dd/MM/yyyy' }}</span>
                        <button type="button" class="mini-receipt-btn" (click)="resumeDraft(d)">Resume / Pay</button>
                      </div>
                    }
                  </div>
                </div>
              }

              <!-- Email Activity & Payment Reminders Accordion -->
              <div class="payments-accordion" style="margin-bottom: 12px;">
                <button
                  type="button"
                  class="accordion-trigger"
                  (click)="emailsExpanded.set(!emailsExpanded())"
                >
                  <div class="accordion-left">
                    <span>Email Activity &amp; Reminders</span>
                    <span class="count-pill">{{ (emailSummary()?.history || []).length }}</span>
                  </div>
                  <i class="fa" [ngClass]="emailsExpanded() ? 'fa-caret-down' : 'fa-caret-right'"></i>
                </button>

                @if (emailsExpanded()) {
                  <div class="accordion-content">
                    <div class="email-toolbar-row">
                      <div class="email-meta-line">
                        <span><strong>Last Sent:</strong> {{ emailSummary()?.lastEmailSent ? (emailSummary().lastEmailSent | date:'dd MMM, hh:mm a':'Asia/Kolkata') : 'Never' }}</span>
                        @if (emailSummary()?.reminderSchedule?.next_reminder_at && emailSummary()?.reminderSchedule?.is_enabled) {
                          <span>• <strong>Next Reminder:</strong> {{ emailSummary().reminderSchedule.next_reminder_at | date:'dd MMM, hh:mm a':'Asia/Kolkata' }}</span>
                        }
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
                      <div class="no-payments-msg">No emails sent for this invoice yet.</div>
                    } @else {
                      <table class="mini-pay-table">
                        <thead>
                          <tr>
                            <th>Date (IST)</th>
                            <th>Type</th>
                            <th>Recipient</th>
                            <th>Status</th>
                            <th>Attachment</th>
                            <th class="text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          @for (em of emailSummary().history; track em.id) {
                            <tr>
                              <td>{{ (em.sent_at || em.last_attempted_at || em.created_at) | date:'dd/MM/yyyy hh:mm a':'Asia/Kolkata' }}</td>
                              <td>{{ em.email_type }}</td>
                              <td>{{ em.recipient_email }}</td>
                              <td>
                                <span [style.color]="em.status === 'FAILED' ? '#dc2626' : '#16a34a'" style="font-weight:700;">{{ em.status }}</span>
                                @if (em.status === 'FAILED' && em.error_message) {
                                  <div style="font-size:10.5px; color:#dc2626;">{{ em.error_message }}</div>
                                }
                              </td>
                              <td>{{ formatAttachments(em.attachments_json) }}</td>
                              <td class="text-right">
                                <button type="button" class="mini-receipt-btn" (click)="selectedEmailDetail.set(em)">View</button>
                                @if (em.status === 'FAILED') {
                                  <button type="button" class="mini-receipt-btn" style="margin-left:4px; color:#dc2626;" (click)="retryEmail(em.id)">Retry</button>
                                }
                              </td>
                            </tr>
                          }
                        </tbody>
                      </table>
                    }
                  </div>
                }
              </div>

              <!-- Linked Debit Notes Accordion -->
              @if (debitNotes().length > 0) {
                <div class="payments-accordion" style="margin-bottom: 12px;">
                  <button
                    type="button"
                    class="accordion-trigger"
                    (click)="debitNotesExpanded.set(!debitNotesExpanded())"
                  >
                    <div class="accordion-left">
                      <span>Linked Debit Notes</span>
                      <span class="count-pill">{{ debitNotes().length }}</span>
                    </div>
                    <i class="fa" [ngClass]="debitNotesExpanded() ? 'fa-caret-down' : 'fa-caret-right'"></i>
                  </button>
                  @if (debitNotesExpanded()) {
                    <div class="accordion-content">
                      <table class="mini-pay-table">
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
                              <td class="font-mono">{{ dn.debit_note_number }}</td>
                              <td>{{ dn.issue_date | date:'dd/MM/yyyy' }}</td>
                              <td>{{ dn.reason }}</td>
                              <td class="text-right font-bold">₹{{ dn.grand_total | number:'1.2-2' }}</td>
                              <td class="text-right">
                                <button type="button" class="mini-receipt-btn" (click)="printDebitNote(dn.id)">Print / View</button>
                              </td>
                            </tr>
                          }
                        </tbody>
                      </table>
                    </div>
                  }
                </div>
              }

              <!-- Embedded Invoice Paper Preview with Diagonal Ribbon -->
              <div class="paper-preview-shell">
                <div class="corner-ribbon" [ngClass]="getRibbonClass(selectedInvoice()!)">
                  <span>{{ getRibbonLabel(selectedInvoice()!) }}</span>
                </div>

                @if (previewLoading()) {
                  <div class="preview-loading-box">
                    <i class="fa fa-spinner fa-spin fa-2x"></i>
                    <p>Rendering invoice preview...</p>
                  </div>
                } @else if (previewSafeUrl()) {
                  <iframe
                    [src]="previewSafeUrl()"
                    class="split-preview-iframe"
                    [style.height.px]="previewIframeHeight()"
                    (load)="onPreviewIframeLoad($event)"
                    title="Invoice Preview"
                  ></iframe>
                }
              </div>
            </div>
          }
        </section>
      </div>
    }

    <!-- Record Payment Modal (Enhanced) -->
    @if (showPaymentModal() && selectedInvoice()) {
      <div class="modal-overlay" (click)="closePaymentModal()">
        <div class="modal-dialog modal-lg" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>Payment for {{ selectedInvoice()!.invoice_number }}</h3>
            <button type="button" class="close-btn" (click)="closePaymentModal()">&times;</button>
          </div>
          <div class="modal-body">
            <div class="payment-info-box">
              <div>Customer: <strong>{{ selectedInvoice()!.customer_name }}</strong> @if (selectedInvoice()!.customer_pan) { <span class="pan-chip">PAN: {{ selectedInvoice()!.customer_pan }}</span> }</div>
              <div>Balance Due: <strong class="text-warning">₹{{ selectedInvoice()!.balance_due | number:'1.2-2' }}</strong></div>
            </div>
            @if (paymentError()) {
              <div class="error-banner">{{ paymentError() }}</div>
            }
            <div class="form-grid">
              <div class="form-group">
                <label>Customer Name *</label>
                <input type="text" [value]="selectedInvoice()!.customer_name" class="form-control" readonly />
              </div>
              <div class="form-group">
                <label>Payment # *</label>
                <input type="text" [value]="editingDraftId() ? 'Draft #' + editingDraftId() : 'Auto-generated on Save'" class="form-control" readonly />
              </div>
              <div class="form-group">
                <label>Amount Received (INR) *</label>
                <input type="number" [(ngModel)]="paymentForm.amount" class="form-control" [max]="selectedInvoice()!.balance_due" min="0.01" step="0.01" />
                <small class="hint">Max: ₹{{ selectedInvoice()!.balance_due }}</small>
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
                  <label style="font-weight:500;"><input type="radio" name="splitTdsOpt" [value]="false" [(ngModel)]="paymentForm.tds_deducted" /> No</label>
                  <label style="font-weight:500;"><input type="radio" name="splitTdsOpt" [value]="true" [(ngModel)]="paymentForm.tds_deducted" /> Yes, Income TDS</label>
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
                      <span class="recip-chip">{{ em }} <button type="button" (click)="removePaymentRecipient(em)">&times;</button></span>
                    }
                    <div class="add-recip-inline">
                      <input type="email" [(ngModel)]="newPaymentRecipient" placeholder="Add recipient email..." class="form-control" />
                      <button type="button" class="btn btn-secondary btn-sm" (click)="addPaymentRecipient()">Add</button>
                    </div>
                  </div>
                }
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" (click)="savePaymentDraft()" class="btn btn-secondary btn-sm" [disabled]="submittingPayment()">Save as Draft</button>
            <button type="button" (click)="submitPayment()" class="btn btn-success btn-sm" [disabled]="submittingPayment()">
              {{ submittingPayment() ? 'Saving...' : 'Save as Paid' }}
            </button>
            <button type="button" (click)="closePaymentModal()" class="btn btn-secondary btn-sm">Cancel</button>
          </div>
        </div>
      </div>
    }

    <!-- Send Email Composer Modal -->
    @if (showEmailModal() && selectedInvoice()) {
      <div class="modal-overlay" (click)="showEmailModal.set(false)">
        <div class="modal-dialog modal-lg" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>Email To {{ selectedInvoice()!.customer_name }}</h3>
            <button type="button" class="close-btn" (click)="showEmailModal.set(false)">&times;</button>
          </div>
          <div class="modal-body">
            @if (emailError()) {
              <div class="error-banner" style="margin-bottom:10px;">{{ emailError() }}</div>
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
                      <span>Save newly added email(s) to {{ selectedInvoice()!.customer_name }}'s contact records</span>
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
                <div class="ec-val"><span class="att-chip"><i class="fa fa-file-pdf" style="color:#dc2626;"></i> {{ selectedInvoice()!.invoice_number }}.pdf</span></div>
              </div>
              <div class="ec-row">
                <label>Body</label>
                <textarea [(ngModel)]="emailBody" rows="9" class="form-control"></textarea>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-success btn-sm" (click)="sendInvoiceEmailNow()" [disabled]="sendingEmail()">
              <i class="fa fa-paper-plane"></i> {{ sendingEmail() ? 'Sending...' : 'Send' }}
            </button>
            <button type="button" class="btn btn-secondary btn-sm" (click)="showEmailModal.set(false)">Cancel</button>
          </div>
        </div>
      </div>
    }

    <!-- Email Detail Modal -->
    @if (selectedEmailDetail()) {
      <div class="modal-overlay" (click)="selectedEmailDetail.set(null)">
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
              <div class="error-banner" style="margin-top:8px;">{{ selectedEmailDetail()!.error_message }}</div>
            }
            <div style="margin-top:10px; border:1px solid #e2e8f0; border-radius:6px; padding:10px; max-height:260px; overflow:auto;" [innerHTML]="selectedEmailDetail()!.body_html"></div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary btn-sm" (click)="selectedEmailDetail.set(null)">Close</button>
          </div>
        </div>
      </div>
    }

    <!-- Share Invoice Link Modal -->
    @if (showShareModal() && selectedInvoice()) {
      <div class="modal-overlay" (click)="showShareModal.set(false)">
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
              <div class="error-banner" style="margin-bottom:10px;">{{ shareError() }}</div>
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
            <button type="button" class="btn btn-success btn-sm" (click)="generateShareLink()" [disabled]="generatingShare()">
              {{ generatingShare() ? 'Generating...' : 'Generate Link' }}
            </button>
            <button type="button" class="btn btn-secondary btn-sm" (click)="disableAllShareLinks()">
              Disable All Active Links
            </button>
          </div>
        </div>
      </div>
    }

    <!-- Create Debit Note Modal -->
    @if (showDebitNoteModal() && selectedInvoice()) {
      <div class="modal-overlay" (click)="showDebitNoteModal.set(false)">
        <div class="modal-dialog" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>Create Debit Note for {{ selectedInvoice()!.invoice_number }}</h3>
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
            <button type="button" class="btn btn-secondary btn-sm" (click)="showDebitNoteModal.set(false)">Cancel</button>
            <button type="button" class="btn btn-primary btn-sm" (click)="submitDebitNote()">Create Debit Note</button>
          </div>
        </div>
      </div>
    }

    <!-- Invoice Preferences Modal -->
    @if (showPreferencesModal()) {
      <div class="modal-overlay" (click)="showPreferencesModal.set(false)">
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
            <button type="button" class="btn btn-secondary btn-sm" (click)="showPreferencesModal.set(false)">Cancel</button>
            <button type="button" class="btn btn-primary btn-sm" (click)="savePreferences()">Save Preferences</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    :host {
      display: block;
    }

    /* ==================== FULL LIST VIEW ==================== */
    .zoho-list-page {
      max-width: 1440px;
      margin: 0 auto;
    }
    .zoho-topbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 14px;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }
    .topbar-left {
      display: flex;
      align-items: center;
      gap: 14px;
      flex-wrap: wrap;
      flex: 1;
      min-width: 0;
    }
    .view-select-wrap {
      position: relative;
      display: inline-flex;
      align-items: center;
    }
    .view-select {
      appearance: none;
      background: transparent;
      border: none;
      font-size: 20px;
      font-weight: 700;
      color: #0f172a;
      padding: 4px 26px 4px 2px;
      cursor: pointer;
      outline: none;
    }
    .view-select.compact {
      font-size: 16px;
    }
    .view-select-caret {
      position: absolute;
      right: 4px;
      font-size: 12px;
      color: #2563eb;
      pointer-events: none;
    }
    .topbar-search {
      position: relative;
      flex: 1 1 240px;
      max-width: 340px;
    }
    .topbar-search .search-icon {
      position: absolute;
      left: 11px;
      top: 50%;
      transform: translateY(-50%);
      color: #94a3b8;
      font-size: 13px;
    }
    .topbar-search .search-input {
      width: 100%;
      padding: 7px 12px 7px 32px;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      background: #f8fafc;
      font-size: 13px;
      color: #0f172a;
      outline: none;
      transition: border-color 0.15s, background 0.15s;
    }
    .topbar-search .search-input:focus {
      border-color: #3b82f6;
      background: #ffffff;
    }
    .topbar-right {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .btn-filter-toggle {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 7px 12px;
      border: 1px solid #cbd5e1;
      border-radius: 7px;
      background: #ffffff;
      color: #334155;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-filter-toggle.active {
      border-color: #2563eb;
      color: #2563eb;
      background: #eff6ff;
    }
    .btn-zoho-new {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 7px 15px;
      background: #22c55e;
      color: #ffffff;
      border: none;
      border-radius: 7px;
      font-size: 13px;
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
      transition: background 0.15s;
    }
    .btn-zoho-new:hover {
      background: #16a34a;
    }
    .advanced-filters-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      padding: 12px 16px;
      margin-bottom: 14px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
    }
    .customer-filter-box {
      min-width: 240px;
      max-width: 320px;
      flex: 1;
    }

    /* Payment Summary Card */
    .payment-summary-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 16px 22px 18px;
      margin-bottom: 16px;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
    }
    .summary-header-row {
      margin-bottom: 12px;
    }
    .summary-title {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.06em;
      color: #64748b;
    }
    .summary-metrics-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 14px 18px;
    }
    .summary-metric {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .summary-metric.primary-metric {
      flex-direction: row;
      align-items: center;
      gap: 14px;
    }
    .metric-icon-circle {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: #fef3c7;
      color: #d97706;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 15px;
      flex-shrink: 0;
    }
    .metric-label {
      font-size: 12px;
      color: #64748b;
      font-weight: 500;
    }
    .metric-value-row {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .metric-value {
      font-size: 16px;
      font-weight: 700;
      color: #0f172a;
    }
    .metric-value.amber {
      color: #d97706;
    }
    .metric-value.danger {
      color: #dc2626;
    }
    .metric-value.success {
      color: #16a34a;
    }
    .refresh-link {
      background: transparent;
      border: none;
      color: #2563eb;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 0;
    }
    .metric-dot {
      color: #cbd5e1;
      font-size: 14px;
      user-select: none;
    }
    @media (max-width: 900px) {
      .metric-dot {
        display: none;
      }
    }

    /* Zoho Table Card */
    .zoho-table-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      overflow: hidden;
    }
    .table-responsive {
      overflow-x: auto;
    }
    .zoho-table {
      width: 100%;
      border-collapse: collapse;
      min-width: 920px;
    }
    .zoho-table thead th {
      background: #f8fafc;
      color: #64748b;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-align: left;
      padding: 12px 14px;
      border-bottom: 1px solid #e2e8f0;
      white-space: nowrap;
    }
    .zoho-table thead th.text-right,
    .zoho-table tbody td.text-right {
      text-align: right;
    }
    .zoho-table tbody td {
      padding: 14px 14px;
      border-bottom: 1px solid #f1f5f9;
      font-size: 13px;
      color: #1e293b;
      vertical-align: middle;
    }
    .clickable-row {
      cursor: pointer;
      transition: background 0.12s;
    }
    .clickable-row:hover {
      background: #f8faff;
    }
    .col-check {
      width: 36px;
      text-align: center;
    }
    .col-date {
      white-space: nowrap;
      color: #334155;
    }
    .col-invno {
      white-space: nowrap;
    }
    .zoho-inv-link {
      color: #2563eb;
      font-weight: 600;
      text-decoration: none;
      font-family: 'JetBrains Mono', 'Consolas', monospace;
      font-size: 13px;
    }
    .zoho-inv-link:hover {
      text-decoration: underline;
    }
    .sent-icon {
      margin-left: 6px;
      color: #94a3b8;
      font-size: 12px;
    }
    .col-customer {
      font-weight: 500;
      color: #0f172a;
    }
    .col-amount {
      white-space: nowrap;
      font-weight: 600;
    }
    .text-danger-bold {
      color: #dc2626;
      font-weight: 700;
    }
    .zoho-status-text {
      font-size: 11.5px;
      font-weight: 700;
      letter-spacing: 0.03em;
      text-transform: uppercase;
    }
    .zoho-status-text.sm {
      font-size: 10.5px;
    }
    .status-paid { color: #16a34a; }
    .status-unpaid { color: #d97706; }
    .status-partial { color: #2563eb; }
    .status-overdue { color: #dc2626; }
    .status-draft { color: #64748b; }
    .status-cancelled { color: #94a3b8; text-decoration: line-through; }

    /* ==================== SPLIT MASTER-DETAIL VIEW ==================== */
    .split-workspace {
      display: grid;
      grid-template-columns: 330px 1fr;
      height: calc(100vh - 76px);
      min-height: 580px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      overflow: hidden;
    }
    .split-left-pane {
      display: flex;
      flex-direction: column;
      border-right: 1px solid #e2e8f0;
      background: #ffffff;
      min-height: 0;
    }
    .split-left-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 14px;
      border-bottom: 1px solid #e2e8f0;
    }
    .btn-zoho-plus {
      width: 30px;
      height: 30px;
      border-radius: 6px;
      background: #22c55e;
      color: #ffffff;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      text-decoration: none;
      font-size: 13px;
    }
    .btn-zoho-plus:hover {
      background: #16a34a;
    }
    .split-left-search {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 14px;
      border-bottom: 1px solid #f1f5f9;
      background: #f8fafc;
      color: #94a3b8;
      font-size: 12px;
    }
    .split-left-search input {
      border: none;
      background: transparent;
      outline: none;
      width: 100%;
      font-size: 12.5px;
      color: #0f172a;
    }
    .split-list-scroll {
      flex: 1;
      overflow-y: auto;
    }
    .split-list-item {
      padding: 12px 14px;
      border-bottom: 1px solid #f1f5f9;
      border-left: 3px solid transparent;
      cursor: pointer;
      transition: background 0.12s;
    }
    .split-list-item:hover {
      background: #f8faff;
    }
    .split-list-item.active {
      background: #f1f5fe;
      border-left-color: #2563eb;
    }
    .item-top-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-bottom: 4px;
    }
    .item-check-name {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }
    .item-customer {
      font-size: 13px;
      font-weight: 600;
      color: #0f172a;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .item-amount {
      font-size: 13px;
      font-weight: 700;
      color: #0f172a;
      white-space: nowrap;
    }
    .item-mid-row {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 11.5px;
      color: #64748b;
      padding-left: 21px;
      margin-bottom: 4px;
    }
    .item-bottom-row {
      display: flex;
      align-items: center;
      gap: 6px;
      padding-left: 21px;
    }

    /* Right Pane */
    .split-right-pane {
      display: flex;
      flex-direction: column;
      background: #f8fafc;
      min-width: 0;
      min-height: 0;
    }
    .detail-header-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 20px;
      background: #ffffff;
      border-bottom: 1px solid #e2e8f0;
    }
    .detail-title-group {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .detail-inv-title {
      font-size: 18px;
      font-weight: 700;
      color: #0f172a;
      margin: 0;
      font-family: 'JetBrains Mono', 'Consolas', monospace;
    }
    .quote-ref-chip {
      font-size: 11.5px;
      font-weight: 600;
      color: #2563eb;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      padding: 2px 8px;
      border-radius: 999px;
      text-decoration: none;
    }
    .detail-header-right {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .header-icon-btn,
    .header-close-btn {
      width: 30px;
      height: 30px;
      border-radius: 6px;
      border: 1px solid #e2e8f0;
      background: #ffffff;
      color: #475569;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      text-decoration: none;
    }
    .header-close-btn {
      color: #dc2626;
      border-color: transparent;
    }
    .header-close-btn:hover {
      background: #fef2f2;
    }
    .detail-action-toolbar {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 2px;
      padding: 6px 16px;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
    }
    .toolbar-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border: none;
      border-right: 1px solid #e2e8f0;
      background: transparent;
      color: #334155;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      text-decoration: none;
    }
    .toolbar-btn:last-child {
      border-right: none;
    }
    .toolbar-btn:hover {
      color: #2563eb;
    }
    .toolbar-btn.primary {
      color: #2563eb;
    }
    .toolbar-btn.success {
      color: #16a34a;
    }

    .detail-scroll-body {
      flex: 1;
      overflow-y: auto;
      padding: 16px 24px 28px;
    }

    /* Payments Received Accordion */
    .payments-accordion {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      margin-bottom: 18px;
      overflow: hidden;
    }
    .accordion-trigger {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 11px 16px;
      border: none;
      background: #ffffff;
      cursor: pointer;
      font-size: 13px;
      font-weight: 600;
      color: #1e293b;
    }
    .accordion-left {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .count-pill {
      background: #e0f2fe;
      color: #0369a1;
      font-size: 11px;
      font-weight: 700;
      padding: 1px 7px;
      border-radius: 999px;
    }
    .accordion-content {
      border-top: 1px solid #f1f5f9;
      padding: 10px 16px 14px;
      background: #fafcff;
    }
    .mini-pay-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12.5px;
    }
    .mini-pay-table th {
      text-align: left;
      color: #64748b;
      font-size: 11px;
      padding: 6px 4px;
      border-bottom: 1px solid #e2e8f0;
    }
    .mini-pay-table td {
      padding: 7px 4px;
      border-bottom: 1px solid #f1f5f9;
    }
    .mini-pay-table th.text-right,
    .mini-pay-table td.text-right {
      text-align: right;
    }
    .mini-receipt-btn {
      border: 1px solid #cbd5e1;
      background: #ffffff;
      border-radius: 5px;
      padding: 3px 7px;
      cursor: pointer;
      color: #2563eb;
    }
    .no-payments-msg {
      font-size: 12.5px;
      color: #64748b;
    }
    .inline-pay-link {
      margin-left: 8px;
      background: transparent;
      border: none;
      color: #16a34a;
      font-weight: 600;
      cursor: pointer;
      text-decoration: underline;
    }

    /* Paper Preview Shell + Diagonal Ribbon */
    .paper-preview-shell {
      position: relative;
      max-width: 860px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      box-shadow: 0 6px 24px rgba(15, 23, 42, 0.08);
      overflow: hidden;
      min-height: 680px;
    }
    .corner-ribbon {
      position: absolute;
      top: 13px;
      left: -38px;
      width: 120px;
      text-align: center;
      transform: rotate(-45deg);
      padding: 4px 0;
      font-size: 10.5px;
      font-weight: 700;
      color: #ffffff;
      letter-spacing: 0.04em;
      z-index: 5;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.18);
      pointer-events: none;
    }
    .ribbon-paid { background: #16a34a; }
    .ribbon-unpaid { background: #d97706; }
    .ribbon-partial { background: #2563eb; }
    .ribbon-overdue { background: #dc2626; }
    .ribbon-draft { background: #64748b; }
    .ribbon-cancelled { background: #475569; }

    .split-preview-iframe {
      width: 100%;
      height: 860px;
      border: none;
      display: block;
      background: #ffffff;
    }
    .preview-loading-box,
    .detail-loading,
    .loading-state,
    .empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 48px 20px;
      color: #64748b;
      gap: 10px;
      text-align: center;
    }
    .empty-icon {
      font-size: 36px;
      color: #cbd5e1;
    }

    /* Payment Modal */
    .modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
      padding: 16px;
    }
    .modal-dialog {
      background: #ffffff;
      border-radius: 10px;
      width: 100%;
      max-width: 480px;
      box-shadow: 0 20px 50px rgba(15, 23, 42, 0.25);
      overflow: hidden;
    }
    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 14px 18px;
      border-bottom: 1px solid #e2e8f0;
    }
    .modal-header h3 {
      margin: 0;
      font-size: 15px;
      font-weight: 700;
    }
    .close-btn {
      font-size: 22px;
      border: none;
      background: transparent;
      cursor: pointer;
      color: #94a3b8;
    }
    .modal-body {
      padding: 16px 18px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .modal-footer {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      padding: 12px 18px;
      border-top: 1px solid #e2e8f0;
      background: #f8fafc;
    }
    .balance-hint {
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      color: #166534;
      padding: 8px 12px;
      border-radius: 6px;
      font-size: 13px;
    }
    .error-banner {
      background: #fef2f2;
      border: 1px solid #fecaca;
      color: #b91c1c;
      padding: 8px 12px;
      border-radius: 6px;
      font-size: 12.5px;
    }
    .form-row-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    .form-group label {
      display: block;
      font-size: 12px;
      font-weight: 600;
      color: #334155;
      margin-bottom: 4px;
    }

    .action-dropdown-wrap { position: relative; display: inline-block; }
    .caret-sm { font-size: 10px; margin-left: 2px; }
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

    .email-toolbar-row {
      display: flex; justify-content: space-between; align-items: center;
      flex-wrap: wrap; gap: 10px; margin-bottom: 10px;
    }
    .email-meta-line { font-size: 12px; color: #64748b; display: flex; flex-wrap: wrap; gap: 8px; }
    .reminder-toggle-label { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; cursor: pointer; color: #1e293b; }
    .drafts-strip { display: flex; flex-wrap: wrap; gap: 8px; padding: 10px 14px; }
    .draft-chip { display: flex; align-items: center; gap: 8px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 5px 10px; font-size: 12px; }
    .modal-lg { max-width: 720px; width: 95%; }
    .payment-info-box {
      display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px;
      background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px;
      padding: 10px 12px; margin-bottom: 12px; font-size: 13px;
    }
    .form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
    .full-width { grid-column: span 2; }
    .hint { font-size: 11px; color: #64748b; }
    .text-warning { color: #d97706; }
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
    .btn-success { background: #16a34a; color: #ffffff; border-color: #16a34a; }

    .inv-table-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      box-shadow: 0 4px 16px rgba(15, 23, 42, 0.04);
      overflow: hidden;
    }
    .data-table {
      width: 100%;
      min-width: 980px;
      border-collapse: collapse;
    }
    .data-table thead th {
      background: #f8fafc;
      color: #475569;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      padding: 13px 12px;
      text-align: left;
      border-bottom: 1px solid #e2e8f0;
    }
    .data-table tbody td {
      padding: 13px 12px;
      border-bottom: 1px solid #f1f5f9;
      vertical-align: middle;
      font-size: 13px;
      color: #1e293b;
    }
    .data-table tbody tr.clickable-row {
      cursor: pointer;
      transition: background 0.15s ease;
    }
    .data-table tbody tr.clickable-row:hover {
      background: #f8faff;
    }
    .col-docno { width: 155px; white-space: nowrap; }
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
    .col-date { width: 115px; white-space: nowrap; font-size: 12.5px; color: #475569; font-weight: 500; }
    .col-customer { min-width: 145px; }
    .col-subject { max-width: 240px; }
    .col-mode { width: 100px; white-space: nowrap; }
    .col-amount { width: 110px; white-space: nowrap; }
    .col-status { width: 130px; white-space: nowrap; }
    .col-actions { width: 125px; white-space: nowrap; text-align: right; }
    .sub-text { font-size: 11.5px; color: #94a3b8; margin-top: 2px; }
    .quote-subject {
      font-weight: 500; color: #0f172a; max-width: 240px;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .mode-badge {
      font-size: 10.5px; font-weight: 700; padding: 3px 8px; border-radius: 5px;
      background: #e2e8f0; color: #475569; display: inline-block;
    }
    .mode-pkg { background: #fef3c7; color: #b45309; }
    .mode-cleared { background: #dcfce7; color: #15803d; }
    .price-val { font-size: 14px; color: #0d2238; }
    .inv-pill-badge {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 4px 10px; border-radius: 999px;
      font-size: 11px; font-weight: 700; letter-spacing: 0.03em; text-transform: uppercase;
    }
    .inv-pill-badge .pill-dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
    .inv-pill-badge.status-paid { background: #dcfce7; color: #15803d; border: 1px solid #bbf7d0; }
    .inv-pill-badge.status-partial { background: #fef3c7; color: #b45309; border: 1px solid #fde68a; }
    .inv-pill-badge.status-overdue { background: #fee2e2; color: #dc2626; border: 1px solid #fecaca; }
    .inv-pill-badge.status-unpaid { background: #eff6ff; color: #2563eb; border: 1px solid #bfdbfe; }
    .inv-pill-badge.status-draft { background: #f1f5f9; color: #475569; border: 1px solid #cbd5e1; }
    .inv-pill-badge.status-cancelled { background: #f3e8ff; color: #7e22ce; border: 1px solid #e9d5ff; }
    .actions-cell { white-space: nowrap; }
    .actions-cell button { margin-left: 5px; }

    .status-dropdown-wrap { position: relative; display: inline-block; }
    .status-trigger-btn {
      display: inline-flex; align-items: center; gap: 10px;
      padding: 7px 14px; border-radius: 10px; border: 1px solid #e2e8f0;
      background: #ffffff; color: #0f172a; font-size: 16px; font-weight: 700;
      cursor: pointer;
      transition: border-color 0.2s ease, background 0.2s ease, box-shadow 0.2s ease;
    }
    .status-trigger-btn.compact { font-size: 14px; padding: 6px 11px; }
    .status-trigger-btn:hover,
    .status-trigger-btn.open {
      border-color: #2563eb; background: #f8faff;
      box-shadow: 0 4px 14px rgba(37, 99, 235, 0.12);
    }
    .status-caret {
      font-size: 11px; color: #2563eb;
      transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    .status-trigger-btn.open .status-caret { transform: rotate(180deg); }
    .status-dropdown-menu {
      position: absolute; top: calc(100% + 8px); left: 0; min-width: 225px;
      background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px;
      box-shadow: 0 20px 45px rgba(15, 23, 42, 0.14), 0 4px 12px rgba(15, 23, 42, 0.06);
      padding: 6px; z-index: 1200;
      transform-origin: top left;
      opacity: 0; visibility: hidden; pointer-events: none;
      transform: translateY(-10px) scale(0.95);
      transition:
        opacity 0.22s cubic-bezier(0.16, 1, 0.3, 1),
        transform 0.26s cubic-bezier(0.16, 1, 0.3, 1),
        visibility 0.22s ease;
      will-change: transform, opacity;
    }
    .status-dropdown-menu.open {
      opacity: 1; visibility: visible; pointer-events: auto;
      transform: translateY(0) scale(1);
    }
    .status-option-item {
      display: flex; align-items: center; gap: 10px; width: 100%;
      padding: 9px 12px; border: none; border-radius: 9px;
      background: transparent; color: #1e293b; font-size: 13.5px; font-weight: 600;
      text-align: left; cursor: pointer;
      opacity: 0; transform: translateY(-7px);
      transition:
        background 0.16s ease,
        color 0.16s ease,
        transform 0.26s cubic-bezier(0.16, 1, 0.3, 1),
        opacity 0.2s ease;
    }
    .status-dropdown-menu.open .status-option-item {
      opacity: 1; transform: translateY(0);
      transition-delay: calc(40ms * var(--idx, 0) + 45ms);
    }
    .status-option-item:hover {
      background: #eef2ff; color: #1d4ed8; transform: translateX(3px);
    }
    .status-option-item.active {
      background: #eff6ff; color: #1d4ed8;
    }
    .status-opt-label { flex: 1; }
    .status-opt-check { font-size: 11px; color: #2563eb; }
    .status-opt-dot {
      width: 7px; height: 7px; border-radius: 50%; background: #64748b; flex-shrink: 0;
    }
    .status-opt-dot[data-status="ALL"] { background: #2563eb; }
    .status-opt-dot[data-status="ISSUED"] { background: #0284c7; }
    .status-opt-dot[data-status="DRAFT"] { background: #64748b; }
    .status-opt-dot[data-status="UNPAID"] { background: #2563eb; }
    .status-opt-dot[data-status="PARTIALLY_PAID"] { background: #d97706; }
    .status-opt-dot[data-status="PAID"] { background: #16a34a; }
    .status-opt-dot[data-status="OVERDUE"] { background: #dc2626; }

    @media (max-width: 960px) {
      .split-workspace {
        grid-template-columns: 1fr;
        height: auto;
      }
      .split-left-pane {
        display: none;
      }
    }
  `],
})
export class InvoiceListComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private sanitizer = inject(DomSanitizer);
  private router = inject(Router);
  auth = inject(AuthService);

  invoices = signal<Invoice[]>([]);
  customers = signal<Customer[]>([]);
  loading = signal(true);
  searchQuery = '';
  selectedCustomerId: number | null = null;
  selectedStatus = signal('');
  dateFilter = signal<DateFilterPayload>({ dateMode: 'all', filenamePeriod: 'All_Dates' });
  showAdvancedFilters = signal(false);

  // Split side-by-side detail state
  selectedInvoiceId = signal<number | null>(null);
  selectedInvoice = signal<Invoice | null>(null);
  company = signal<any>(null);
  emailSummary = signal<any>(null);
  paymentDrafts = signal<any[]>([]);
  debitNotes = signal<any[]>([]);
  detailLoading = signal(false);
  paymentsExpanded = signal(false);
  emailsExpanded = signal(false);
  debitNotesExpanded = signal(false);
  openDropdown = signal<'send' | 'pdf' | 'more' | null>(null);
  statusDropdownOpen = signal(false);
  selectedStatusLabel = computed(
    () => this.statusTabs.find((t) => t.value === this.selectedStatus())?.dropdownLabel || 'All Invoices'
  );
  previewLoading = signal(false);
  previewSafeUrl = signal<SafeResourceUrl | null>(null);
  previewIframeHeight = signal<number>(820);
  printing = signal(false);
  private currentBlobUrl: string | null = null;

  // Payment modal state
  showPaymentModal = signal(false);
  submittingPayment = signal(false);
  paymentError = signal<string | null>(null);
  editingDraftId = signal<number | null>(null);
  paymentSelectedFiles = signal<File[]>([]);
  paymentRecipients = signal<string[]>([]);
  newPaymentRecipient = '';
  paymentForm = {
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

  // Email Composer & Detail modal state
  showEmailModal = signal(false);
  sendingEmail = signal(false);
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

  // Share Link modal state
  showShareModal = signal(false);
  generatingShare = signal(false);
  shareError = signal<string | null>(null);
  shareStatusMsg = signal<string | null>(null);
  generatedShareUrl = signal<string | null>(null);
  shareVisibility: 'PUBLIC' | 'PRIVATE' = 'PUBLIC';
  shareExpiresAt = new Date(Date.now() + 90 * 86400000).toISOString().substring(0, 10);
  shareNeverExpire = false;

  // Debit Note & Preferences modal state
  showDebitNoteModal = signal(false);
  dnForm = { reason: '', description: '', quantity: 1, unit_price: 0 };
  showPreferencesModal = signal(false);
  prefForm = { default_payment_terms: '', invoice_number_pattern: '', default_note: '' };

  @ViewChild(DateFilterBarComponent) dateBar?: DateFilterBarComponent;

  statusTabs = [
    { label: 'All', dropdownLabel: 'All Invoices', value: '' },
    { label: 'Issued', dropdownLabel: 'Issued Invoices', value: 'ISSUED' },
    { label: 'Draft', dropdownLabel: 'Draft Invoices', value: 'DRAFT' },
    { label: 'Unpaid', dropdownLabel: 'Unpaid Invoices', value: 'UNPAID' },
    { label: 'Partially Paid', dropdownLabel: 'Partially Paid', value: 'PARTIALLY_PAID' },
    { label: 'Paid', dropdownLabel: 'Paid Invoices', value: 'PAID' },
    { label: 'Overdue', dropdownLabel: 'Overdue Invoices', value: 'OVERDUE' },
  ];

  // Live Payment Summary metrics computed from real invoices
  totalOutstanding = computed(() =>
    this.invoices()
      .filter((i) => i.status !== 'CANCELLED')
      .reduce((sum, i) => sum + Number(i.balance_due || 0), 0)
  );

  dueToday = computed(() => {
    const today = new Date().toISOString().substring(0, 10);
    return this.invoices()
      .filter((i) => i.status !== 'CANCELLED' && Number(i.balance_due || 0) > 0 && String(i.due_date || '').substring(0, 10) === today)
      .reduce((sum, i) => sum + Number(i.balance_due || 0), 0);
  });

  dueWithin30Days = computed(() => {
    const now = new Date();
    const todayStr = now.toISOString().substring(0, 10);
    const in30 = new Date(now.getTime() + 30 * 86400000).toISOString().substring(0, 10);
    return this.invoices()
      .filter((i) => {
        if (i.status === 'CANCELLED' || Number(i.balance_due || 0) <= 0 || !i.due_date) return false;
        const d = String(i.due_date).substring(0, 10);
        return d >= todayStr && d <= in30;
      })
      .reduce((sum, i) => sum + Number(i.balance_due || 0), 0);
  });

  overdueAmount = computed(() => {
    const todayStr = new Date().toISOString().substring(0, 10);
    return this.invoices()
      .filter((i) => {
        if (i.status === 'CANCELLED' || Number(i.balance_due || 0) <= 0) return false;
        if (i.payment_status === 'OVERDUE') return true;
        const d = String(i.due_date || '').substring(0, 10);
        return Boolean(d && d < todayStr);
      })
      .reduce((sum, i) => sum + Number(i.balance_due || 0), 0);
  });

  totalCollected = computed(() =>
    this.invoices()
      .filter((i) => i.status !== 'CANCELLED')
      .reduce((sum, i) => sum + Number(i.paid_amount || i.amount_paid || 0), 0)
  );

  ngOnInit() {
    this.loadCustomers();
    this.loadInvoices();
  }

  ngOnDestroy() {
    this.revokePreviewUrl();
  }

  loadCustomers() {
    this.api.getCustomers({ limit: 500, sortBy: 'name', sortOrder: 'ASC' }).subscribe({
      next: (res) => this.customers.set(res.data || []),
      error: () => {},
    });
  }

  onSearchChange() {
    this.loadInvoices();
  }

  onCustomerChange() {
    this.loadInvoices();
  }

  onDateApplied(payload: DateFilterPayload) {
    this.dateFilter.set(payload);
    this.loadInvoices();
  }

  onDateReset() {
    this.selectedCustomerId = null;
    this.selectedStatus.set('');
    this.searchQuery = '';
    this.dateFilter.set({ dateMode: 'all', filenamePeriod: 'All_Dates' });
    this.loadInvoices();
  }

  toggleStatusDropdown(event: MouseEvent) {
    event.stopPropagation();
    this.openDropdown.set(null);
    this.statusDropdownOpen.update((v) => !v);
  }

  selectStatusOption(status: string) {
    this.statusDropdownOpen.set(false);
    this.setStatus(status);
  }

  setStatus(status: string) {
    this.selectedStatus.set(status);
    this.loadInvoices();
  }

  loadInvoices() {
    this.loading.set(true);
    const params: any = { limit: 100 };
    if (this.searchQuery.trim()) params.search = this.searchQuery.trim();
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

    if (['ISSUED', 'DRAFT', 'CANCELLED'].includes(this.selectedStatus())) {
      params.status = this.selectedStatus();
    } else if (['UNPAID', 'PARTIALLY_PAID', 'PAID', 'OVERDUE'].includes(this.selectedStatus())) {
      params.paymentStatus = this.selectedStatus();
    }

    this.api.get<any>('/invoices', params).subscribe({
      next: (res) => {
        this.loading.set(false);
        if (res.success) {
          this.invoices.set(res.data || []);
        }
      },
      error: () => this.loading.set(false),
    });
  }

  selectInvoice(id: number) {
    this.openDropdown.set(null);
    this.selectedInvoiceId.set(id);
    this.detailLoading.set(true);
    this.previewLoading.set(true);

    if (!this.company()) {
      this.api.getCompanyProfile().subscribe({
        next: (res) => this.company.set(res.data || null),
        error: () => {},
      });
    }

    this.api.getInvoice(id).subscribe({
      next: (res) => {
        this.detailLoading.set(false);
        if (res.success) {
          this.selectedInvoice.set(res.data);
          this.loadSelectedExtras(id);
        }
      },
      error: () => this.detailLoading.set(false),
    });

    this.api.getPreviewHtml(`/invoices/${id}/preview-html`).subscribe({
      next: (html) => {
        this.previewLoading.set(false);
        this.revokePreviewUrl();
        const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
        this.currentBlobUrl = URL.createObjectURL(blob);
        this.previewSafeUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(this.currentBlobUrl));
      },
      error: () => this.previewLoading.set(false),
    });
  }

  closeSplitView() {
    this.selectedInvoiceId.set(null);
    this.selectedInvoice.set(null);
    this.paymentsExpanded.set(false);
    this.revokePreviewUrl();
  }

  private revokePreviewUrl() {
    if (this.currentBlobUrl) {
      URL.revokeObjectURL(this.currentBlobUrl);
      this.currentBlobUrl = null;
    }
    this.previewSafeUrl.set(null);
  }

  onPreviewIframeLoad(event: Event) {
    const iframe = event.target as HTMLIFrameElement | null;
    try {
      const h = iframe?.contentWindow?.document?.documentElement?.scrollHeight;
      if (h && h > 400) {
        this.previewIframeHeight.set(h + 24);
      }
    } catch {
      this.previewIframeHeight.set(820);
    }
  }

  getDisplayStatus(inv: Invoice): string {
    if (inv.status === 'CANCELLED') return 'CANCELLED';
    if (inv.status === 'DRAFT' && inv.payment_status === 'UNPAID') return 'DRAFT';
    return (inv.payment_status || inv.status || 'DRAFT').replace('_', ' ');
  }

  getStatusClass(inv: Invoice): string {
    if (inv.status === 'CANCELLED') return 'status-cancelled';
    if (inv.payment_status === 'PAID') return 'status-paid';
    if (inv.payment_status === 'PARTIALLY_PAID') return 'status-partial';
    if (inv.payment_status === 'OVERDUE') return 'status-overdue';
    if (inv.status === 'DRAFT') return 'status-draft';
    return 'status-unpaid';
  }

  getRibbonLabel(inv: Invoice): string {
    if (inv.status === 'CANCELLED') return 'Cancelled';
    if (inv.payment_status === 'PAID') return 'Paid';
    if (inv.payment_status === 'PARTIALLY_PAID') return 'Partial';
    if (inv.payment_status === 'OVERDUE') return 'Overdue';
    if (inv.status === 'DRAFT') return 'Draft';
    return 'Unpaid';
  }

  getRibbonClass(inv: Invoice): string {
    if (inv.status === 'CANCELLED') return 'ribbon-cancelled';
    if (inv.payment_status === 'PAID') return 'ribbon-paid';
    if (inv.payment_status === 'PARTIALLY_PAID') return 'ribbon-partial';
    if (inv.payment_status === 'OVERDUE') return 'ribbon-overdue';
    if (inv.status === 'DRAFT') return 'ribbon-draft';
    return 'ribbon-unpaid';
  }

  issueSelectedInvoice() {
    const inv = this.selectedInvoice();
    if (!inv) return;
    this.api.issueInvoice(inv.id).subscribe({
      next: () => {
        this.loadInvoices();
        this.selectInvoice(inv.id);
      },
      error: (err) => alert(err?.error?.message || 'Failed to issue invoice.'),
    });
  }

  downloadPdf(id: number, invNumber: string) {
    this.api.downloadInvoicePdf(id, invNumber);
  }

  downloadPaymentReceipt(paymentId: number, paymentNumber: string) {
    this.api.downloadPaymentReceiptPdf(paymentId, paymentNumber);
  }

  printSelectedInvoice() {
    const inv = this.selectedInvoice();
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
        alert('Failed to prepare invoice for printing.');
      },
    });
  }

  loadSelectedExtras(invoiceId: number) {
    this.api.getInvoiceEmails(invoiceId).subscribe({
      next: (res) => this.emailSummary.set(res.data || null),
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

  formatAttachments(raw: any): string {
    if (!raw) return '-';
    if (Array.isArray(raw)) return raw.join(', ') || '-';
    if (typeof raw === 'string') {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.join(', ') || '-';
      } catch {}
      return raw;
    }
    return String(raw);
  }

  openEmailComposer() {
    this.openDropdown.set(null);
    const inv = this.selectedInvoice();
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
      if (em !== this.selectedInvoice()?.customer_email?.toLowerCase()) {
        this.newlyAddedCustomerEmails.update((l) => (l.includes(em) ? l : [...l, em]));
      }
    }
    this.newEmailToInput = '';
  }

  removeEmailTo(em: string) {
    this.emailToList.update((l) => l.filter((x) => x !== em));
  }

  sendInvoiceEmailNow() {
    const inv = this.selectedInvoice();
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
        this.emailsExpanded.set(true);
        this.loadSelectedExtras(inv.id);
      },
      error: (err) => {
        this.sendingEmail.set(false);
        this.emailError.set(err?.error?.message || err?.error?.error || 'Failed to send email. Please check SMTP configuration.');
        this.loadSelectedExtras(inv.id);
      },
    });
  }

  toggleReminder(enabled: boolean) {
    const inv = this.selectedInvoice();
    if (!inv) return;
    this.api.toggleInvoiceReminder(inv.id, enabled).subscribe({
      next: () => this.loadSelectedExtras(inv.id),
      error: (err) => alert(err?.error?.message || 'Failed to update reminder setting.'),
    });
  }

  retryEmail(logId: number) {
    const inv = this.selectedInvoice();
    if (!inv) return;
    this.api.retryInvoiceEmail(inv.id, logId).subscribe({
      next: () => this.loadSelectedExtras(inv.id),
      error: (err) => {
        alert(err?.error?.message || 'Retry failed.');
        this.loadSelectedExtras(inv.id);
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
    const inv = this.selectedInvoice();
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
    const inv = this.selectedInvoice();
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
    const inv = this.selectedInvoice();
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
    const inv = this.selectedInvoice();
    if (!inv) return;
    this.api.createDebitNote(inv.id, {
      reason: this.dnForm.reason,
      items: [{ description: this.dnForm.description, quantity: this.dnForm.quantity, unit_price: this.dnForm.unit_price }],
    }).subscribe({
      next: () => {
        this.showDebitNoteModal.set(false);
        this.debitNotesExpanded.set(true);
        this.loadSelectedExtras(inv.id);
      },
      error: (err) => alert(err?.error?.message || 'Failed to create debit note.'),
    });
  }

  printDebitNote(dnId: number) {
    const inv = this.selectedInvoice();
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

  cloneSelectedInvoice() {
    this.openDropdown.set(null);
    const inv = this.selectedInvoice();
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

  deleteSelectedDraftInvoice() {
    this.openDropdown.set(null);
    const inv = this.selectedInvoice();
    if (!inv || !confirm(`Delete draft invoice ${inv.invoice_number}?`)) return;
    this.api.deleteDraftInvoice(inv.id).subscribe({
      next: () => {
        this.closeSplitView();
        this.loadInvoices();
      },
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

  openPaymentModal() {
    const inv = this.selectedInvoice();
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
    const inv = this.selectedInvoice();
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
    const inv = this.selectedInvoice();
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
              this.loadSelectedExtras(inv.id);
            },
            error: () => {
              this.submittingPayment.set(false);
              this.showPaymentModal.set(false);
              this.loadSelectedExtras(inv.id);
            },
          });
        } else {
          this.submittingPayment.set(false);
          this.showPaymentModal.set(false);
          this.loadSelectedExtras(inv.id);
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
    const inv = this.selectedInvoice();
    if (!inv || this.submittingPayment()) return;
    if (!this.paymentForm.amount || this.paymentForm.amount <= 0) {
      this.paymentError.set('Please enter a valid payment amount.');
      return;
    }
    if (this.paymentForm.amount > inv.balance_due + 0.001) {
      this.paymentError.set(`Amount cannot exceed balance due of ₹${inv.balance_due}`);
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
      next: (res) => {
        const paymentId = res.data?.id;
        const files = this.paymentSelectedFiles();
        const finalize = () => {
          this.submittingPayment.set(false);
          this.showPaymentModal.set(false);
          this.loadInvoices();
          this.selectInvoice(inv.id);
        };
        if (paymentId && files.length > 0) {
          this.api.uploadPaymentAttachments(paymentId, files, false).subscribe({
            next: finalize,
            error: finalize,
          });
        } else {
          finalize();
        }
      },
      error: (err) => {
        this.submittingPayment.set(false);
        this.paymentError.set(err?.error?.message || 'Failed to record payment.');
      },
    });
  }

  deleteInvoice(inv: Invoice) {
    if (!confirm(`Are you sure you want to delete invoice "${inv.invoice_number}"?`)) {
      return;
    }
    this.api.deleteInvoice(inv.id).subscribe({
      next: () => {
        if (this.selectedInvoice()?.id === inv.id) {
          this.selectedInvoice.set(null);
        }
        this.loadInvoices();
      },
      error: (err) => alert(err.error?.error || err.error?.message || 'Failed to delete invoice.'),
    });
  }
}
