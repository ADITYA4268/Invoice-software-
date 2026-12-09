import { Component, Input, Output, EventEmitter, OnChanges, SimpleChanges, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router, RouterModule } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { CountUpDirective } from '../../shared/directives/count-up.directive';

type ProfileTab = 'overview' | 'details' | 'quotations' | 'invoices' | 'payments' | 'analytics';

@Component({
  selector: 'app-customer-profile-panel',
  standalone: true,
  imports: [CommonModule, RouterModule, CountUpDirective],
  template: `
    <aside class="profile-panel" aria-label="Customer 360 Profile">
      @if (loading()) {
        <div class="panel-state">
          <i class="fa fa-spinner fa-spin fa-2x"></i>
          <p>Loading customer profile...</p>
        </div>
      } @else if (error()) {
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Customer Profile</h2>
          </div>
          <button type="button" class="btn-icon" (click)="close.emit()" title="Close panel">
            <i class="fa fa-xmark"></i>
          </button>
        </div>
        <div class="panel-state panel-error">
          <i class="fa fa-circle-exclamation fa-2x"></i>
          <p>{{ error() }}</p>
          <button type="button" class="btn btn-secondary btn-sm" (click)="loadProfile()">Retry</button>
        </div>
      } @else if (profile()) {
        <!-- Header -->
        <div class="panel-header">
          <div class="header-main">
            <div class="title-row">
              <h2 class="panel-title">{{ profile()!.customer.name }}</h2>
              <span class="status-pill" [class.active]="profile()!.customer.is_active" [class.inactive]="!profile()!.customer.is_active">
                {{ profile()!.customer.is_active ? 'Active' : 'Inactive' }}
              </span>
            </div>
            <div class="meta-row">
              @if (profile()!.customer.customer_code) {
                <span class="meta-chip">{{ profile()!.customer.customer_code }}</span>
              }
              @if (profile()!.customer.customer_number) {
                <span class="meta-chip">#{{ profile()!.customer.customer_number }}</span>
              }
              @if (profile()!.customer.customer_type) {
                <span class="meta-chip">{{ profile()!.customer.customer_type }}</span>
              }
            </div>
            <div class="contact-strip">
              @if (profile()!.customer.contact_person) {
                <span><i class="fa fa-user"></i> {{ profile()!.customer.contact_person }}</span>
              }
              @if (profile()!.customer.email) {
                <span><i class="fa fa-envelope"></i> {{ profile()!.customer.email }}</span>
              }
              @if (profile()!.customer.phone) {
                <span><i class="fa fa-phone"></i> {{ profile()!.customer.phone }}</span>
              }
              @if (profile()!.customer.alternate_phone) {
                <span><i class="fa fa-mobile"></i> {{ profile()!.customer.alternate_phone }}</span>
              }
            </div>
          </div>
          <div class="header-actions">
            <button type="button" class="btn btn-secondary btn-sm" (click)="editCustomer.emit(profile()!.customer)" title="Edit Customer">
              <i class="fa fa-pen"></i> Edit
            </button>
            <button type="button" class="btn-icon" (click)="close.emit()" title="Close panel">
              <i class="fa fa-xmark"></i>
            </button>
          </div>
        </div>

        <!-- Tabs -->
        <div class="panel-tabs" role="tablist">
          <button type="button" class="tab-btn" [class.active]="activeTab() === 'overview'" (click)="activeTab.set('overview')">Overview</button>
          <button type="button" class="tab-btn" [class.active]="activeTab() === 'details'" (click)="activeTab.set('details')">Details</button>
          <button type="button" class="tab-btn" [class.active]="activeTab() === 'quotations'" (click)="activeTab.set('quotations')">
            Quotations ({{ profile()!.quotations.total }})
          </button>
          @if (canViewFinancials()) {
            <button type="button" class="tab-btn" [class.active]="activeTab() === 'invoices'" (click)="activeTab.set('invoices')">
              Invoices ({{ profile()!.invoices?.total || 0 }})
            </button>
            <button type="button" class="tab-btn" [class.active]="activeTab() === 'payments'" (click)="activeTab.set('payments')">
              Payments ({{ profile()!.payments?.total || 0 }})
            </button>
            <button type="button" class="tab-btn" [class.active]="activeTab() === 'analytics'" (click)="activeTab.set('analytics')">
              Analytics
            </button>
          }
        </div>

        <!-- Tab Body -->
        <div class="panel-body">
          @if (activeTab() === 'overview') {
            <div class="kpi-grid">
              <div class="kpi-card">
                <div class="kpi-label">Total Quotations</div>
                <div class="kpi-val" [appCountUp]="profile()!.summary.total_quotations">{{ profile()!.summary.total_quotations }}</div>
              </div>
              <div class="kpi-card">
                <div class="kpi-label">Total Quotation Value</div>
                <div class="kpi-val" [appCountUp]="profile()!.summary.total_quotation_value" countPrefix="₹" [countDecimals]="2">₹{{ profile()!.summary.total_quotation_value | number:'1.2-2' }}</div>
              </div>
              @if (canViewFinancials()) {
                <div class="kpi-card">
                  <div class="kpi-label">Total Invoices</div>
                  <div class="kpi-val" [appCountUp]="profile()!.summary.total_invoices || 0">{{ profile()!.summary.total_invoices || 0 }}</div>
                </div>
                <div class="kpi-card">
                  <div class="kpi-label">Total Invoiced Value</div>
                  <div class="kpi-val" [appCountUp]="profile()!.summary.total_invoiced_value || 0" countPrefix="₹" [countDecimals]="2">₹{{ (profile()!.summary.total_invoiced_value || 0) | number:'1.2-2' }}</div>
                </div>
                <div class="kpi-card kpi-success">
                  <div class="kpi-label">Amount Received</div>
                  <div class="kpi-val" [appCountUp]="profile()!.summary.total_amount_received || 0" countPrefix="₹" [countDecimals]="2">₹{{ (profile()!.summary.total_amount_received || 0) | number:'1.2-2' }}</div>
                </div>
                <div class="kpi-card kpi-warn">
                  <div class="kpi-label">Outstanding Balance</div>
                  <div class="kpi-val" [appCountUp]="profile()!.summary.total_outstanding_balance || 0" countPrefix="₹" [countDecimals]="2">₹{{ (profile()!.summary.total_outstanding_balance || 0) | number:'1.2-2' }}</div>
                </div>
                <div class="kpi-card">
                  <div class="kpi-label">Pending Payments</div>
                  <div class="kpi-val" [appCountUp]="profile()!.summary.pending_payments_count || 0">{{ profile()!.summary.pending_payments_count || 0 }}</div>
                </div>
                <div class="kpi-card">
                  <div class="kpi-label">Paid / Partial / Overdue</div>
                  <div class="kpi-val-sm">
                    <span class="tag-paid">{{ profile()!.summary.paid_invoices_count || 0 }} Paid</span>
                    <span class="tag-partial">{{ profile()!.summary.partially_paid_invoices_count || 0 }} Partial</span>
                    <span class="tag-overdue">{{ profile()!.summary.overdue_invoices_count || 0 }} Overdue</span>
                  </div>
                </div>
              }
            </div>
          }

          @if (activeTab() === 'details') {
            <div class="detail-section">
              <h4>Basic Information</h4>
              <div class="detail-grid">
                <div><span class="lbl">Customer Name</span><span class="val">{{ profile()!.customer.name || '—' }}</span></div>
                <div><span class="lbl">Customer Code</span><span class="val">{{ profile()!.customer.customer_code || '—' }}</span></div>
                <div><span class="lbl">Customer Number</span><span class="val">{{ profile()!.customer.customer_number || '—' }}</span></div>
                <div><span class="lbl">Customer Type</span><span class="val">{{ profile()!.customer.customer_type || '—' }}</span></div>
                <div><span class="lbl">Contact Person</span><span class="val">{{ profile()!.customer.contact_person || '—' }}</span></div>
                <div><span class="lbl">Primary Email</span><span class="val">{{ profile()!.customer.email || '—' }}</span></div>
                <div><span class="lbl">Phone</span><span class="val">{{ profile()!.customer.phone || '—' }}</span></div>
                <div><span class="lbl">Alternate Phone</span><span class="val">{{ profile()!.customer.alternate_phone || '—' }}</span></div>
              </div>
              @if (profile()!.customer.emails?.length) {
                <div class="sub-block">
                  <span class="lbl">Additional Emails</span>
                  <div class="email-chips">
                    @for (em of profile()!.customer.emails; track em.id) {
                      <span class="meta-chip">{{ em.email }}</span>
                    }
                  </div>
                </div>
              }
            </div>

            <div class="detail-section">
              <h4>Business &amp; Tax Information</h4>
              <div class="detail-grid">
                <div><span class="lbl">GSTIN</span><span class="val">{{ profile()!.customer.gstin || '—' }}</span></div>
                <div><span class="lbl">PAN</span><span class="val">{{ profile()!.customer.pan || '—' }}</span></div>
                <div><span class="lbl">State</span><span class="val">{{ profile()!.customer.state || '—' }}</span></div>
                <div><span class="lbl">State Code</span><span class="val">{{ profile()!.customer.state_code || '—' }}</span></div>
                <div><span class="lbl">City</span><span class="val">{{ profile()!.customer.city || '—' }}</span></div>
                <div><span class="lbl">Pincode</span><span class="val">{{ profile()!.customer.pincode || '—' }}</span></div>
              </div>
            </div>

            <div class="detail-section">
              <h4>Address &amp; Other Information</h4>
              <div class="detail-grid">
                <div class="full"><span class="lbl">Billing Address</span><span class="val">{{ profile()!.customer.billing_address || '—' }}</span></div>
                <div class="full"><span class="lbl">Delivery Address</span><span class="val">{{ profile()!.customer.delivery_address || '—' }}</span></div>
                <div><span class="lbl">Country</span><span class="val">{{ profile()!.customer.country || 'India' }}</span></div>
                <div><span class="lbl">Account Status</span><span class="val">{{ profile()!.customer.is_active ? 'Active' : 'Inactive' }}</span></div>
                <div><span class="lbl">Created Date</span><span class="val">{{ profile()!.customer.created_at ? (profile()!.customer.created_at | date:'dd MMM yyyy') : '—' }}</span></div>
                <div><span class="lbl">Last Updated</span><span class="val">{{ profile()!.customer.updated_at ? (profile()!.customer.updated_at | date:'dd MMM yyyy') : '—' }}</span></div>
                <div class="full"><span class="lbl">Notes</span><span class="val">{{ profile()!.customer.notes || '—' }}</span></div>
              </div>
            </div>
          }

          @if (activeTab() === 'quotations') {
            @if (profile()!.quotations.items.length === 0) {
              <div class="empty-tab">No quotations found for this customer.</div>
            } @else {
              <div class="list-stack">
                @for (q of profile()!.quotations.items; track q.id) {
                  <div class="record-card">
                    <div class="record-top">
                      <a [routerLink]="['/quotations', q.id]" class="doc-link">{{ q.quotation_number }}</a>
                      <span class="badge">{{ q.status }}</span>
                    </div>
                    <div class="record-sub">{{ q.title || 'Untitled Quotation' }} · {{ q.mode }} · {{ q.quotation_date | date:'dd MMM yyyy' }}</div>
                    <div class="record-bottom">
                      <strong>₹{{ q.grand_total | number:'1.2-2' }}</strong>
                      <div class="record-actions">
                        @if (q.linked_invoice_number && canViewFinancials()) {
                          <a [routerLink]="['/invoices', q.linked_invoice_id]" class="mini-link">Inv: {{ q.linked_invoice_number }}</a>
                        }
                        <a [routerLink]="['/quotations', q.id]" class="btn btn-xs btn-secondary">View</a>
                        <button type="button" (click)="openPdf('/quotations/' + q.id + '/pdf')" class="btn btn-xs btn-secondary">PDF</button>
                        @if (canViewFinancials() && q.status === 'ACCEPTED' && !q.linked_invoice_id) {
                          <button type="button" class="btn btn-xs btn-primary" (click)="convertQuotation(q.id)">Convert to Invoice</button>
                        }
                      </div>
                    </div>
                  </div>
                }
              </div>
              @if (profile()!.quotations.total > profile()!.quotations.limit) {
                <div class="pager">
                  <button type="button" class="btn btn-xs btn-secondary" [disabled]="qPage() <= 1" (click)="changeQPage(qPage() - 1)">Prev</button>
                  <span>Page {{ qPage() }}</span>
                  <button type="button" class="btn btn-xs btn-secondary" [disabled]="qPage() * profile()!.quotations.limit >= profile()!.quotations.total" (click)="changeQPage(qPage() + 1)">Next</button>
                </div>
              }
            }
          }

          @if (activeTab() === 'invoices' && canViewFinancials()) {
            @if (!profile()!.invoices?.items?.length) {
              <div class="empty-tab">No invoices found for this customer.</div>
            } @else {
              <div class="list-stack">
                @for (inv of profile()!.invoices.items; track inv.id) {
                  <div class="record-card">
                    <div class="record-top">
                      <a [routerLink]="['/invoices', inv.id]" class="doc-link">{{ inv.invoice_number }}</a>
                      <span class="badge">{{ inv.payment_status }} · {{ inv.status }}</span>
                    </div>
                    <div class="record-sub">
                      Issued: {{ inv.issue_date | date:'dd MMM yyyy' }}
                      @if (inv.due_date) { · Due: {{ inv.due_date | date:'dd MMM yyyy' }} }
                      @if (inv.source_quotation_number) { · From: {{ inv.source_quotation_number }} }
                    </div>
                    <div class="record-bottom">
                      <div>
                        <strong>₹{{ inv.grand_total | number:'1.2-2' }}</strong>
                        <span class="muted"> (Paid: ₹{{ inv.paid_amount | number:'1.2-2' }} · Due: ₹{{ inv.balance_due | number:'1.2-2' }})</span>
                      </div>
                      <div class="record-actions">
                        <a [routerLink]="['/invoices', inv.id]" class="btn btn-xs btn-secondary">View</a>
                        <button type="button" (click)="openPdf('/invoices/' + inv.id + '/pdf')" class="btn btn-xs btn-secondary">PDF</button>
                        @if (inv.status === 'DRAFT') {
                          <a [routerLink]="['/invoices', inv.id, 'edit']" class="btn btn-xs btn-secondary">Edit</a>
                        }
                      </div>
                    </div>
                  </div>
                }
              </div>
              @if (profile()!.invoices.total > profile()!.invoices.limit) {
                <div class="pager">
                  <button type="button" class="btn btn-xs btn-secondary" [disabled]="iPage() <= 1" (click)="changeIPage(iPage() - 1)">Prev</button>
                  <span>Page {{ iPage() }}</span>
                  <button type="button" class="btn btn-xs btn-secondary" [disabled]="iPage() * profile()!.invoices.limit >= profile()!.invoices.total" (click)="changeIPage(iPage() + 1)">Next</button>
                </div>
              }
            }
          }

          @if (activeTab() === 'payments' && canViewFinancials()) {
            @if (!profile()!.payments?.items?.length) {
              <div class="empty-tab">No payment records found for this customer.</div>
            } @else {
              <div class="list-stack">
                @for (p of profile()!.payments.items; track p.id) {
                  <div class="record-card">
                    <div class="record-top">
                      <span class="doc-link">{{ p.payment_number || ('PAY-' + p.id) }}</span>
                      <span class="badge">{{ p.payment_mode }}</span>
                    </div>
                    <div class="record-sub">
                      {{ p.payment_date | date:'dd MMM yyyy' }} · Invoice: {{ p.invoice_number }}
                      @if (p.reference_number) { · Ref: {{ p.reference_number }} }
                      @if (p.recorded_by_name) { · By: {{ p.recorded_by_name }} }
                    </div>
                    <div class="record-bottom">
                      <strong>₹{{ p.amount | number:'1.2-2' }}</strong>
                      <div class="record-actions">
                        <button type="button" (click)="openPdf('/payments/' + p.id + '/receipt/pdf')" class="btn btn-xs btn-secondary">Receipt PDF</button>
                      </div>
                    </div>
                  </div>
                }
              </div>
              @if (profile()!.payments.total > profile()!.payments.limit) {
                <div class="pager">
                  <button type="button" class="btn btn-xs btn-secondary" [disabled]="pPage() <= 1" (click)="changePPage(pPage() - 1)">Prev</button>
                  <span>Page {{ pPage() }}</span>
                  <button type="button" class="btn btn-xs btn-secondary" [disabled]="pPage() * profile()!.payments.limit >= profile()!.payments.total" (click)="changePPage(pPage() + 1)">Next</button>
                </div>
              }
            }
          }

          @if (activeTab() === 'analytics' && canViewFinancials()) {
            <div class="kpi-grid">
              <div class="kpi-card">
                <div class="kpi-label">Total Quotation Value</div>
                <div class="kpi-val" [appCountUp]="profile()!.summary.total_quotation_value" countPrefix="₹" [countDecimals]="2">₹{{ profile()!.summary.total_quotation_value | number:'1.2-2' }}</div>
              </div>
              <div class="kpi-card">
                <div class="kpi-label">Total Invoiced Amount</div>
                <div class="kpi-val" [appCountUp]="profile()!.summary.total_invoiced_value || 0" countPrefix="₹" [countDecimals]="2">₹{{ (profile()!.summary.total_invoiced_value || 0) | number:'1.2-2' }}</div>
              </div>
              <div class="kpi-card kpi-success">
                <div class="kpi-label">Total Paid Amount</div>
                <div class="kpi-val" [appCountUp]="profile()!.summary.total_amount_received || 0" countPrefix="₹" [countDecimals]="2">₹{{ (profile()!.summary.total_amount_received || 0) | number:'1.2-2' }}</div>
              </div>
              <div class="kpi-card kpi-warn">
                <div class="kpi-label">Outstanding Receivables</div>
                <div class="kpi-val" [appCountUp]="profile()!.summary.total_outstanding_balance || 0" countPrefix="₹" [countDecimals]="2">₹{{ (profile()!.summary.total_outstanding_balance || 0) | number:'1.2-2' }}</div>
              </div>
              <div class="kpi-card kpi-danger">
                <div class="kpi-label">Overdue Receivables</div>
                <div class="kpi-val" [appCountUp]="profile()!.summary.overdue_receivables || 0" countPrefix="₹" [countDecimals]="2">₹{{ (profile()!.summary.overdue_receivables || 0) | number:'1.2-2' }}</div>
              </div>
              <div class="kpi-card">
                <div class="kpi-label">Quotation Conversion</div>
                <div class="kpi-val">{{ profile()!.summary.converted_quotations_count }} / {{ profile()!.summary.total_quotations }} ({{ profile()!.summary.conversion_rate }}%)</div>
              </div>
              <div class="kpi-card">
                <div class="kpi-label">Paid Invoices</div>
                <div class="kpi-val">{{ profile()!.summary.paid_invoices_count || 0 }}</div>
              </div>
              <div class="kpi-card">
                <div class="kpi-label">Unpaid / Partially Paid</div>
                <div class="kpi-val">{{ profile()!.summary.unpaid_invoices_count || 0 }} / {{ profile()!.summary.partially_paid_invoices_count || 0 }}</div>
              </div>
            </div>
          }
        </div>
      }
    </aside>
  `,
  styles: [`
    .profile-panel { display: flex; flex-direction: column; height: 100%; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; box-shadow: 0 10px 28px rgba(15, 23, 42, 0.08); }
    .panel-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; padding: 18px 20px; border-bottom: 1px solid #e2e8f0; background: #f8fafc; }
    .title-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .panel-title { margin: 0; font-size: 18px; font-weight: 700; color: #0f172a; }
    .status-pill { font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px; }
    .status-pill.active { background: #dcfce7; color: #166534; }
    .status-pill.inactive { background: #fee2e2; color: #991b1b; }
    .meta-row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
    .meta-chip { font-size: 11.5px; background: #e2e8f0; color: #334155; padding: 2px 8px; border-radius: 6px; font-weight: 600; }
    .contact-strip { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 8px; font-size: 12.5px; color: #475569; }
    .contact-strip i { color: #64748b; margin-right: 4px; }
    .header-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
    .btn-icon { width: 32px; height: 32px; border-radius: 8px; border: 1px solid #cbd5e1; background: #fff; color: #475569; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
    .panel-tabs { display: flex; gap: 4px; padding: 8px 16px 0; border-bottom: 1px solid #e2e8f0; background: #fff; overflow-x: auto; }
    .tab-btn { border: none; background: transparent; padding: 10px 12px; font-size: 13px; font-weight: 600; color: #64748b; cursor: pointer; border-bottom: 2px solid transparent; white-space: nowrap; }
    .tab-btn.active { color: #1d4ed8; border-bottom-color: #1d4ed8; }
    .panel-body { flex: 1; overflow-y: auto; padding: 18px 20px; }
    .panel-state { padding: 48px 20px; text-align: center; color: #64748b; display: flex; flex-direction: column; align-items: center; gap: 10px; }
    .panel-error { color: #dc2626; }
    .kpi-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .kpi-card { border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; background: #f8fafc; }
    .kpi-success { background: #f0fdf4; border-color: #bbf7d0; }
    .kpi-warn { background: #fffbeb; border-color: #fde68a; }
    .kpi-danger { background: #fef2f2; border-color: #fecaca; }
    .kpi-label { font-size: 11.5px; font-weight: 600; color: #64748b; margin-bottom: 4px; }
    .kpi-val { font-size: 17px; font-weight: 700; color: #0f172a; }
    .kpi-val-sm { display: flex; flex-wrap: wrap; gap: 6px; font-size: 12px; font-weight: 700; margin-top: 4px; }
    .tag-paid { color: #166534; } .tag-partial { color: #b45309; } .tag-overdue { color: #dc2626; }
    .detail-section { margin-bottom: 20px; }
    .detail-section h4 { margin: 0 0 10px; font-size: 13px; font-weight: 700; color: #334155; text-transform: uppercase; letter-spacing: 0.04em; }
    .detail-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 14px; }
    .detail-grid .full { grid-column: 1 / -1; }
    .lbl { display: block; font-size: 11.5px; color: #64748b; font-weight: 600; }
    .val { display: block; font-size: 13.5px; color: #0f172a; font-weight: 500; word-break: break-word; }
    .sub-block { margin-top: 10px; }
    .email-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
    .list-stack { display: flex; flex-direction: column; gap: 10px; }
    .record-card { border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; background: #fff; }
    .record-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .doc-link { font-weight: 700; color: #1d4ed8; text-decoration: none; font-size: 14px; }
    .badge { font-size: 11px; font-weight: 700; background: #f1f5f9; color: #334155; padding: 2px 8px; border-radius: 999px; }
    .record-sub { font-size: 12px; color: #64748b; margin-top: 4px; }
    .record-bottom { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-top: 10px; flex-wrap: wrap; }
    .record-actions { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .mini-link { font-size: 12px; font-weight: 600; color: #0f766e; text-decoration: none; }
    .muted { font-size: 12px; color: #64748b; }
    .btn-xs { padding: 4px 9px; font-size: 11.5px; border-radius: 6px; text-decoration: none; }
    .empty-tab { padding: 32px 16px; text-align: center; color: #64748b; font-size: 13.5px; }
    .pager { display: flex; justify-content: center; align-items: center; gap: 10px; margin-top: 14px; font-size: 12.5px; color: #475569; }
  `],
})
export class CustomerProfilePanelComponent implements OnChanges {
  @Input({ required: true }) customerId!: number;
  @Output() close = new EventEmitter<void>();
  @Output() editCustomer = new EventEmitter<any>();

  private api = inject(ApiService);
  private authService = inject(AuthService);
  private http = inject(HttpClient);
  private router = inject(Router);

  apiBase = '/api/v1';
  loading = signal(false);
  error = signal<string | null>(null);
  profile = signal<any | null>(null);
  activeTab = signal<ProfileTab>('overview');

  qPage = signal(1);
  iPage = signal(1);
  pPage = signal(1);

  canViewFinancials(): boolean {
    const role = this.authService.currentUser()?.role;
    return role === 'ADMIN' || role === 'ACCOUNTS';
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['customerId'] && this.customerId) {
      this.qPage.set(1);
      this.iPage.set(1);
      this.pPage.set(1);
      this.activeTab.set('overview');
      this.loadProfile();
    }
  }

  loadProfile(): void {
    if (!this.customerId) return;
    this.loading.set(true);
    this.error.set(null);
    this.api
      .getCustomerProfile(this.customerId, {
        qPage: this.qPage(),
        qLimit: 20,
        iPage: this.iPage(),
        iLimit: 20,
        pPage: this.pPage(),
        pLimit: 20,
      })
      .subscribe({
        next: (res) => {
          this.profile.set(res.data);
          this.loading.set(false);
        },
        error: (err) => {
          this.error.set(err?.error?.message || 'Failed to load customer profile.');
          this.loading.set(false);
        },
      });
  }

  changeQPage(page: number) {
    this.qPage.set(page);
    this.loadProfile();
  }

  changeIPage(page: number) {
    this.iPage.set(page);
    this.loadProfile();
  }

  changePPage(page: number) {
    this.pPage.set(page);
    this.loadProfile();
  }

  openPdf(path: string) {
    this.http.get(`${this.apiBase}${path}`, { responseType: 'blob' }).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
      },
      error: (err) => {
        alert(err?.error?.message || 'Failed to load PDF.');
      },
    });
  }

  convertQuotation(quotationId: number) {
    this.api.convertQuotationToInvoice(quotationId).subscribe({
      next: (res: any) => {
        const invId = res?.data?.id;
        if (invId) {
          this.router.navigate(['/invoices', invId]);
        } else {
          this.loadProfile();
        }
      },
      error: (err: any) => {
        alert(err?.error?.message || 'Could not convert quotation.');
      },
    });
  }
}
