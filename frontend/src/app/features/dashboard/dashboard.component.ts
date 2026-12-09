import { Component, OnInit, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { CountUpDirective } from '../../shared/directives/count-up.directive';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, CountUpDirective],
  template: `
    <div class="dashboard-page">
      <!-- Top Hero Header -->
      <div class="hero-section">
        <div class="hero-header-row">
          <div>
            <h1 class="hero-title">
              Commercial Operations <span class="gradient-text">& Revenue Engine</span>
            </h1>
            <p class="hero-subtitle">
              Real-time overview of quotations, invoices, conversions, collections, and GST registers.
            </p>
          </div>

          <div class="filter-pills-wrap">
            <div class="pill-segmented-control">
              <button
                (click)="setPeriod('all')"
                [class.active]="selectedPeriod() === 'all'"
                class="pill-tab-btn"
              >
                All Time
              </button>
              <button
                (click)="setPeriod('this_month')"
                [class.active]="selectedPeriod() === 'this_month'"
                class="pill-tab-btn"
              >
                This Month
              </button>
              <button
                (click)="setPeriod('last_month')"
                [class.active]="selectedPeriod() === 'last_month'"
                class="pill-tab-btn"
              >
                Last Month
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Key Metrics Row -->
      <div class="metrics-grid">
        <!-- Total Quotations -->
        <div class="metric-card card-blue">
          <div class="metric-top">
            <div class="metric-icon-wrap icon-blue">
              <i class="fa fa-file-lines"></i>
            </div>
            <span class="metric-trend-pill">Quotes</span>
          </div>
          <div class="metric-label">Total Quotations</div>
          <div class="metric-value" [appCountUp]="metrics()?.quotations?.total_count || 0">{{ metrics()?.quotations?.total_count || 0 }}</div>
          <div class="metric-footer">
            Pipeline: <strong>₹{{ (metrics()?.quotations?.total_value || 0) | number:'1.0-0' }}</strong>
          </div>
        </div>

        <!-- Quotation Conversion -->
        <div class="metric-card card-emerald">
          <div class="metric-top">
            <div class="metric-icon-wrap icon-emerald">
              <i class="fa fa-handshake"></i>
            </div>
            <span class="metric-trend-pill trend-emerald">
              <span class="live-dot"></span> Live Rate
            </span>
          </div>
          <div class="metric-label">Quotation Conversion</div>
          <div class="metric-value" [appCountUp]="metrics()?.quotations?.conversion_rate_percentage || 0" countSuffix="%">{{ metrics()?.quotations?.conversion_rate_percentage || 0 }}%</div>
          <div class="metric-footer">
            {{ metrics()?.quotations?.accepted_count || 0 }} Accepted / {{ metrics()?.quotations?.converted_count || 0 }} Converted
          </div>
        </div>

        <!-- Invoices Issued -->
        <div class="metric-card card-indigo">
          <div class="metric-top">
            <div class="metric-icon-wrap icon-indigo">
              <i class="fa fa-file-invoice-dollar"></i>
            </div>
            <span class="metric-trend-pill">Billing</span>
          </div>
          <div class="metric-label">Invoices Issued</div>
          <div class="metric-value" [appCountUp]="metrics()?.invoices?.total_invoices || 0">{{ metrics()?.invoices?.total_invoices || 0 }}</div>
          <div class="metric-footer">
            Invoiced: <strong>₹{{ (metrics()?.invoices?.total_invoiced || 0) | number:'1.0-0' }}</strong>
          </div>
        </div>

        <!-- Collections Received -->
        <div class="metric-card card-green">
          <div class="metric-top">
            <div class="metric-icon-wrap icon-green">
              <i class="fa fa-circle-check"></i>
            </div>
            <span class="metric-trend-pill trend-green">Realized</span>
          </div>
          <div class="metric-label">Collections Received</div>
          <div class="metric-value" [appCountUp]="metrics()?.invoices?.total_paid || 0" countPrefix="₹">₹{{ (metrics()?.invoices?.total_paid || 0) | number:'1.0-0' }}</div>
          <div class="metric-footer">
            Outstanding: <strong>₹{{ (metrics()?.invoices?.total_outstanding || 0) | number:'1.0-0' }}</strong>
          </div>
        </div>
      </div>

      <!-- Overdue Banner (Only shown if overdue invoices exist) -->
      @if ((metrics()?.invoices?.overdue_count || 0) > 0) {
        <div class="overdue-banner">
          <div class="overdue-left">
            <i class="fa fa-triangle-exclamation"></i>
            <span><strong>{{ metrics()?.invoices?.overdue_count }} Overdue Invoice(s):</strong> Total ₹{{ (metrics()?.invoices?.overdue_amount || 0) | number:'1.0-0' }} requires payment follow-up.</span>
          </div>
          <a routerLink="/invoices" class="btn-overdue-link">Review Invoices &rarr;</a>
        </div>
      }

      <!-- Total Receivables Ageing Card (Reference Image 6) -->
      <div class="card receivables-card">
        <div class="rec-header">
          <h2 class="card-title">Total Receivables</h2>
          <a routerLink="/invoices/new" class="rec-new-link"><i class="fa fa-plus-circle"></i> New</a>
        </div>
        <div class="rec-sub">
          Total Receivables <strong>₹{{ (metrics()?.receivables?.total_receivables || 0) | number:'1.2-2' }}</strong>
        </div>
        <div class="rec-bar">
          <div class="rec-bar-current" [style.width.%]="receivablesCurrentPct()"></div>
          <div class="rec-bar-overdue" [style.width.%]="100 - receivablesCurrentPct()"></div>
        </div>
        <div class="rec-buckets">
          <div class="rec-bucket">
            <div class="bucket-tag current">CURRENT</div>
            <div class="bucket-val">₹{{ (metrics()?.receivables?.current || 0) | number:'1.2-2' }}</div>
          </div>
          <div class="rec-bucket">
            <div class="bucket-tag overdue">OVERDUE</div>
            <div class="bucket-val">₹{{ (metrics()?.receivables?.overdue_1_15 || 0) | number:'1.2-2' }}</div>
            <div class="bucket-range">1-15 Days</div>
          </div>
          <div class="rec-bucket">
            <div class="bucket-tag spacer">&nbsp;</div>
            <div class="bucket-val">₹{{ (metrics()?.receivables?.overdue_16_30 || 0) | number:'1.2-2' }}</div>
            <div class="bucket-range">16-30 Days</div>
          </div>
          <div class="rec-bucket">
            <div class="bucket-tag spacer">&nbsp;</div>
            <div class="bucket-val">₹{{ (metrics()?.receivables?.overdue_31_45 || 0) | number:'1.2-2' }}</div>
            <div class="bucket-range">31-45 Days</div>
          </div>
          <div class="rec-bucket">
            <div class="bucket-tag spacer">&nbsp;</div>
            <div class="bucket-val">₹{{ (metrics()?.receivables?.above_45 || 0) | number:'1.2-2' }}</div>
            <div class="bucket-range">Above 45 days</div>
          </div>
        </div>
      </div>

      <!-- Sales and Expenses Monthly Chart Card (Reference Image 7) -->
      <div class="card sales-exp-card">
        <div class="se-header">
          <h2 class="card-title">Sales and Expenses</h2>
          <select [ngModel]="salesPeriod()" (ngModelChange)="setSalesPeriod($event)" class="se-period-select">
            <option value="this_fy">This Fiscal Year</option>
            <option value="prev_fy">Previous Fiscal Year</option>
            <option value="this_year">Calendar Year</option>
          </select>
        </div>

        <div class="se-body">
          <div class="se-chart-area">
            <div class="se-bars-grid">
              @for (m of (metrics()?.salesAndExpenses?.monthly || []); track m.month) {
                <div class="se-month-col" [title]="m.label + ' — Sales: ₹' + (m.sales | number:'1.0-0') + ', Receipts: ₹' + (m.receipts | number:'1.0-0') + ', Expenses: ₹' + (m.expenses | number:'1.0-0')">
                  <div class="se-bar-pair">
                    <div class="se-bar sales" [style.height.%]="barHeightPct(m.sales)"></div>
                    <div class="se-bar receipts" [style.height.%]="barHeightPct(m.receipts)"></div>
                    @if (m.expenses > 0) {
                      <div class="se-bar expenses" [style.height.%]="barHeightPct(m.expenses)"></div>
                    }
                  </div>
                  <div class="se-month-label">{{ m.label.split(' ')[0] }}</div>
                </div>
              }
            </div>
            <div class="se-legend">
              <span><i class="dot sales"></i> Sales</span>
              <span><i class="dot receipts"></i> Receipts</span>
              <span><i class="dot expenses"></i> Expenses</span>
            </div>
          </div>

          <div class="se-totals-col">
            <div class="se-total-item">
              <div class="se-total-label sales">Total Sales</div>
              <div class="se-total-val">₹{{ (metrics()?.salesAndExpenses?.total_sales || 0) | number:'1.2-2' }}</div>
            </div>
            <div class="se-total-item">
              <div class="se-total-label receipts">Total Receipts</div>
              <div class="se-total-val">₹{{ (metrics()?.salesAndExpenses?.total_receipts || 0) | number:'1.2-2' }}</div>
            </div>
            <div class="se-total-item">
              <div class="se-total-label expenses">Total Expenses</div>
              <div class="se-total-val">₹{{ (metrics()?.salesAndExpenses?.total_expenses || 0) | number:'1.2-2' }}</div>
            </div>
          </div>
        </div>
        <div class="se-footnote">* Sales value displayed is inclusive of tax.</div>
      </div>

      <!-- Single Unified Activity & Transactions List (Full-Width & Perfectly Aligned) -->
      <div class="card unified-activity-card">
        <div class="card-header unified-card-header">
          <div class="card-title-group">
            <h2 class="card-title">Recent Transactions & Documents</h2>
            <span class="card-sub-pill">Consolidated View</span>
          </div>

          <!-- Filter Switcher Tabs -->
          <div class="list-tabs-pills">
            <button
              type="button"
              class="tab-pill"
              [class.active]="activeTab() === 'ALL'"
              (click)="activeTab.set('ALL')"
            >
              All Documents ({{ (metrics()?.recentQuotations?.length || 0) + (metrics()?.recentInvoices?.length || 0) }})
            </button>
            <button
              type="button"
              class="tab-pill"
              [class.active]="activeTab() === 'QUOTATIONS'"
              (click)="activeTab.set('QUOTATIONS')"
            >
              Quotations ({{ metrics()?.recentQuotations?.length || 0 }})
            </button>
            <button
              type="button"
              class="tab-pill"
              [class.active]="activeTab() === 'INVOICES'"
              (click)="activeTab.set('INVOICES')"
            >
              Invoices ({{ metrics()?.recentInvoices?.length || 0 }})
            </button>
          </div>

          <div class="header-nav-actions">
            <a routerLink="/quotations" class="btn btn-secondary btn-sm" title="View all quotations">
              <i class="fa fa-file-contract"></i> All Quotes &rarr;
            </a>
            <a routerLink="/invoices" class="btn btn-secondary btn-sm" title="View all tax invoices">
              <i class="fa fa-file-invoice-dollar"></i> All Invoices &rarr;
            </a>
          </div>
        </div>

        <div class="table-responsive">
          <table class="data-table single-unified-table">
            <thead>
              <tr>
                <th class="col-docno">Doc. Number</th>
                <th class="col-type">Type</th>
                <th class="col-cust">Customer</th>
                <th class="col-date">Date</th>
                <th class="col-amount text-right">Amount</th>
                <th class="col-balance text-right">Balance Due</th>
                <th class="col-status text-center">Status</th>
                <th class="col-action text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              @for (item of unifiedList(); track item.type + '-' + item.id) {
                <tr class="table-row-hover">
                  <td class="col-docno">
                    <a [routerLink]="item.link" class="doc-code-link" title="Open document details">
                      {{ item.docNumber }}
                    </a>
                  </td>
                  <td class="col-type">
                    @if (item.type === 'QUOTATION') {
                      <span class="type-pill type-pill-quote">
                        <i class="fa fa-file-contract"></i> Quotation
                      </span>
                    } @else {
                      <span class="type-pill type-pill-inv">
                        <i class="fa fa-receipt"></i> Tax Invoice
                      </span>
                    }
                  </td>
                  <td class="col-cust">
                    <div class="customer-name-bold">{{ item.customerName }}</div>
                  </td>
                  <td class="col-date">
                    <span class="date-text">{{ item.date | date:'dd MMM yyyy' }}</span>
                  </td>
                  <td class="col-amount text-right">
                    <strong class="amount-val">₹{{ item.amount | number:'1.0-0' }}</strong>
                  </td>
                  <td class="col-balance text-right">
                    @if (item.balanceDue !== null && item.balanceDue !== undefined) {
                      <span
                        class="balance-badge"
                        [class.balance-due]="item.balanceDue > 0"
                        [class.balance-paid]="item.balanceDue === 0"
                      >
                        ₹{{ item.balanceDue | number:'1.0-0' }}
                      </span>
                    } @else {
                      <span class="dash-muted">&mdash;</span>
                    }
                  </td>
                  <td class="col-status text-center">
                    <span class="badge" [ngClass]="item.statusClass">
                      {{ item.status }}
                    </span>
                  </td>
                  <td class="col-action text-right">
                    <a
                      [routerLink]="item.link"
                      class="action-icon-btn"
                      [title]="item.type === 'QUOTATION' ? 'View Quotation Details' : 'View Invoice Details'"
                    >
                      <i class="fa fa-arrow-up-right-from-square"></i>
                    </a>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="8" class="text-center py-5 empty-table-cell">
                    <i class="fa fa-folder-open empty-icon"></i>
                    <p class="empty-text">No documents recorded yet in this view.</p>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .dashboard-page {
      max-width: 1440px;
      margin: 0 auto;
    }

    /* Hero Section */
    .hero-section {
      margin-bottom: 24px;
    }

    .hero-header-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      flex-wrap: wrap;
      gap: 18px;
    }

    .hero-title {
      font-size: clamp(20px, 2.5vw, 27px);
      font-weight: 800;
      color: #102750;
      letter-spacing: -0.025em;
      margin-bottom: 4px;
    }

    .gradient-text {
      background: linear-gradient(135deg, #164DAB 0%, #2368C9 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    .hero-subtitle {
      font-size: 13.5px;
      color: #526A8C;
      max-width: 650px;
    }

    /* Pill Segmented Controls */
    .filter-pills-wrap {
      display: flex;
      align-items: center;
    }

    .pill-segmented-control {
      display: inline-flex;
      flex-wrap: wrap;
      max-width: 100%;
      background: #FBFCFE;
      padding: 4px;
      border-radius: 16px;
      border: 1px solid #D4E1F3;
      box-shadow: 0 2px 8px rgba(16, 39, 80, 0.04);
      gap: 4px;
    }

    .pill-tab-btn {
      padding: 6px 16px;
      font-size: 12.5px;
      font-weight: 600;
      border: none;
      background: transparent;
      color: #526A8C;
      border-radius: var(--radius-pill);
      cursor: pointer;
      transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    }

    .pill-tab-btn:hover {
      color: #102750;
      background: #E7F0FD;
    }

    .pill-tab-btn.active {
      background: linear-gradient(135deg, #061A43 0%, #001441 100%);
      color: #ffffff;
      box-shadow: 0 2px 8px rgba(6, 26, 67, 0.25);
    }

    /* Showcase Card with Pale Ice-Blue Flowing Wave Backdrop */
    .showcase-card {
      background-color: #FBFCFE;
      background-image:
        linear-gradient(90deg, rgba(255, 255, 255, 0.94) 0%, rgba(247, 250, 255, 0.85) 45%, rgba(236, 243, 253, 0.2) 100%),
        url('/images/sedna-workflow-wave.svg');
      background-repeat: no-repeat, no-repeat;
      background-position: center center, right center;
      background-size: cover, cover;
      border: 1px solid #D4E1F3;
      border-radius: 20px;
      padding: 26px 30px;
      margin-bottom: 22px;
      display: block;
      box-shadow: 0 8px 26px -6px rgba(16, 39, 80, 0.06), 0 2px 8px -2px rgba(16, 39, 80, 0.02);
      position: relative;
      overflow: hidden;
      transition: all 0.25s ease;
    }

    .showcase-card:hover {
      box-shadow: 0 14px 36px -6px rgba(16, 39, 80, 0.1);
      border-color: #BBD0EC;
    }

    .showcase-wave-backdrop {
      position: absolute;
      inset: 0;
      background-image: url('/images/sedna-workflow-wave.png');
      background-repeat: no-repeat;
      background-position: right center;
      background-size: cover;
      opacity: 0.62;
      mask-image: linear-gradient(90deg, transparent 28%, rgba(0, 0, 0, 0.95) 68%);
      -webkit-mask-image: linear-gradient(90deg, transparent 28%, rgba(0, 0, 0, 0.95) 68%);
      pointer-events: none;
      z-index: 0;
    }

    .showcase-left {
      position: relative;
      z-index: 1;
    }

    .showcase-badge {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.8px;
      color: #0E6E55;
      background: #E2F5F0;
      border: 1px solid #BCE6DA;
      padding: 4px 12px;
      border-radius: var(--radius-pill);
      margin-bottom: 12px;
    }

    .showcase-title {
      font-size: 23px;
      font-weight: 800;
      color: #102750;
      letter-spacing: -0.02em;
      margin-bottom: 8px;
    }

    .showcase-desc {
      font-size: 13.5px;
      color: #526A8C;
      line-height: 1.6;
      margin-bottom: 20px;
      max-width: 680px;
    }

    .showcase-actions {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
    }

    /* Metrics Grid */
    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }

    @media (max-width: 1080px) {
      .metrics-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 14px;
      }
    }

    @media (max-width: 580px) {
      .metrics-grid {
        grid-template-columns: 1fr;
        gap: 12px;
      }
    }

    .metric-card {
      background: #FBFCFE;
      border: 1px solid #D4E1F3;
      border-radius: 16px;
      padding: 18px 20px;
      box-shadow: 0 4px 16px -4px rgba(16, 39, 80, 0.05);
      transition: all 0.22s cubic-bezier(0.16, 1, 0.3, 1);
      display: flex;
      flex-direction: column;
      min-width: 0;
      overflow: hidden;
    }

    .metric-card:hover {
      transform: translateY(-3px);
      box-shadow: 0 12px 28px -4px rgba(16, 39, 80, 0.09);
      border-color: #BBD0EC;
    }

    .metric-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
    }

    .metric-icon-wrap {
      width: 40px;
      height: 40px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 17px;
    }

    .icon-blue { background: #E7F0FD; color: #164DAB; }
    .icon-emerald { background: #E6F7F1; color: #13A879; }
    .icon-indigo { background: #EAEFFE; color: #2368C9; }
    .icon-green { background: #E6F7F1; color: #13A879; }
    .icon-rose { background: #FFF1F2; color: #E11D48; }

    .metric-trend-pill {
      font-size: 11px;
      font-weight: 700;
      color: #526A8C;
      background: #F0F5FF;
      border: 1px solid #D4E1F3;
      padding: 3px 10px;
      border-radius: var(--radius-pill);
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }

    .trend-emerald {
      background: #E6F7F1;
      border-color: #BFEAD9;
      color: #13A879;
    }
    .trend-green {
      background: #E6F7F1;
      border-color: #BFEAD9;
      color: #13A879;
    }
    .trend-rose {
      background: #FFF1F2;
      border-color: #FECDD3;
      color: #E11D48;
    }

    .metric-label {
      font-size: 11.5px;
      font-weight: 700;
      color: #526A8C;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 2px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .metric-value {
      font-size: 26px;
      font-weight: 800;
      color: #102750;
      font-family: 'Plus Jakarta Sans', sans-serif;
      letter-spacing: -0.02em;
      margin-bottom: 6px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .metric-footer {
      font-size: 11.5px;
      color: #526A8C;
      margin-top: auto;
      padding-top: 8px;
      border-top: 1px solid #E7F0FD;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .metric-footer strong {
      color: #102750;
    }

    .overdue-banner {
      background: #fff1f2;
      border: 1px solid #fecdd3;
      border-radius: 12px;
      padding: 12px 18px;
      margin-bottom: 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
      color: #9f1239;
      font-size: 13px;
    }

    .overdue-left {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .overdue-left i {
      font-size: 16px;
      color: #e11d48;
    }

    .btn-overdue-link {
      color: #e11d48;
      font-weight: 700;
      text-decoration: underline;
      font-size: 12.5px;
    }

    /* Single Unified Activity Card */
    .unified-activity-card {
      margin-top: 20px;
      border: 1px solid #D4E1F3;
      box-shadow: 0 6px 22px -6px rgba(16, 39, 80, 0.06);
      background: #FBFCFE;
      border-radius: 18px;
      overflow: hidden;
    }

    .unified-card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
      padding: 15px 20px;
      border-bottom: 1px solid #D4E1F3;
      background: #FBFCFE;
    }

    .card-title-group {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .card-sub-pill {
      font-size: 9.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      background: #E7F0FD;
      color: #164DAB;
      padding: 2px 8px;
      border-radius: var(--radius-pill);
    }

    .list-tabs-pills {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      max-width: 100%;
      gap: 3px;
      background: #F0F5FF;
      padding: 3px;
      border-radius: 16px;
      border: 1px solid #D4E1F3;
    }

    .tab-pill {
      border: none;
      background: transparent;
      padding: 5px 12px;
      border-radius: 20px;
      font-size: 11.5px;
      font-weight: 600;
      color: #526A8C;
      cursor: pointer;
      transition: all 0.22s cubic-bezier(0.16, 1, 0.3, 1);
      white-space: nowrap;
    }

    .tab-pill:hover {
      color: #102750;
      background: rgba(231, 240, 253, 0.6);
    }

    .tab-pill.active {
      background: linear-gradient(135deg, #061A43 0%, #001441 100%);
      color: #ffffff;
      box-shadow: 0 2px 8px rgba(6, 26, 67, 0.25);
    }

    .header-nav-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
    }

    @media (max-width: 640px) {
      .showcase-card {
        padding: 18px 16px;
        border-radius: 14px;
      }
      .showcase-title {
        font-size: 19px;
      }
      .unified-card-header {
        padding: 12px 14px;
      }
      .list-tabs-pills {
        width: 100%;
      }
      .tab-pill {
        flex: 1 1 auto;
        text-align: center;
      }
      .header-nav-actions {
        width: 100%;
      }
      .header-nav-actions .btn {
        flex: 1 1 120px;
      }
    }

    /* Table Column Widths & Perfect Alignment */
    .single-unified-table {
      width: 100%;
      min-width: 820px;
    }

    .single-unified-table th {
      padding: 12px 14px;
      white-space: nowrap;
      font-size: 11px;
      letter-spacing: 0.5px;
      background: #F0F5FF;
      color: #526A8C;
      border-bottom: 1px solid #D4E1F3;
    }

    .single-unified-table td {
      padding: 13px 14px;
      vertical-align: middle;
      white-space: nowrap;
      border-bottom: 1px solid #E7F0FD;
    }

    .table-row-hover:hover td {
      background: #F4F8FF !important;
    }

    .col-docno {
      min-width: 165px;
      white-space: nowrap;
    }

    .doc-code-link {
      font-family: 'JetBrains Mono', 'Consolas', monospace;
      font-size: 13px;
      font-weight: 700;
      color: #1e40af;
      text-decoration: none;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      padding: 4px 10px;
      border-radius: 6px;
      display: inline-block;
      white-space: nowrap;
      transition: all 0.2s ease;
    }

    .doc-code-link:hover {
      background: #1e40af;
      color: #ffffff;
      border-color: #1e40af;
      transform: translateY(-1px);
    }

    .col-type {
      min-width: 130px;
      white-space: nowrap;
    }

    .type-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 11px;
      font-weight: 700;
      padding: 3px 10px;
      border-radius: 20px;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      white-space: nowrap;
    }

    .type-pill-quote {
      background: #eff6ff;
      color: #1e40af;
      border: 1px solid #bfdbfe;
    }

    .type-pill-inv {
      background: #ecfdf5;
      color: #065f46;
      border: 1px solid #a7f3d0;
    }

    .col-cust {
      min-width: 140px;
      white-space: nowrap;
    }

    .customer-name-bold {
      font-weight: 700;
      color: #0f172a;
      font-size: 13.5px;
      white-space: nowrap;
    }

    .col-date {
      min-width: 115px;
      white-space: nowrap;
    }

    .date-text {
      color: #64748b;
      font-size: 13px;
      font-weight: 500;
      white-space: nowrap;
    }

    .col-amount {
      min-width: 120px;
      white-space: nowrap;
      text-align: right;
    }

    .amount-val {
      font-size: 14px;
      font-weight: 800;
      color: #0f172a;
      white-space: nowrap;
    }

    .col-balance {
      min-width: 120px;
      white-space: nowrap;
      text-align: right;
    }

    .balance-badge {
      display: inline-block;
      font-size: 12px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 4px;
      white-space: nowrap;
    }

    .balance-due {
      background: #fef2f2;
      color: #dc2626;
      border: 1px solid #fecaca;
    }

    .balance-paid {
      background: #f0fdf4;
      color: #16a34a;
      border: 1px solid #bbf7d0;
    }

    .dash-muted {
      color: #94a3b8;
      font-size: 14px;
    }

    .col-status {
      min-width: 130px;
      white-space: nowrap;
      text-align: center;
    }

    .col-action {
      min-width: 70px;
      text-align: right;
      white-space: nowrap;
    }

    .action-icon-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: rgba(241, 245, 249, 0.9);
      color: var(--text-secondary);
      transition: all 0.2s ease;
      font-size: 12px;
      border: 1px solid rgba(226, 232, 240, 0.8);
    }

    .action-icon-btn:hover {
      background: var(--primary-navy);
      color: #ffffff;
      transform: scale(1.1);
    }

    .empty-table-cell {
      padding: 50px 20px;
      color: #94a3b8;
    }

    .empty-icon {
      font-size: 38px;
      margin-bottom: 10px;
      opacity: 0.6;
    }

    .empty-text {
      font-size: 14px;
      color: #64748b;
    }

    /* Total Receivables Ageing */
    .receivables-card, .sales-exp-card {
      padding: 18px 22px;
      margin-bottom: 18px;
    }
    .rec-header, .se-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
    }
    .rec-new-link {
      font-size: 13px;
      font-weight: 600;
      color: #2563eb;
      text-decoration: none;
    }
    .rec-sub {
      font-size: 12.5px;
      color: #64748b;
      margin-bottom: 8px;
    }
    .rec-bar {
      display: flex;
      height: 10px;
      border-radius: 999px;
      overflow: hidden;
      background: #f1f5f9;
      margin-bottom: 16px;
    }
    .rec-bar-current { background: #38bdf8; }
    .rec-bar-overdue { background: #f97316; }
    .rec-buckets {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
      gap: 14px;
      border-top: 1px solid #f1f5f9;
      padding-top: 14px;
    }
    .bucket-tag { font-size: 11px; font-weight: 700; margin-bottom: 4px; }
    .bucket-tag.current { color: #0284c7; }
    .bucket-tag.overdue { color: #ea580c; }
    .bucket-val { font-size: 16px; font-weight: 700; color: #0f172a; }
    .bucket-range { font-size: 11px; color: #94a3b8; margin-top: 2px; }

    /* Sales and Expenses Chart */
    .se-period-select {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 5px 10px;
      font-size: 12.5px;
      background: #ffffff;
    }
    .se-body {
      display: grid;
      grid-template-columns: 1fr 210px;
      gap: 20px;
      align-items: center;
    }
    .se-bars-grid {
      display: grid;
      grid-template-columns: repeat(12, 1fr);
      gap: 8px;
      align-items: end;
      height: 180px;
      padding: 10px 6px 0;
      border-bottom: 1px solid #e2e8f0;
    }
    .se-month-col {
      display: flex;
      flex-direction: column;
      align-items: center;
      height: 100%;
      justify-content: flex-end;
    }
    .se-bar-pair {
      display: flex;
      align-items: flex-end;
      gap: 3px;
      height: 145px;
      width: 100%;
      justify-content: center;
    }
    .se-bar {
      width: 8px;
      border-radius: 3px 3px 0 0;
      min-height: 2px;
    }
    .se-bar.sales { background: #3b82f6; }
    .se-bar.receipts { background: #22c55e; }
    .se-bar.expenses { background: #ef4444; }
    .se-month-label {
      font-size: 10.5px;
      color: #64748b;
      margin-top: 6px;
    }
    .se-legend {
      display: flex;
      gap: 16px;
      margin-top: 10px;
      font-size: 12px;
      color: #475569;
    }
    .se-legend .dot {
      display: inline-block;
      width: 9px;
      height: 9px;
      border-radius: 50%;
      margin-right: 4px;
    }
    .se-legend .dot.sales { background: #3b82f6; }
    .se-legend .dot.receipts { background: #22c55e; }
    .se-legend .dot.expenses { background: #ef4444; }
    .se-totals-col {
      border-left: 1px solid #e2e8f0;
      padding-left: 18px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      text-align: right;
    }
    .se-total-label { font-size: 12px; font-weight: 600; }
    .se-total-label.sales { color: #2563eb; }
    .se-total-label.receipts { color: #16a34a; }
    .se-total-label.expenses { color: #dc2626; }
    .se-total-val { font-size: 16px; font-weight: 700; color: #0f172a; }
    .se-footnote { font-size: 11px; color: #94a3b8; margin-top: 10px; }
    @media (max-width: 820px) {
      .se-body { grid-template-columns: 1fr; }
      .se-totals-col { border-left: none; border-top: 1px solid #e2e8f0; padding-left: 0; padding-top: 12px; text-align: left; }
    }
  `],
})
export class DashboardComponent implements OnInit {
  private api = inject(ApiService);

  selectedPeriod = signal('all');
  salesPeriod = signal('this_fy');
  metrics = signal<any>(null);
  activeTab = signal<'ALL' | 'QUOTATIONS' | 'INVOICES'>('ALL');

  receivablesCurrentPct = computed(() => {
    const rec = this.metrics()?.receivables;
    const total = Number(rec?.total_receivables || 0);
    if (total <= 0) return 100;
    return Math.min(100, Math.max(0, Math.round((Number(rec?.current || 0) / total) * 100)));
  });

  maxMonthlyVal = computed(() => {
    const list = this.metrics()?.salesAndExpenses?.monthly || [];
    let max = 1;
    for (const m of list) {
      max = Math.max(max, Number(m.sales || 0), Number(m.receipts || 0), Number(m.expenses || 0));
    }
    return max;
  });

  barHeightPct(val: number): number {
    const max = this.maxMonthlyVal();
    if (!val || max <= 0) return 0;
    return Math.max(3, Math.round((Number(val) / max) * 100));
  }

  unifiedList = computed(() => {
    const quotes = (this.metrics()?.recentQuotations || []).map((q: any) => ({
      id: q.id,
      docNumber: q.quotation_number,
      type: 'QUOTATION' as const,
      customerName: q.customer_name,
      date: q.document_date,
      amount: q.grand_total,
      balanceDue: null,
      status: q.status,
      statusClass: 'badge-' + (q.status || '').toLowerCase(),
      link: ['/quotations', q.id],
      title: q.quotation_title,
    }));

    const invoices = (this.metrics()?.recentInvoices || []).map((inv: any) => ({
      id: inv.id,
      docNumber: inv.invoice_number,
      type: 'INVOICE' as const,
      customerName: inv.customer_name,
      date: inv.issue_date,
      amount: inv.grand_total,
      balanceDue: inv.balance_due,
      status: inv.payment_status || inv.status,
      statusClass: 'badge-' + (inv.payment_status || inv.status || '').toLowerCase().replace('_', '-'),
      link: ['/invoices', inv.id],
      title: null,
    }));

    const tab = this.activeTab();
    if (tab === 'QUOTATIONS') return quotes;
    if (tab === 'INVOICES') return invoices;

    // Combined and sorted by date or id descending
    const combined = [...quotes, ...invoices].sort((a, b) => {
      const dateA = new Date(a.date).getTime() || 0;
      const dateB = new Date(b.date).getTime() || 0;
      return dateB - dateA;
    });
    return combined;
  });

  ngOnInit() {
    this.loadMetrics();
  }

  setPeriod(period: string) {
    this.selectedPeriod.set(period);
    this.loadMetrics();
  }

  setSalesPeriod(sp: string) {
    this.salesPeriod.set(sp);
    this.loadMetrics();
  }

  loadMetrics() {
    const params: any = { salesPeriod: this.salesPeriod() };
    if (this.selectedPeriod() !== 'all') {
      params.period = this.selectedPeriod();
    }
    this.api.get<any>('/dashboard/metrics', params).subscribe({
      next: (res) => {
        if (res.success) {
          this.metrics.set(res.data);
        }
      },
    });
  }
}
