import { Component, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Organization } from '../core/models';

@Component({
  selector: 'app-org-switch-transition',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (visible()) {
      <div
        class="org-switch-fullscreen"
        [class.active]="active()"
        [class.is-fading-out]="fadingOut()"
        [class.target-gst]="toOrg()?.is_gst_registered !== false"
        [class.target-nongst]="toOrg()?.is_gst_registered === false"
        aria-live="polite"
        aria-label="Switching Organization Workspace"
      >
        <!-- Subtle ambient grid & radial glow -->
        <div class="ambient-grid"></div>
        <div class="ambient-glow"></div>

        <!-- Full-screen Diagonal Sweeping Curtains -->
        <div class="curved-shape"></div>
        <div class="curved-shape2"></div>

        <!-- Outgoing Account (Left Half -> slides/blurs out) -->
        <div class="panel-box outgoing-box">
          <div class="panel-inner">
            <div class="org-pill-badge animation" style="--i:0;">
              <i class="fa" [ngClass]="fromOrg()?.is_gst_registered !== false ? 'fa-shield-halved' : 'fa-file-invoice'"></i>
              <span>{{ fromOrg()?.is_gst_registered !== false ? 'GST Account' : 'Non-GST Account' }}</span>
            </div>
            <h2 class="org-name-title animation" style="--i:1;">
              {{ fromOrg()?.name || 'Current Workspace' }}
            </h2>
            <p class="org-meta-sub animation" style="--i:2;">
              Organization ID: {{ fromOrg()?.external_org_id || '—' }}
            </p>
            <div class="status-line animation" style="--i:3;">
              <span class="dot-pulse"></span>
              <span>Closing current workspace...</span>
            </div>
          </div>
        </div>

        <!-- Outgoing Right Info (on colored diagonal -> slides/blurs out) -->
        <div class="info-content outgoing-info">
          <div class="panel-inner right-align">
            <img src="/images/sedna-logo.png" alt="Sedna" class="switch-logo animation" style="--i:0;" />
            <h3 class="info-heading animation" style="--i:1;">SWITCHING</h3>
            <p class="info-sub animation" style="--i:2;">
              Transitioning from <strong>{{ fromOrg()?.is_gst_registered !== false ? 'GST' : 'Non-GST' }}</strong>
              to <strong>{{ toOrg()?.is_gst_registered !== false ? 'GST' : 'Non-GST' }}</strong> workspace.
            </p>
          </div>
        </div>

        <!-- Incoming Left Info (on colored diagonal -> reveals smoothly) -->
        <div class="info-content incoming-info">
          <div class="panel-inner">
            <img src="/images/sedna-logo.png" alt="Sedna" class="switch-logo animation" style="--j:5;" />
            <h3 class="info-heading animation" style="--j:6;">WELCOME!</h3>
            <p class="info-sub animation" style="--j:7;">
              {{ toOrg()?.is_gst_registered !== false
                ? 'GSTIN & Tax Invoices are now active for this organization.'
                : 'Non-GST billing mode is now active for this organization.' }}
            </p>
          </div>
        </div>

        <!-- Incoming Account (Right Half -> reveals smoothly) -->
        <div class="panel-box incoming-box">
          <div class="panel-inner">
            <div class="org-pill-badge target-badge animation" style="--j:5;">
              <i class="fa" [ngClass]="toOrg()?.is_gst_registered !== false ? 'fa-shield-halved' : 'fa-file-invoice'"></i>
              <span>{{ toOrg()?.is_gst_registered !== false ? 'GST Registered' : 'Non-GST Account' }}</span>
            </div>
            <h2 class="org-name-title animation" style="--j:6;">
              {{ toOrg()?.name || 'New Workspace' }}
            </h2>
            <p class="org-meta-sub animation" style="--j:7;">
              Organization ID: {{ toOrg()?.external_org_id || '—' }}
            </p>
            <div class="feature-chip-row animation" style="--j:8;">
              @if (toOrg()?.is_gst_registered !== false) {
                <span class="mode-chip gst"><i class="fa fa-check-circle"></i> CGST / SGST / IGST Active</span>
              } @else {
                <span class="mode-chip nongst"><i class="fa fa-check-circle"></i> Tax-Free Non-GST Mode</span>
              }
            </div>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .org-switch-fullscreen {
      position: fixed;
      inset: 0;
      width: 100vw;
      height: 100vh;
      z-index: 9999;
      background: #071220;
      overflow: hidden;
      color: #f8fafc;
      font-family: inherit;
      --accent-1: #059669;
      --accent-2: #2563eb;
      --accent-glow: rgba(37, 99, 235, 0.45);
      opacity: 1;
      transition: opacity 0.36s cubic-bezier(0.4, 0, 0.2, 1);
      animation: fsFadeIn 0.22s ease-out forwards;
    }

    .org-switch-fullscreen.target-gst {
      --accent-1: #059669;
      --accent-2: #2563eb;
      --accent-glow: rgba(16, 185, 129, 0.42);
    }

    .org-switch-fullscreen.target-nongst {
      --accent-1: #b45309;
      --accent-2: #f59e0b;
      --accent-glow: rgba(245, 158, 11, 0.45);
    }

    .org-switch-fullscreen.is-fading-out {
      opacity: 0;
      pointer-events: none;
    }

    @keyframes fsFadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    .ambient-grid {
      position: absolute;
      inset: 0;
      background-image:
        linear-gradient(rgba(255, 255, 255, 0.025) 1px, transparent 1px),
        linear-gradient(90deg, rgba(255, 255, 255, 0.025) 1px, transparent 1px);
      background-size: 48px 48px;
      pointer-events: none;
      z-index: 0;
    }

    .ambient-glow {
      position: absolute;
      inset: 0;
      background: radial-gradient(circle at 70% 35%, var(--accent-glow), transparent 55%);
      opacity: 0.45;
      pointer-events: none;
      z-index: 0;
      transition: opacity 0.8s ease;
    }

    /* Full-Screen GPU-Accelerated Diagonal Curtains */
    .curved-shape {
      position: absolute;
      right: -10vw;
      top: -35vh;
      width: 170vmax;
      height: 170vmax;
      background: linear-gradient(135deg, #071220 0%, var(--accent-1) 46%, var(--accent-2) 100%);
      box-shadow: 0 0 60px var(--accent-glow);
      transform-origin: bottom right;
      transform: translate3d(0, 0, 0) rotate(12deg) skewY(36deg);
      transition: transform 1.05s cubic-bezier(0.76, 0, 0.24, 1);
      transition-delay: 0.22s;
      will-change: transform;
      z-index: 1;
    }

    .org-switch-fullscreen.active .curved-shape {
      transform: translate3d(0, 0, 0) rotate(0deg) skewY(0deg);
      transition-delay: 0.08s;
    }

    .curved-shape2 {
      position: absolute;
      left: 22vw;
      top: 100vh;
      width: 170vmax;
      height: 170vmax;
      background: #071220;
      border-top: 3px solid var(--accent-2);
      box-shadow: 0 -18px 50px rgba(2, 6, 23, 0.65);
      transform-origin: bottom left;
      transform: translate3d(0, 0, 0) rotate(0deg) skewY(0deg);
      transition: transform 1.05s cubic-bezier(0.76, 0, 0.24, 1);
      transition-delay: 0.1s;
      will-change: transform;
      z-index: 2;
    }

    .org-switch-fullscreen.active .curved-shape2 {
      transform: translate3d(0, 0, 0) rotate(-12deg) skewY(-38deg);
      transition-delay: 0.42s;
    }

    /* Full-Screen Split Halves */
    .panel-box,
    .info-content {
      position: absolute;
      top: 0;
      width: 50vw;
      height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0 6vw;
      box-sizing: border-box;
      z-index: 3;
    }

    .panel-inner {
      width: 100%;
      max-width: 480px;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
    }

    .panel-inner.right-align {
      align-items: flex-end;
      text-align: right;
    }

    .outgoing-box { left: 0; }
    .outgoing-info { right: 0; }
    .incoming-info { left: 0; pointer-events: none; }
    .incoming-box { right: 0; pointer-events: none; }

    /* Outgoing Exit Transitions */
    .outgoing-box .animation {
      transform: translate3d(0, 0, 0);
      opacity: 1;
      filter: blur(0);
      transition: transform 0.65s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.55s ease, filter 0.55s ease;
      transition-delay: calc(0.06s * var(--i));
      will-change: transform, opacity, filter;
    }

    .org-switch-fullscreen.active .outgoing-box .animation {
      transform: translate3d(-140px, 0, 0);
      opacity: 0;
      filter: blur(12px);
    }

    .outgoing-info .animation {
      transform: translate3d(0, 0, 0);
      opacity: 1;
      filter: blur(0);
      transition: transform 0.65s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.55s ease, filter 0.55s ease;
      transition-delay: calc(0.06s * var(--i));
      will-change: transform, opacity, filter;
    }

    .org-switch-fullscreen.active .outgoing-info .animation {
      transform: translate3d(140px, 0, 0);
      opacity: 0;
      filter: blur(12px);
    }

    /* Incoming Reveal Transitions */
    .incoming-box .animation {
      transform: translate3d(140px, 0, 0);
      opacity: 0;
      filter: blur(12px);
      transition: transform 0.72s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.65s ease, filter 0.65s ease;
      will-change: transform, opacity, filter;
    }

    .org-switch-fullscreen.active .incoming-box .animation {
      transform: translate3d(0, 0, 0);
      opacity: 1;
      filter: blur(0);
      transition-delay: calc(0.11s * var(--j));
    }

    .incoming-info .animation {
      transform: translate3d(-140px, 0, 0);
      opacity: 0;
      filter: blur(12px);
      transition: transform 0.72s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.65s ease, filter 0.65s ease;
      will-change: transform, opacity, filter;
    }

    .org-switch-fullscreen.active .incoming-info .animation {
      transform: translate3d(0, 0, 0);
      opacity: 1;
      filter: blur(0);
      transition-delay: calc(0.11s * var(--j));
    }

    /* Executive Typography & Badges */
    .org-pill-badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 7px 16px;
      border-radius: 999px;
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.04em;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.18);
      color: #e2e8f0;
      margin-bottom: 18px;
    }

    .org-pill-badge.target-badge {
      background: rgba(255, 255, 255, 0.12);
      border-color: var(--accent-2);
      color: #ffffff;
      box-shadow: 0 0 20px var(--accent-glow);
    }

    .org-name-title {
      margin: 0 0 12px;
      font-size: clamp(28px, 3.6vw, 46px);
      font-weight: 800;
      line-height: 1.12;
      letter-spacing: -0.02em;
      color: #ffffff;
    }

    .org-meta-sub {
      margin: 0 0 22px;
      font-size: 15px;
      color: #94a3b8;
      font-weight: 500;
    }

    .status-line {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 14px;
      color: #cbd5e1;
      font-weight: 600;
    }

    .dot-pulse {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: var(--accent-2);
      box-shadow: 0 0 12px var(--accent-2);
      animation: pulseDot 0.85s infinite alternate;
    }

    @keyframes pulseDot {
      from { opacity: 0.45; transform: scale(0.85); }
      to { opacity: 1; transform: scale(1.25); }
    }

    .feature-chip-row {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }

    .mode-chip {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 9px 16px;
      border-radius: 10px;
      font-size: 13.5px;
      font-weight: 700;
    }

    .mode-chip.gst {
      background: rgba(16, 185, 129, 0.16);
      border: 1px solid rgba(16, 185, 129, 0.48);
      color: #6ee7b7;
    }

    .mode-chip.nongst {
      background: rgba(245, 158, 11, 0.16);
      border: 1px solid rgba(245, 158, 11, 0.48);
      color: #fcd34d;
    }

    .switch-logo {
      height: 58px;
      width: auto;
      object-fit: contain;
      background: #ffffff;
      padding: 8px 14px;
      border-radius: 12px;
      margin-bottom: 20px;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.3);
    }

    .info-heading {
      margin: 0 0 10px;
      font-size: clamp(30px, 3.8vw, 48px);
      font-weight: 900;
      letter-spacing: 0.05em;
      color: #ffffff;
      text-shadow: 0 4px 18px rgba(0, 0, 0, 0.25);
    }

    .info-sub {
      margin: 0;
      font-size: 16px;
      line-height: 1.55;
      color: rgba(255, 255, 255, 0.92);
      max-width: 360px;
    }

    @media (max-width: 768px) {
      .panel-box, .info-content {
        padding: 0 24px;
      }
      .switch-logo {
        height: 42px;
      }
      .info-sub {
        font-size: 13px;
      }
    }
  `],
})
export class OrgSwitchTransitionComponent {
  visible = input<boolean>(false);
  active = input<boolean>(false);
  fadingOut = input<boolean>(false);
  fromOrg = input<Organization | null>(null);
  toOrg = input<Organization | null>(null);
}
