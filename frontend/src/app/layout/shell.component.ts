import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, NavigationEnd } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { AuthService } from '../core/services/auth.service';
import { Organization } from '../core/models';
import { LogoutTransitionService } from '../core/services/logout-transition.service';
import { OrgSwitchTransitionComponent } from './org-switch-transition.component';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, OrgSwitchTransitionComponent],
  template: `
    <app-org-switch-transition
      [visible]="orgAnimVisible()"
      [active]="orgAnimActive()"
      [fadingOut]="orgAnimFadingOut()"
      [fromOrg]="orgAnimFrom()"
      [toOrg]="orgAnimTo()"
    />
    <div class="app-outer-frame">
      <div class="app-layout" [class.sidebar-collapsed]="isCollapsed()">
        @if (mobileMenuOpen()) {
          <div class="mobile-drawer-backdrop" (click)="closeMobileMenu()"></div>
        }

        <!-- Floating Smooth Island Sidebar -->
        <aside class="sidebar-dock" [class.collapsed]="isCollapsed()" [class.mobile-open]="mobileMenuOpen()">
        
        <!-- Collapse / Expand Floating Handle -->
        <button 
          (click)="toggleCollapse()" 
          class="collapse-toggle-btn" 
          [title]="isCollapsed() ? 'Expand sidebar' : 'Collapse sidebar'"
        >
          <i class="fa" [ngClass]="isCollapsed() ? 'fa-chevron-right' : 'fa-chevron-left'"></i>
        </button>

        <!-- Sidebar Brand Header -->
        <div class="dock-header">
          <div class="brand-container">
            <div class="logo-mark-wrap">
              <img src="/images/sedna-logo.png" alt="Sedna" class="brand-logo-img" />
            </div>
            @if (!isCollapsed()) {
              <div class="brand-meta">
                <span class="brand-title">SEDNA</span>
                <span class="brand-tag">#SUSTAIN #SUCCEED</span>
              </div>
            }
            <button
              type="button"
              class="mobile-drawer-close"
              (click)="closeMobileMenu()"
              aria-label="Close navigation menu"
            >
              <i class="fa fa-xmark"></i>
            </button>
          </div>
        </div>

        <!-- Sleek Search Capsule -->
        <div class="dock-search">
          @if (!isCollapsed()) {
            <div class="search-capsule">
              <i class="fa fa-search search-icon"></i>
              <input 
                type="text" 
                [(ngModel)]="searchQuery" 
                placeholder="Search..." 
                class="search-input"
                (keydown.enter)="onSearchEnter()"
              />
              <span class="shortcut-pill">⌘S</span>
            </div>
          } @else {
            <button class="search-mini-btn" (click)="toggleCollapse()" title="Search">
              <i class="fa fa-search"></i>
            </button>
          }
        </div>

        <!-- Navigation Scrollable Area -->
        <nav class="dock-nav">
          <!-- MAIN WORKFLOWS -->
          <div class="nav-section-label" [class.hidden]="isCollapsed()">MAIN</div>

          <!-- Dashboard -->
          <a routerLink="/dashboard" routerLinkActive="active" [routerLinkActiveOptions]="{exact: true}" class="nav-item">
            <div class="nav-icon-box"><i class="fa fa-shapes"></i></div>
            @if (!isCollapsed()) {
              <span class="nav-label">Dashboard</span>
            }
            @if (isCollapsed()) {
              <div class="collapsed-flyout">
                <div class="flyout-title">Dashboard</div>
                <div class="flyout-sub">Overview &amp; Metrics</div>
              </div>
            }
          </a>

          <!-- Direct Workflow Links -->
          <a routerLink="/quotations" routerLinkActive="active" class="nav-item">
            <div class="nav-icon-box">
              <i class="fa fa-file-lines"></i>
            </div>
            @if (!isCollapsed()) {
              <span class="nav-label">Quotations</span>
              <span class="badge-pill">Q-508</span>
            }
            @if (isCollapsed()) {
              <div class="collapsed-flyout">
                <div class="flyout-title">Quotations Register</div>
                <div class="flyout-sub">Package & Custom Quotes</div>
              </div>
            }
          </a>

          @if (auth.currentUser()?.role !== 'SALES') {
            <a routerLink="/invoices" routerLinkActive="active" class="nav-item">
              <div class="nav-icon-box">
                <i class="fa fa-file-invoice-dollar"></i>
              </div>
              @if (!isCollapsed()) {
                <span class="nav-label">Invoices</span>
                <span class="live-dot-mini"></span>
              }
              @if (isCollapsed()) {
                <div class="collapsed-flyout">
                  <div class="flyout-title">Tax Invoices</div>
                  <div class="flyout-sub">GST Statutory Billing</div>
                </div>
              }
            </a>
          }

          <a routerLink="/customers" routerLinkActive="active" class="nav-item">
            <div class="nav-icon-box">
              <i class="fa fa-users"></i>
            </div>
            @if (!isCollapsed()) {
              <span class="nav-label">Customers</span>
            }
            @if (isCollapsed()) {
              <div class="collapsed-flyout">
                <div class="flyout-title">Customers Directory</div>
              </div>
            }
          </a>

          <a routerLink="/catalog" routerLinkActive="active" class="nav-item">
            <div class="nav-icon-box">
              <i class="fa fa-cubes"></i>
            </div>
            @if (!isCollapsed()) {
              <span class="nav-label">Packages & Catalog</span>
            }
            @if (isCollapsed()) {
              <div class="collapsed-flyout">
                <div class="flyout-title">Packages & Catalog</div>
              </div>
            }
          </a>

          @if (auth.currentUser()?.role !== 'SALES') {
            <a routerLink="/payments" routerLinkActive="active" class="nav-item">
              <div class="nav-icon-box">
                <i class="fa fa-credit-card"></i>
              </div>
              @if (!isCollapsed()) {
                <span class="nav-label">Payment Ledger</span>
              }
              @if (isCollapsed()) {
                <div class="collapsed-flyout">
                  <div class="flyout-title">Payment Ledger</div>
                </div>
              }
            </a>
          }

          <a routerLink="/expenses" routerLinkActive="active" class="nav-item">
            <div class="nav-icon-box">
              <i class="fa fa-wallet"></i>
            </div>
            @if (!isCollapsed()) {
              <span class="nav-label">Expenses</span>
            }
            @if (isCollapsed()) {
              <div class="collapsed-flyout">
                <div class="flyout-title">Expenses</div>
              </div>
            }
          </a>

          <!-- ADMINISTRATION -->
          <div class="nav-section-label" [class.hidden]="isCollapsed()">ADMINISTRATION</div>

          <a routerLink="/reports" routerLinkActive="active" class="nav-item">
            <div class="nav-icon-box">
              <i class="fa fa-chart-line"></i>
            </div>
            @if (!isCollapsed()) {
              <span class="nav-label">Reports & GST</span>
            }
            @if (isCollapsed()) {
              <div class="collapsed-flyout">
                <div class="flyout-title">Reports & GST Registers</div>
              </div>
            }
          </a>

          <a routerLink="/company-profile" routerLinkActive="active" class="nav-item">
            <div class="nav-icon-box">
              <i class="fa fa-building"></i>
            </div>
            @if (!isCollapsed()) {
              <span class="nav-label">Company Profile</span>
            }
            @if (isCollapsed()) {
              <div class="collapsed-flyout">
                <div class="flyout-title">Company Profile & Bank</div>
              </div>
            }
          </a>

          @if (auth.isAdmin()) {
            <a routerLink="/users" routerLinkActive="active" class="nav-item">
              <div class="nav-icon-box">
                <i class="fa fa-user-shield"></i>
              </div>
              @if (!isCollapsed()) {
                <span class="nav-label">User Management</span>
              }
              @if (isCollapsed()) {
                <div class="collapsed-flyout">
                  <div class="flyout-title">User Management</div>
                </div>
              }
            </a>
          }
        </nav>

        <!-- Bottom User Profile Card -->
        <div class="dock-footer">
          <div class="profile-capsule" [class.compact]="isCollapsed()">
            <div class="avatar-wrap">
              <div class="avatar-ring">
                <i class="fa fa-user"></i>
              </div>
              <span class="status-live-dot"></span>
            </div>
            @if (!isCollapsed()) {
              <div class="profile-info">
                <div class="profile-name">{{ auth.currentUser()?.name || 'Ashish Yadav' }}</div>
                <div class="profile-role">{{ auth.currentUser()?.role || 'Administrator' }}</div>
              </div>
              <button (click)="logout($event)" [disabled]="logoutTransition.isActive()" class="btn-signout" title="Sign Out">
                <i class="fa fa-arrow-right-from-bracket"></i>
              </button>
            }
          </div>
        </div>
      </aside>

      <!-- Main Content Area -->
      <div class="main-viewport">
        <!-- Horizontal Wave Header Banner -->
        <header class="topbar-glass">
          <div class="topbar-left">
            <button 
              (click)="toggleMobileMenu()" 
              class="topbar-menu-toggle"
              title="Open navigation menu"
              aria-label="Open navigation menu"
            >
              <i class="fa fa-bars-staggered"></i>
            </button>
            <span class="live-pill header-info-pill">
              <span class="live-dot"></span>
              <span>sednainfosystems.com</span>
            </span>
            <span class="topbar-pill-subtle header-info-pill">
              <i class="fa fa-shield-halved" [style.color]="auth.activeOrganization()?.is_gst_registered !== false ? '#13A879' : '#64748b'"></i>
              <span>{{ auth.activeOrganization()?.is_gst_registered === false ? 'Non-GST Account' : 'GSTIN: 27ABWPN8632L1ZP' }}</span>
            </span>
          </div>

          <div class="topbar-right">
            <!-- Organization Switcher Dropdown -->
            <div class="org-switcher-wrap">
              <button
                type="button"
                class="org-trigger-btn"
                [class.open]="orgDropdownOpen()"
                (click)="toggleOrgDropdown($event)"
                [disabled]="switchingOrg()"
              >
                <span class="org-trigger-name">{{ auth.activeOrganization()?.name || 'Sedna Infosystems' }}</span>
                <i class="fa fa-chevron-down org-caret"></i>
              </button>

              <div
                class="org-dropdown-panel"
                [class.open]="orgDropdownOpen()"
                [attr.aria-hidden]="!orgDropdownOpen()"
                (click)="$event.stopPropagation()"
              >
                <div class="org-panel-header">
                  <span class="org-panel-title">Organizations</span>
                  <button type="button" class="org-close-btn" (click)="orgDropdownOpen.set(false)">&times;</button>
                </div>
                <div class="org-panel-sub">MY ORGANIZATIONS</div>
                <div class="org-list">
                  @for (org of auth.organizations(); track org.id) {
                    <button
                      type="button"
                      class="org-option-row"
                      [class.active]="org.id === auth.activeOrganization()?.id"
                      [style.--idx]="$index"
                      (click)="selectOrganization(org.id)"
                    >
                      <div class="org-logo-badge" [class.non-gst]="!org.is_gst_registered">
                        {{ org.is_gst_registered ? 'SI' : 'ST' }}
                      </div>
                      <div class="org-option-meta">
                        <div class="org-option-name">{{ org.name }}</div>
                        <div class="org-option-id">
                          Organization ID: {{ org.external_org_id }}
                          <span class="org-type-tag">{{ org.is_gst_registered ? 'GST Account' : 'Non-GST Account' }}</span>
                        </div>
                      </div>
                      @if (org.id === auth.activeOrganization()?.id) {
                        <span class="org-active-check"><i class="fa fa-check"></i></span>
                      }
                    </button>
                  }
                </div>
              </div>
            </div>

            <a
              routerLink="/quotations/new"
              class="btn header-btn-light btn-sm header-prism-btn"
              (mousemove)="onHeaderBtnMove($event)"
              (mouseleave)="onHeaderBtnLeave($event)"
            >
              <span class="hb-edge-aura" aria-hidden="true"></span>
              <span class="hb-rim-glow" aria-hidden="true"></span>
              <span class="hb-content"><i class="fa fa-plus"></i> New Quotation</span>
            </a>
            @if (auth.currentUser()?.role !== 'SALES') {
              <a
                routerLink="/invoices/new"
                class="btn header-btn-navy btn-sm header-prism-btn"
                (mousemove)="onHeaderBtnMove($event)"
                (mouseleave)="onHeaderBtnLeave($event)"
              >
                <span class="hb-edge-aura" aria-hidden="true"></span>
                <span class="hb-rim-glow" aria-hidden="true"></span>
                <span class="hb-content"><i class="fa fa-receipt"></i> New Tax Invoice</span>
              </a>
            }
          </div>
        </header>

        <!-- Scrollable Page Canvas -->
        <main class="page-canvas">
          <router-outlet></router-outlet>
        </main>
      </div>
      </div>
    </div>
  `,
  styles: [`
    .app-outer-frame {
      min-height: 100vh;
      background: linear-gradient(135deg, #061A43 0%, #132A56 50%, #061A43 100%);
      padding: 8px;
      box-sizing: border-box;
    }

    .app-layout {
      display: flex;
      min-height: calc(100vh - 16px);
      background: #ECF3FD;
      border-radius: 22px;
      padding: 14px 16px 14px 14px;
      gap: 16px;
      box-sizing: border-box;
      box-shadow: 0 24px 60px rgba(0, 10, 32, 0.45);
      transition: all 0.35s cubic-bezier(0.2, 0.8, 0.2, 1);
    }

    /* Floating Island Sidebar Dock */
    .sidebar-dock {
      width: 248px;
      height: calc(100vh - 44px);
      background: linear-gradient(180deg, #FAFCFF 0%, #F0F5FF 100%);
      border: 1px solid #D4E1F3;
      border-radius: 20px;
      box-shadow: 
        0 10px 30px -6px rgba(16, 39, 80, 0.08),
        0 2px 8px -2px rgba(16, 39, 80, 0.03);
      display: flex;
      flex-direction: column;
      position: sticky;
      top: 14px;
      flex-shrink: 0;
      z-index: 50;
      transition: width 0.35s cubic-bezier(0.2, 0.8, 0.2, 1), padding 0.35s ease;
      box-sizing: border-box;
    }

    .sidebar-dock.collapsed {
      width: 76px;
    }

    /* Royal Blue Collapse Handle on the Border */
    .collapse-toggle-btn {
      position: absolute;
      top: 26px;
      right: -13px;
      width: 26px;
      height: 26px;
      border-radius: 50%;
      background: linear-gradient(135deg, #2368C9 0%, #164DAB 100%);
      border: 2px solid #ffffff;
      box-shadow: 0 4px 10px rgba(22, 77, 171, 0.35);
      color: #ffffff;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 10px;
      z-index: 60;
      transition: all 0.22s cubic-bezier(0.16, 1, 0.3, 1);
    }

    .collapse-toggle-btn:hover {
      background: #061A43;
      color: #ffffff;
      transform: scale(1.12);
    }

    /* Header */
    .dock-header {
      padding: 18px 16px 14px 16px;
      border-bottom: 1px solid #E2ECF9;
    }

    .brand-container {
      display: flex;
      align-items: center;
      gap: 11px;
      overflow: hidden;
    }

    .logo-mark-wrap {
      width: 40px;
      height: 40px;
      border-radius: 11px;
      background: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      border: 1px solid #D4E1F3;
      box-shadow: 0 2px 8px rgba(16, 39, 80, 0.06);
    }

    .brand-logo-img {
      max-width: 32px;
      max-height: 32px;
      object-fit: contain;
    }

    .brand-meta {
      display: flex;
      flex-direction: column;
      overflow: hidden;
      white-space: nowrap;
    }

    .brand-title {
      font-size: 15px;
      font-weight: 800;
      letter-spacing: 0.4px;
      color: #102750;
      font-family: 'Plus Jakarta Sans', sans-serif;
    }

    .brand-tag {
      font-size: 8.5px;
      font-weight: 700;
      color: #F2A900;
      letter-spacing: 0.9px;
    }

    /* Search Capsule */
    .dock-search {
      padding: 12px 12px 6px 12px;
    }

    .search-capsule {
      display: flex;
      align-items: center;
      background: #E7F0FD;
      border: 1px solid #D4E1F3;
      border-radius: 10px;
      padding: 6px 10px;
      gap: 8px;
      transition: all 0.2s ease;
    }

    .search-capsule:focus-within {
      background: #ffffff;
      border-color: #2368C9;
      box-shadow: 0 0 0 3px rgba(35, 104, 201, 0.12);
    }

    .search-icon {
      font-size: 12px;
      color: #526A8C;
    }

    .search-input {
      border: none;
      background: transparent;
      outline: none;
      font-size: 12.5px;
      color: #102750;
      width: 100%;
      font-family: inherit;
    }

    .search-input::placeholder {
      color: #8294AE;
    }

    .shortcut-pill {
      font-size: 10px;
      font-weight: 700;
      color: #526A8C;
      background: #ffffff;
      border: 1px solid #D4E1F3;
      padding: 1px 5px;
      border-radius: 6px;
      flex-shrink: 0;
    }

    .search-mini-btn {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      border: 1px solid rgba(226, 232, 240, 0.9);
      background: rgba(248, 250, 252, 0.9);
      color: #64748b;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto;
      transition: all 0.2s ease;
    }

    .search-mini-btn:hover {
      background: #0d2238;
      color: #ffffff;
    }

    /* Scrollable Navigation */
    .dock-nav {
      flex: 1;
      overflow-y: auto;
      overflow-x: hidden;
      padding: 10px 10px;
    }

    .nav-section-label {
      font-size: 10px;
      font-weight: 800;
      color: #8294AE;
      letter-spacing: 0.9px;
      padding: 12px 10px 6px 10px;
      text-transform: uppercase;
      transition: opacity 0.2s ease;
    }

    .nav-section-label.hidden {
      display: none;
    }

    /* Nav Item Base */
    .nav-item, .nav-item-parent {
      display: flex;
      align-items: center;
      gap: 11px;
      padding: 9px 12px;
      border-radius: 12px;
      color: #102750;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      text-decoration: none;
      transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
      margin-bottom: 2px;
      position: relative;
    }

    .nav-item:hover, .nav-item-parent:hover {
      background: #E7F0FD;
      color: #164DAB;
      transform: translateX(2px);
    }

    .nav-item.active, .nav-item-parent.active {
      background: linear-gradient(135deg, #061A43 0%, #001441 100%);
      color: #ffffff;
      box-shadow: 0 5px 14px rgba(6, 26, 67, 0.24);
      transform: none;
    }

    .nav-item.active .nav-icon-box,
    .nav-item-parent.active .nav-icon-box {
      color: #ffffff;
    }

    .nav-icon-box {
      width: 22px;
      height: 22px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 13.5px;
      color: #164DAB;
      flex-shrink: 0;
      transition: color 0.2s ease;
    }

    .nav-label {
      flex: 1;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .chevron-tree {
      font-size: 10px;
      color: inherit;
      opacity: 0.8;
    }

    .badge-pill {
      background: #E7F0FD;
      color: #164DAB;
      font-size: 9.5px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 9999px;
      border: 1px solid #D4E1F3;
    }

    .nav-item.active .badge-pill {
      background: rgba(255, 255, 255, 0.18);
      color: #ffffff;
      border-color: rgba(255, 255, 255, 0.28);
    }

    .live-dot-mini {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #2368C9;
      box-shadow: 0 0 6px rgba(35, 104, 201, 0.6);
    }

    /* Submenu Tree with Smooth Branch Lines */
    .tree-sub-list {
      position: relative;
      margin-left: 20px;
      padding-left: 14px;
      margin-top: 4px;
      margin-bottom: 6px;
    }

    .tree-item {
      display: flex;
      align-items: center;
      padding: 6px 12px;
      font-size: 12.5px;
      font-weight: 500;
      color: #526A8C;
      text-decoration: none;
      border-radius: 9px;
      position: relative;
      transition: all 0.18s ease;
      margin-bottom: 2px;
    }

    .tree-item::before {
      content: '';
      position: absolute;
      left: -12px;
      top: 50%;
      width: 10px;
      height: 1px;
      background: #D4E1F3;
    }

    .tree-item::after {
      content: '';
      position: absolute;
      left: -12px;
      top: -6px;
      width: 1px;
      height: calc(50% + 6px);
      background: #D4E1F3;
    }

    .tree-item:first-child::after {
      top: -2px;
      height: calc(50% + 2px);
    }

    .tree-item:hover {
      background: #E7F0FD;
      color: #164DAB;
      transform: translateX(2px);
    }

    .tree-item.tree-active {
      background: #E7F0FD;
      color: #164DAB;
      font-weight: 700;
    }

    .tree-item.tree-active::before {
      background: #2368C9;
    }

    /* Collapsed Flyout on Hover (As in video right panel) */
    .sidebar-dock.collapsed .nav-item:hover .collapsed-flyout,
    .sidebar-dock.collapsed .nav-item-parent:hover .collapsed-flyout {
      opacity: 1;
      pointer-events: auto;
      transform: translateY(-50%) translateX(0);
    }

    .collapsed-flyout {
      position: absolute;
      left: calc(100% + 12px);
      top: 50%;
      transform: translateY(-50%) translateX(-6px);
      background: #ffffff;
      border: 1px solid rgba(226, 232, 240, 0.95);
      border-radius: 16px;
      box-shadow: 0 12px 30px -4px rgba(15, 23, 42, 0.12);
      padding: 10px 14px;
      white-space: nowrap;
      pointer-events: none;
      opacity: 0;
      transition: all 0.22s cubic-bezier(0.16, 1, 0.3, 1);
      z-index: 100;
      min-width: 140px;
    }

    .flyout-title {
      font-size: 12.5px;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 4px;
    }

    .flyout-sub {
      font-size: 11px;
      color: #64748b;
    }

    .flyout-link {
      display: block;
      font-size: 12px;
      color: #475569;
      padding: 4px 6px;
      border-radius: 6px;
      text-decoration: none;
      transition: all 0.15s ease;
    }

    .flyout-link:hover {
      background: #f1f5f9;
      color: #0f172a;
    }

    /* Dock Footer */
    .dock-footer {
      padding: 10px 12px 14px 12px;
      border-top: 1px solid #E2ECF9;
    }

    .profile-capsule {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 10px;
      border-radius: 14px;
      background: #E7F0FD;
      border: 1px solid #D4E1F3;
      transition: all 0.2s ease;
    }

    .profile-capsule.compact {
      padding: 6px;
      justify-content: center;
      background: transparent;
      border: none;
    }

    .avatar-wrap {
      position: relative;
      flex-shrink: 0;
    }

    .avatar-ring {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      background: linear-gradient(135deg, #061A43 0%, #164DAB 100%);
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 13px;
      box-shadow: 0 2px 6px rgba(6, 26, 67, 0.22);
    }

    .status-live-dot {
      position: absolute;
      bottom: -1px;
      right: -1px;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #13A879;
      border: 2px solid #ffffff;
    }

    .profile-info {
      flex: 1;
      overflow: hidden;
      white-space: nowrap;
    }

    .profile-name {
      font-size: 12.5px;
      font-weight: 700;
      color: #102750;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .profile-role {
      font-size: 10px;
      font-weight: 700;
      color: #526A8C;
    }

    .btn-signout {
      border: none;
      background: transparent;
      color: #526A8C;
      cursor: pointer;
      font-size: 13px;
      padding: 4px;
      border-radius: 6px;
      transition: all 0.15s ease;
    }

    .btn-signout:hover {
      color: #ef4444;
      background: #fef2f2;
    }

    /* Main Viewport & Canvas */
    .main-viewport {
      flex: 1;
      display: flex;
      flex-direction: column;
      overflow-x: hidden;
      min-width: 0;
    }

    /* Horizontal Topbar with Sedna Wave Artwork */
    .topbar-glass {
      min-height: 60px;
      background-color: #001441;
      background-image:
        linear-gradient(90deg, rgba(0, 20, 65, 0.35) 0%, rgba(6, 26, 67, 0.14) 55%, rgba(0, 20, 65, 0.22) 100%),
        url('/images/sedna-header-wave-bg.png');
      background-repeat: no-repeat, no-repeat;
      background-position: center center, center 56%;
      background-size: cover, cover;
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 18px;
      margin-bottom: 18px;
      box-shadow: 0 8px 24px -6px rgba(0, 20, 65, 0.28);
      gap: 12px;
      flex-wrap: wrap;
    }

    .topbar-left {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    .mobile-drawer-backdrop {
      display: none;
    }

    .mobile-drawer-close {
      display: none;
      margin-left: auto;
      width: 32px;
      height: 32px;
      border-radius: 8px;
      border: 1px solid #D4E1F3;
      background: #ffffff;
      color: #102750;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      font-size: 14px;
      flex-shrink: 0;
    }

    .topbar-menu-toggle {
      border: 1px solid rgba(255, 255, 255, 0.25);
      background: rgba(255, 255, 255, 0.14);
      color: #ffffff;
      font-size: 15px;
      cursor: pointer;
      width: 38px;
      height: 38px;
      border-radius: 10px;
      display: none;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .topbar-menu-toggle:hover {
      background: rgba(255, 255, 255, 0.24);
    }

    @media (max-width: 1024px) {
      .collapse-toggle-btn {
        display: none;
      }
      .topbar-menu-toggle {
        display: inline-flex;
      }
      .mobile-drawer-close {
        display: inline-flex;
      }
      .mobile-drawer-backdrop {
        display: block;
        position: fixed;
        inset: 0;
        background: rgba(6, 26, 67, 0.55);
        backdrop-filter: blur(4px);
        z-index: 1150;
      }
      .sidebar-dock {
        position: fixed;
        left: 10px;
        top: 10px;
        bottom: 10px;
        width: min(285px, calc(100vw - 44px));
        height: auto;
        max-height: calc(100dvh - 20px);
        z-index: 1200;
        transform: translateX(calc(-100% - 28px));
        transition: transform 0.26s cubic-bezier(0.16, 1, 0.3, 1);
        overflow-y: auto;
      }
      .sidebar-dock.mobile-open {
        transform: translateX(0);
      }
    }

    @media (max-width: 768px) {
      .app-outer-frame {
        padding: 4px;
      }
      .app-layout {
        border-radius: 14px;
        padding: 10px;
        gap: 10px;
        min-height: calc(100dvh - 8px);
      }
      .topbar-glass {
        padding: 10px 12px;
        border-radius: 14px;
        margin-bottom: 14px;
      }
      .topbar-left {
        gap: 8px;
        flex: 1 1 auto;
        min-width: 0;
      }
      .header-info-pill,
      .topbar-pill-subtle {
        font-size: 11px;
        padding: 4px 10px;
        max-width: 100%;
      }
      .topbar-right {
        width: 100%;
        flex-wrap: wrap;
        gap: 8px;
      }
      .topbar-right .header-prism-btn {
        flex: 1 1 140px;
        justify-content: center;
      }
    }

    @media (max-width: 480px) {
      .app-outer-frame {
        padding: 0;
      }
      .app-layout {
        border-radius: 0;
        padding: 8px;
        min-height: 100dvh;
      }
      .topbar-glass {
        padding: 8px 10px;
        border-radius: 12px;
      }
      .topbar-right .header-prism-btn {
        padding: 7px 10px;
        font-size: 12px;
      }
    }

    .header-info-pill {
      background: rgba(255, 255, 255, 0.95) !important;
      border: 1px solid rgba(255, 255, 255, 0.7) !important;
      color: #102750 !important;
      box-shadow: 0 2px 8px rgba(0, 10, 30, 0.15);
    }

    .topbar-pill-subtle {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      font-weight: 600;
      color: #102750;
      background: rgba(255, 255, 255, 0.95);
      padding: 5px 13px;
      border-radius: 9999px;
      border: 1px solid #D4E1F3;
    }

    .topbar-right {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .header-prism-btn {
      position: relative;
      isolation: isolate;
      border-radius: 9999px;
      --mx: 50%;
      --my: 50%;
      transition: transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.25s ease, border-color 0.25s ease, background 0.25s ease, color 0.2s ease;
    }

    .header-prism-btn .hb-content {
      position: relative;
      z-index: 2;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    /* Outer soft chromatic halo (visible only on hover) */
    .header-prism-btn::before {
      content: '';
      position: absolute;
      inset: -3px;
      border-radius: inherit;
      background:
        radial-gradient(64px 44px at var(--mx) var(--my), rgba(56, 189, 248, 0.95), rgba(37, 99, 235, 0.78) 42%, rgba(168, 85, 247, 0.55) 75%, transparent 100%),
        linear-gradient(115deg, #22d3ee, #3b82f6, #a855f7, #f59e0b, #22d3ee);
      filter: blur(9px);
      opacity: 0;
      z-index: -1;
      pointer-events: none;
      transition: opacity 0.25s ease;
    }

    .header-prism-btn:hover::before {
      opacity: 0.9;
    }

    /* Clipped inner prism bleed hugging the curved edges */
    .hb-edge-aura {
      position: absolute;
      inset: -1px;
      border-radius: inherit;
      overflow: hidden;
      pointer-events: none;
      z-index: 1;
      opacity: 0;
      transition: opacity 0.24s ease;
    }

    .header-prism-btn:hover .hb-edge-aura {
      opacity: 1;
    }

    /* Crisp 1.5px cursor-reactive rainbow rim border on hover */
    .hb-rim-glow {
      position: absolute;
      inset: -1px;
      border-radius: inherit;
      padding: 1.5px;
      pointer-events: none;
      z-index: 1;
      opacity: 0;
      transition: opacity 0.24s ease;
      background:
        radial-gradient(84px 54px at var(--mx) var(--my), #a5f3fc 0%, #38bdf8 28%, #6366f1 56%, rgba(192, 132, 252, 0.75) 78%, rgba(251, 146, 60, 0.55) 100%);
      -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
      -webkit-mask-composite: xor;
      mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
      mask-composite: exclude;
    }

    .header-prism-btn:hover .hb-rim-glow {
      opacity: 1;
    }

    .header-btn-light {
      background: #ffffff;
      color: #102750 !important;
      border: 1px solid #D4E1F3;
      font-weight: 600;
      padding: 7px 16px;
      box-shadow: 0 2px 8px rgba(0, 10, 30, 0.12);
    }
    .header-btn-light .hb-edge-aura {
      background:
        radial-gradient(ellipse 72% 56% at 50% 50%, rgba(255, 255, 255, 0.96) 44%, rgba(255, 255, 255, 0.35) 86%, transparent 100%),
        radial-gradient(82px 48px at var(--mx) var(--my), rgba(56, 189, 248, 0.58) 0%, rgba(99, 102, 241, 0.38) 46%, rgba(168, 85, 247, 0.25) 78%, transparent 100%);
    }
    .header-btn-light:hover {
      background: #ffffff;
      color: #0b3b96 !important;
      border-color: transparent;
      box-shadow: 0 6px 20px rgba(37, 99, 235, 0.35);
      transform: translateY(-1px);
    }

    .header-btn-navy {
      background: linear-gradient(135deg, #061A43 0%, #001441 100%);
      color: #ffffff !important;
      border: 1px solid rgba(255, 255, 255, 0.25);
      font-weight: 600;
      padding: 7px 16px;
      box-shadow: 0 4px 12px rgba(0, 10, 30, 0.3);
    }
    .header-btn-navy .hb-edge-aura {
      background:
        radial-gradient(ellipse 74% 58% at 50% 50%, rgba(2, 6, 20, 0.94) 42%, rgba(2, 6, 20, 0.28) 88%, transparent 100%),
        radial-gradient(88px 54px at var(--mx) var(--my), rgba(103, 232, 249, 0.85) 0%, rgba(37, 99, 235, 0.65) 42%, rgba(168, 85, 247, 0.45) 75%, transparent 100%);
    }
    .header-btn-navy:hover {
      background: #020614;
      border-color: transparent;
      box-shadow: 0 6px 22px rgba(56, 189, 248, 0.35), 0 0 18px rgba(124, 58, 237, 0.25);
      transform: translateY(-1px);
    }

    .page-canvas {
      flex: 1;
      min-width: 0;
    }
    .logout-btn:hover { color: #ef4444; }

    /* Organization Switcher Dropdown */
    .org-switcher-wrap {
      position: relative;
    }
    .org-trigger-btn {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 6px 12px;
      border-radius: 8px;
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #0f172a;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .org-trigger-btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 12px;
      border-radius: 8px;
      border: 1px solid #e2e8f0;
      background: #ffffff;
      color: #0f172a;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: border-color 0.2s ease, background 0.2s ease, box-shadow 0.2s ease;
    }
    .org-trigger-btn:hover,
    .org-trigger-btn.open {
      border-color: #2563eb;
      background: #f8faff;
      box-shadow: 0 4px 12px rgba(37, 99, 235, 0.12);
    }
    .org-caret {
      font-size: 10px;
      color: #64748b;
      transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1), color 0.2s ease;
    }
    .org-trigger-btn.open .org-caret {
      transform: rotate(180deg);
      color: #2563eb;
    }
    .org-dropdown-panel {
      position: absolute;
      top: calc(100% + 10px);
      right: 0;
      width: 344px;
      max-width: 92vw;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      box-shadow: 0 20px 48px rgba(15, 23, 42, 0.16), 0 4px 14px rgba(15, 23, 42, 0.06);
      z-index: 1200;
      overflow: hidden;
      transform-origin: top right;
      opacity: 0;
      visibility: hidden;
      pointer-events: none;
      transform: translateY(-10px) scale(0.95);
      transition:
        opacity 0.24s cubic-bezier(0.16, 1, 0.3, 1),
        transform 0.28s cubic-bezier(0.16, 1, 0.3, 1),
        visibility 0.24s ease;
      will-change: transform, opacity;
    }
    .org-dropdown-panel.open {
      opacity: 1;
      visibility: visible;
      pointer-events: auto;
      transform: translateY(0) scale(1);
    }
    .org-panel-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px 16px;
      border-bottom: 1px solid #f1f5f9;
    }
    .org-panel-title {
      font-size: 14px;
      font-weight: 700;
      color: #0f172a;
    }
    .org-close-btn {
      border: none;
      background: transparent;
      font-size: 18px;
      color: #dc2626;
      cursor: pointer;
    }
    .org-panel-sub {
      padding: 8px 16px 4px;
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.05em;
      color: #64748b;
    }
    .org-list {
      padding: 4px 8px 10px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .org-option-row {
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      padding: 10px 12px;
      border: none;
      border-radius: 10px;
      background: transparent;
      text-align: left;
      cursor: pointer;
      opacity: 0;
      transform: translateY(-8px);
      transition:
        background 0.18s ease,
        transform 0.28s cubic-bezier(0.16, 1, 0.3, 1),
        opacity 0.22s ease;
    }
    .org-dropdown-panel.open .org-option-row {
      opacity: 1;
      transform: translateY(0);
      transition-delay: calc(50ms * var(--idx, 0) + 55ms);
    }
    .org-option-row:hover {
      background: #eef2ff;
      transform: translateX(3px);
    }
    .org-option-row.active {
      background: #eff6ff;
    }
    .org-logo-badge {
      width: 36px;
      height: 36px;
      border-radius: 8px;
      background: #1e3a8a;
      color: #ffffff;
      font-size: 12px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .org-logo-badge.non-gst {
      background: #0f766e;
    }
    .org-option-meta {
      flex: 1;
      min-width: 0;
    }
    .org-option-name {
      font-size: 13.5px;
      font-weight: 700;
      color: #0f172a;
    }
    .org-option-id {
      font-size: 11px;
      color: #64748b;
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
      margin-top: 2px;
    }
    .org-type-tag {
      background: #e2e8f0;
      color: #334155;
      padding: 1px 6px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 600;
    }
    .org-active-check {
      width: 22px;
      height: 22px;
      border-radius: 50%;
      background: #2563eb;
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 11px;
      flex-shrink: 0;
    }
  `],
})
export class ShellComponent {
  auth = inject(AuthService);
  protected logoutTransition = inject(LogoutTransitionService);
  private router = inject(Router);

  isCollapsed = signal<boolean>(false);
  mobileMenuOpen = signal<boolean>(false);
  dashboardExpanded = signal<boolean>(true);
  orgDropdownOpen = signal<boolean>(false);
  switchingOrg = signal<boolean>(false);
  orgAnimVisible = signal<boolean>(false);
  orgAnimActive = signal<boolean>(false);
  orgAnimFadingOut = signal<boolean>(false);
  orgAnimFrom = signal<Organization | null>(null);
  orgAnimTo = signal<Organization | null>(null);
  searchQuery = '';

  constructor() {
    this.auth.loadOrganizations();
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed()
      )
      .subscribe(() => {
        this.mobileMenuOpen.set(false);
        this.orgDropdownOpen.set(false);
      });
  }

  toggleOrgDropdown(event: MouseEvent) {
    event.stopPropagation();
    this.orgDropdownOpen.update((v) => !v);
  }

  selectOrganization(orgId: number) {
    if (orgId === this.auth.activeOrganization()?.id) {
      this.orgDropdownOpen.set(false);
      return;
    }

    const fromOrg = this.auth.activeOrganization();
    const toOrg = this.auth.organizations().find((o) => o.id === orgId) || null;

    this.orgDropdownOpen.set(false);
    this.switchingOrg.set(true);
    this.orgAnimFrom.set(fromOrg);
    this.orgAnimTo.set(toOrg);
    this.orgAnimFadingOut.set(false);
    this.orgAnimActive.set(false);
    this.orgAnimVisible.set(true);

    // Trigger full-screen diagonal wipe after initial frame paints cleanly
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        this.orgAnimActive.set(true);
      });
    });

    const animStart = Date.now();
    const minAnimMs = 1750;

    this.auth.switchOrganization(orgId).subscribe({
      next: () => {
        const elapsed = Date.now() - animStart;
        const remaining = Math.max(0, minAnimMs - elapsed);

        setTimeout(() => {
          const currentUrl = this.router.url;
          this.router.navigateByUrl('/', { skipLocationChange: true }).then(() => {
            this.router.navigateByUrl(currentUrl);
          });
          this.orgAnimFadingOut.set(true);
          setTimeout(() => {
            this.orgAnimVisible.set(false);
            this.orgAnimActive.set(false);
            this.orgAnimFadingOut.set(false);
            this.switchingOrg.set(false);
          }, 360);
        }, remaining);
      },
      error: () => {
        this.switchingOrg.set(false);
        this.orgAnimVisible.set(false);
        this.orgAnimActive.set(false);
        alert('Failed to switch organization.');
      },
    });
  }

  toggleCollapse() {
    this.isCollapsed.update(v => !v);
  }

  toggleMobileMenu() {
    if (!this.mobileMenuOpen()) {
      this.isCollapsed.set(false);
      this.mobileMenuOpen.set(true);
    } else {
      this.mobileMenuOpen.set(false);
    }
  }

  closeMobileMenu() {
    this.mobileMenuOpen.set(false);
  }

  toggleDashboardTree() {
    if (this.isCollapsed()) {
      this.isCollapsed.set(false);
      this.dashboardExpanded.set(true);
    } else {
      this.dashboardExpanded.update(v => !v);
    }
  }

  isDashboardActive(): boolean {
    return this.router.url === '/dashboard';
  }

  onSearchEnter() {
    if (!this.searchQuery.trim()) return;
    const q = this.searchQuery.toLowerCase();
    if (q.includes('quote') || q.includes('quo')) {
      this.router.navigate(['/quotations']);
    } else if (q.includes('inv')) {
      this.router.navigate(['/invoices']);
    } else if (q.includes('cust')) {
      this.router.navigate(['/customers']);
    } else if (q.includes('cat') || q.includes('pack')) {
      this.router.navigate(['/catalog']);
    } else if (q.includes('pay') || q.includes('ledg')) {
      this.router.navigate(['/payments']);
    } else if (q.includes('rep') || q.includes('gst')) {
      this.router.navigate(['/reports']);
    } else {
      this.router.navigate(['/quotations']);
    }
  }

  onHeaderBtnMove(event: MouseEvent) {
    const el = event.currentTarget as HTMLElement | null;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    el.style.setProperty('--mx', `${x.toFixed(1)}%`);
    el.style.setProperty('--my', `${y.toFixed(1)}%`);
  }

  onHeaderBtnLeave(event: MouseEvent) {
    const el = event.currentTarget as HTMLElement | null;
    if (!el) return;
    el.style.setProperty('--mx', '50%');
    el.style.setProperty('--my', '50%');
  }

  logout(event?: MouseEvent) {
    if (this.logoutTransition.isActive()) {
      return;
    }
    const el = event?.currentTarget as HTMLElement | null;
    const rect = el ? el.getBoundingClientRect() : null;
    this.logoutTransition.start(rect, () => this.auth.logout());
  }
}
