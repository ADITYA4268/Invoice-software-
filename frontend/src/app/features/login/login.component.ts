import { Component, ElementRef, ViewChild, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { LoginTransitionService } from '../../core/services/login-transition.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="login-page">
      <!-- Foreground Two-Column Grid Content -->
      <main class="login-content">
        <!-- Left Column: Branding, Product Headline & 4 Feature Badges -->
        <div class="brand-column">
          <div class="brand-header-group">
            <div class="sedna-origin-badge" [class.is-origin-hidden]="isTransitionOverlayActive()">
              <img
                #brandOrigin
                src="/images/sedna-logo.png"
                alt="Sedna Technologies — # Start # Sustain # Succeed"
                class="sedna-origin-logo"
                decoding="sync"
              />
            </div>
          </div>

          <div class="product-headline-group">
            <h1 class="product-main-title">
              <span class="red-initial">E</span> INVOICE &amp; QUOTATION
            </h1>
            <p class="product-sub-title">COMMERCIAL OPERATIONS &amp; BILLING AUTOMATION</p>

            <div class="slogan-wrapper">
              <div class="brand-slogan-text">Smarter Business. Greater Efficiency.</div>
              <div class="gold-slogan-divider"></div>
            </div>
          </div>

          <!-- Four Feature Icons / Badges -->
          <div class="feature-badges-row">
            <div class="badge-item">
              <div class="badge-icon-circle">
                <i class="fa fa-file-invoice"></i>
              </div>
              <span class="badge-text">Generate<br />E-Invoices</span>
            </div>

            <div class="badge-item">
              <div class="badge-icon-circle">
                <i class="fa fa-file-lines"></i>
              </div>
              <span class="badge-text">Create<br />Quotations</span>
            </div>

            <div class="badge-item">
              <div class="badge-icon-circle">
                <i class="fa fa-chart-line"></i>
              </div>
              <span class="badge-text">Track<br />Transactions</span>
            </div>

            <div class="badge-item">
              <div class="badge-icon-circle">
                <i class="fa fa-shield-halved"></i>
              </div>
              <span class="badge-text">Ensure<br />Compliance</span>
            </div>
          </div>
        </div>

        <!-- Right Column: Login Card -->
        <div class="login-card-wrapper">
          <div class="glass-login-card">
            <!-- Top Gold S Emblem -->
            <div class="emblem-wrapper">
              <div class="gold-s-emblem">
                <span class="emblem-letter">S</span>
              </div>
            </div>

            <div class="card-header-text">
              <h2 class="welcome-title">Welcome</h2>
              <p class="welcome-sub">Please login using your ID to start</p>
            </div>

            @if (errorMessage()) {
              <div class="error-banner">
                <i class="fa fa-circle-exclamation"></i>
                <span>{{ errorMessage() }}</span>
              </div>
            }

            <form (ngSubmit)="onSubmit()" class="login-form">
              <!-- Email -->
              <div class="form-group">
                <label class="input-label">
                  <i class="fa fa-envelope"></i> Email
                </label>
                <div class="input-wrap">
                  <i class="fa fa-envelope input-leading-icon"></i>
                  <input
                    type="email"
                    [(ngModel)]="email"
                    name="email"
                    required
                    class="glass-input"
                    placeholder="admin@sednainfosystems.com"
                  />
                </div>
              </div>

              <!-- Password -->
              <div class="form-group">
                <label class="input-label">
                  <i class="fa fa-lock"></i> Password
                </label>
                <div
                  #passwordWrap
                  class="input-wrap password-input-wrap"
                  [class.beam-active]="showPassword()"
                  [class.wrong-active]="wrongPasswordAnim()"
                  (mousemove)="onPasswordMouseMove($event)"
                  (mouseleave)="onPasswordMouseLeave()"
                >
                  <div class="password-beam" aria-hidden="true"></div>
                  <i class="fa fa-lock input-leading-icon"></i>
                  <input
                    #passwordInput
                    [type]="showPassword() ? 'text' : 'password'"
                    [(ngModel)]="password"
                    (input)="dismissWrongPasswordEffect()"
                    name="password"
                    required
                    class="glass-input glass-input--password"
                    placeholder="••••••••••••"
                  />
                  <div
                    #wrongWipe
                    class="password-wrong-wipe"
                    [class.is-active]="wrongPasswordAnim()"
                    aria-hidden="true"
                  >
                    <span class="wrong-wipe-text">That doesn't look right... 🤔</span>
                  </div>
                  <button
                    type="button"
                    (click)="togglePasswordVisibility()"
                    class="password-toggle-btn"
                    [class.is-open]="showPassword()"
                    [attr.aria-pressed]="showPassword()"
                    title="Toggle password visibility"
                  >
                    <svg
                      class="eye-svg"
                      viewBox="0 0 28 20"
                      width="20"
                      height="16"
                      aria-hidden="true"
                    >
                      <defs>
                        <clipPath id="sednaEyeClip">
                          <path d="M2 10 Q14 1.5 26 10 Q14 18.5 2 10 Z" />
                        </clipPath>
                      </defs>
                      <path
                        class="eye-sclera"
                        d="M2 10 Q14 1.5 26 10 Q14 18.5 2 10 Z"
                      />
                      <g clip-path="url(#sednaEyeClip)">
                        <g
                          class="eye-iris-group"
                          [style.transform]="'translate(' + eyeOffsetX() + 'px, ' + eyeOffsetY() + 'px)'"
                        >
                          <circle class="eye-iris" cx="14" cy="10" r="4.2" />
                          <circle class="eye-pupil" cx="14" cy="10" r="1.9" />
                          <circle class="eye-glint" cx="15.3" cy="8.7" r="0.8" />
                        </g>
                        <path
                          class="eye-lid-shutter"
                          d="M0 0 H28 V20 H0 Z"
                        />
                      </g>
                      <path
                        class="eye-outline"
                        d="M2 10 Q14 1.5 26 10 Q14 18.5 2 10 Z"
                      />
                      <path
                        class="eye-slash"
                        d="M4.5 16.5 L23.5 3.5"
                      />
                    </svg>
                  </button>
                </div>
              </div>

              <!-- Utility Row -->
              <div class="utility-row">
                <label class="remember-label">
                  <input type="checkbox" [(ngModel)]="rememberMe" name="rememberMe" />
                  <span>Remember me</span>
                </label>
                <a href="javascript:void(0)" (click)="openForgotModal()" class="forgot-link">Forgot your password?</a>
              </div>

              <!-- Liquid Glass Login Button -->
              <button type="submit" [disabled]="loading()" class="btn-red-pill">
                <span class="liquid-glass-bg" aria-hidden="true">
                  <span class="liquid-orb orb-red"></span>
                  <span class="liquid-orb orb-amber"></span>
                  <span class="liquid-orb orb-magenta"></span>
                  <span class="liquid-orb orb-cyan"></span>
                </span>
                <span class="liquid-glass-sheen" aria-hidden="true"></span>
                <span class="btn-liquid-content">
                  @if (loading()) {
                    <i class="fa fa-spinner fa-spin"></i> Logging in...
                  } @else {
                    <i class="fa fa-right-to-bracket"></i> Login
                  }
                </span>
              </button>
            </form>

            <!-- Quick Demo Login -->
            <div class="demo-section">
              <div class="demo-divider">
                <span>QUICK DEMO LOGIN:</span>
              </div>
              <div class="demo-chips-grid">
                <button type="button" (click)="fillDemo('admin')" class="gold-demo-chip" title="Login as Administrator">
                  <i class="fa fa-shield-halved"></i> Admin
                </button>
                <button type="button" (click)="fillDemo('sales')" class="gold-demo-chip" title="Login as Sales Officer">
                  <i class="fa fa-user-tie"></i> Sales
                </button>
                <button type="button" (click)="fillDemo('accounts')" class="gold-demo-chip" title="Login as Accounts Officer">
                  <i class="fa fa-file-invoice-dollar"></i> Accounts
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      <!-- Bottom Footer -->
      <footer class="login-footer">
        <div class="footer-left">
          &copy; Copyright 2026 Sedna Technologies. All rights reserved.
        </div>
        <div class="footer-right">
          <a href="javascript:void(0)">Privacy Policy</a>
          <span class="sep">|</span>
          <a href="javascript:void(0)">Legal terms and notices</a>
          <span class="sep">|</span>
          <a href="javascript:void(0)">Protected by patents</a>
        </div>
      </footer>
    </div>
    @if (forgotOpen()) {
      <div class="fp-backdrop" (click)="forgotOpen.set(false)">
        <div class="fp-modal" (click)="$event.stopPropagation()">
          <div class="fp-head">
            <h3>Reset Password</h3>
            <button type="button" class="fp-close" (click)="forgotOpen.set(false)">&times;</button>
          </div>
          @if (forgotMsg()) {
            <div class="fp-alert fp-success">{{ forgotMsg() }}</div>
          }
          @if (forgotError()) {
            <div class="fp-alert fp-error">{{ forgotError() }}</div>
          }
          @if (forgotStep() === 1) {
            <p class="fp-sub">Enter your registered email address to receive a 6-digit OTP.</p>
            <input type="email" [(ngModel)]="forgotEmail" placeholder="Enter your email" class="fp-input" />
            <button type="button" (click)="sendResetOtp()" [disabled]="forgotLoading()" class="fp-btn">
              {{ forgotLoading() ? 'Sending OTP...' : 'Send OTP' }}
            </button>
          } @else {
            <p class="fp-sub">Enter the 6-digit OTP sent to <strong>{{ forgotEmail }}</strong> and your new password.</p>
            <input type="text" [(ngModel)]="forgotOtp" placeholder="6-digit OTP" maxlength="6" class="fp-input" />
            <input type="password" [(ngModel)]="forgotNewPassword" placeholder="New password (min 6 chars)" class="fp-input" />
            <button type="button" (click)="submitResetPassword()" [disabled]="forgotLoading()" class="fp-btn">
              {{ forgotLoading() ? 'Resetting...' : 'Reset Password' }}
            </button>
          }
        </div>
      </div>
    }
  `,
  styles: [`
    * {
      box-sizing: border-box;
    }

    /* 1. SEAMLESS FULL-SCREEN BACKGROUND (Single layer, full edge-to-edge cover) */
    .login-page {
      position: relative;
      width: 100%;
      min-height: 100vh;
      min-height: 100svh;
      overflow-x: hidden;
      overflow-y: auto;
      margin: 0;
      padding: 0;

      background-color: #061329;
      background-image:
        linear-gradient(
          rgba(3, 12, 29, 0.12),
          rgba(3, 12, 29, 0.20)
        ),
        url("/images/sedna-login-background.png");

      background-repeat: no-repeat, no-repeat;
      background-position: center center, center center;
      background-size: cover, cover;

      display: flex;
      flex-direction: column;
      justify-content: space-between;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
    }

    /* 2. FOREGROUND TWO-COLUMN RESPONSIVE GRID */
    .login-content {
      position: relative;
      z-index: 1;

      width: 100%;
      max-width: 1600px;
      min-height: calc(100vh - 54px);

      margin: 0 auto;
      padding: clamp(24px, 4vw, 64px);

      box-sizing: border-box;

      display: grid;
      grid-template-columns:
        minmax(0, 1fr)
        minmax(380px, 440px);

      align-items: center;
      gap: clamp(32px, 5vw, 84px);
    }

    /* 3. LEFT COLUMN: BRANDING & PRODUCT INFO */
    .brand-column {
      max-width: 640px;
    }

    .brand-header-group {
      margin-bottom: 22px;
      display: flex;
      justify-content: flex-start;
    }

    .sedna-origin-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: transparent;
      padding: 0;
      border: none;
      box-shadow: none;
      transition: opacity 0.14s ease;
    }

    .sedna-origin-badge.is-origin-hidden {
      opacity: 0;
    }

    .sedna-origin-logo {
      width: clamp(200px, 22vw, 290px);
      height: auto;
      aspect-ratio: 385 / 147;
      display: block;
      object-fit: contain;
      filter:
        brightness(1.42)
        contrast(1.08)
        drop-shadow(0 0 10px rgba(147, 197, 253, 0.48))
        drop-shadow(0 2px 6px rgba(0, 0, 0, 0.88));
    }

    .product-headline-group {
      margin-bottom: 26px;
    }

    .product-main-title {
      font-size: 32px;
      font-weight: 800;
      letter-spacing: 2.5px;
      color: #ffffff;
      margin: 0 0 6px 0;
      line-height: 1.2;
      text-shadow: 0 2px 12px rgba(0, 0, 0, 0.7);
    }

    .red-initial {
      color: #e11d48;
      font-size: 38px;
      font-weight: 900;
      margin-right: 3px;
      text-shadow: 0 0 18px rgba(225, 29, 72, 0.8);
    }

    .product-sub-title {
      font-size: 12px;
      font-weight: 600;
      color: #cbd5e1;
      letter-spacing: 1.2px;
      text-transform: uppercase;
      margin: 0 0 16px 0;
      text-shadow: 0 1px 4px rgba(0, 0, 0, 0.8);
    }

    .slogan-wrapper {
      margin-bottom: 18px;
    }

    .brand-slogan-text {
      font-size: 15px;
      font-style: italic;
      font-weight: 600;
      background: linear-gradient(90deg, #fef08a 0%, #f59e0b 50%, #d97706 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      letter-spacing: 0.3px;
      margin-bottom: 8px;
    }

    .gold-slogan-divider {
      width: 150px;
      height: 2px;
      background: linear-gradient(90deg, #f59e0b 0%, rgba(245, 158, 11, 0.2) 80%, transparent 100%);
    }

    /* 4. FOUR CIRCULAR FEATURE ICONS */
    .feature-badges-row {
      display: flex;
      gap: 22px;
      margin-top: 14px;
      flex-wrap: wrap;
    }

    .badge-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 8px;
    }

    .badge-icon-circle {
      width: 48px;
      height: 48px;
      border-radius: 50%;
      background: rgba(12, 18, 30, 0.75);
      border: 1.5px solid #d97706;
      box-shadow: 0 0 14px rgba(245, 158, 11, 0.35), inset 0 0 8px rgba(245, 158, 11, 0.15);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #fbbf24;
      font-size: 19px;
      transition: all 0.22s ease;
    }

    .badge-item:hover .badge-icon-circle {
      transform: translateY(-3px) scale(1.08);
      border-color: #fbbf24;
      color: #ffffff;
      box-shadow: 0 0 20px rgba(245, 158, 11, 0.6);
    }

    .badge-text {
      font-size: 11.5px;
      line-height: 1.3;
      color: #e2e8f0;
      font-weight: 500;
      text-shadow: 0 1px 4px rgba(0, 0, 0, 0.9);
    }

    /* 5. RIGHT COLUMN: LOGIN CARD */
    .login-card-wrapper {
      width: 100%;
      display: flex;
      justify-content: flex-end;
    }

    .glass-login-card {
      width: 100%;
      max-width: 440px;
      background: rgba(16, 20, 30, 0.90);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      border: 1px solid rgba(245, 158, 11, 0.35);
      border-radius: 20px;
      padding: 30px 28px 24px 28px;
      box-shadow: 
        0 20px 50px rgba(0, 0, 0, 0.7),
        0 0 28px rgba(245, 158, 11, 0.18),
        inset 0 0 0 1px rgba(255, 255, 255, 0.06);
    }

    .emblem-wrapper {
      display: flex;
      justify-content: center;
      margin-top: -4px;
      margin-bottom: 10px;
      position: relative;
    }

    .emblem-wrapper::before {
      content: '';
      position: absolute;
      top: 50%;
      left: 10%;
      right: 10%;
      height: 1px;
      background: linear-gradient(90deg, transparent, rgba(245, 158, 11, 0.45), transparent);
      z-index: 0;
    }

    .gold-s-emblem {
      width: 48px;
      height: 48px;
      border-radius: 50%;
      background: radial-gradient(circle, #2d1f08 0%, #151821 100%);
      border: 2px solid #f59e0b;
      box-shadow: 0 0 14px rgba(245, 158, 11, 0.45), inset 0 0 8px rgba(245, 158, 11, 0.3);
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
      z-index: 1;
    }

    .emblem-letter {
      font-size: 24px;
      font-weight: 900;
      color: #fbbf24;
      font-family: Georgia, serif;
      text-shadow: 0 0 8px rgba(245, 158, 11, 0.8);
      line-height: 1;
    }

    .card-header-text {
      text-align: center;
      margin-bottom: 18px;
    }

    .welcome-title {
      font-size: 25px;
      font-weight: 700;
      color: #ffffff;
      margin: 0 0 4px 0;
      letter-spacing: -0.3px;
    }

    .welcome-sub {
      font-size: 12.5px;
      color: #94a3b8;
      margin: 0;
    }

    .error-banner {
      background: rgba(220, 38, 38, 0.2);
      border: 1px solid rgba(239, 68, 68, 0.5);
      border-radius: 6px;
      padding: 8px 12px;
      color: #fca5a5;
      font-size: 12px;
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 14px;
    }

    .login-form {
      display: flex;
      flex-direction: column;
      gap: 13px;
    }

    .form-group {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .input-label {
      font-size: 12px;
      font-weight: 500;
      color: #e2e8f0;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .input-label i {
      font-size: 12px;
      color: #94a3b8;
    }

    .input-wrap {
      position: relative;
      display: flex;
      align-items: center;
    }

    .input-leading-icon {
      position: absolute;
      left: 12px;
      color: #64748b;
      font-size: 13px;
      pointer-events: none;
      z-index: 3;
      transition: color 0.2s ease;
    }

    .glass-input {
      background: rgba(255, 255, 255, 0.96);
      border: 1px solid #ffffff;
      border-radius: 6px;
      height: 38px;
      width: 100%;
      padding: 0 36px 0 34px;
      font-size: 13px;
      color: #0f172a;
      outline: none;
      transition: background-color 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease, color 0.2s ease;
    }

    .glass-input:focus {
      background: #ffffff;
      border-color: #f59e0b;
      box-shadow: 0 0 0 2px rgba(245, 158, 11, 0.35);
    }

    /* Spotlight / Flashlight Beam Password Reveal Animation */
    .password-input-wrap {
      border-radius: 6px;
      isolation: isolate;
      transition: background-color 0.22s ease;
    }

    .password-input-wrap.beam-active {
      background: #090d16;
    }

    .password-input-wrap.beam-active .input-leading-icon {
      color: #0f172a;
    }

    .password-input-wrap.beam-active .glass-input--password {
      position: relative;
      z-index: 2;
      background: transparent;
      border-color: rgba(250, 204, 21, 0.85);
      box-shadow: 0 0 0 1px rgba(250, 204, 21, 0.35), 0 0 18px rgba(250, 204, 21, 0.22);
      color: #090d16;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-weight: 600;
      letter-spacing: 0.4px;
      padding-right: 42px;
      caret-color: #090d16;
    }

    .password-beam {
      position: absolute;
      right: 20px;
      top: 50%;
      width: calc(100% + 62px);
      height: 92px;
      transform: translateY(-50%);
      pointer-events: none;
      z-index: 1;
      opacity: 0;
      background: linear-gradient(
        270deg,
        #fffbeb 0%,
        #fef08a 14%,
        #facc15 62%,
        rgba(250, 204, 21, 0.65) 84%,
        rgba(250, 204, 21, 0) 100%
      );
      clip-path: polygon(100% 50%, 100% 50%, 100% 50%);
      filter: drop-shadow(0 0 12px rgba(250, 204, 21, 0.45));
      transition:
        clip-path 0.28s cubic-bezier(0.22, 1, 0.36, 1),
        opacity 0.2s ease;
    }

    .password-input-wrap.beam-active .password-beam {
      opacity: 1;
      clip-path: polygon(
        100% 50%,
        0% calc(4% + var(--beam-tilt, 0px)),
        0% calc(96% + var(--beam-tilt, 0px))
      );
    }

    .password-toggle-btn {
      position: absolute;
      right: 8px;
      z-index: 4;
      background: none;
      border: none;
      color: #475569;
      cursor: pointer;
      width: 28px;
      height: 28px;
      border-radius: 50%;
      padding: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: transform 0.16s ease, background-color 0.2s ease;
    }

    .password-toggle-btn:hover {
      background: rgba(148, 163, 184, 0.16);
    }

    .password-toggle-btn:active {
      transform: scale(0.9);
    }

    .password-toggle-btn.is-open {
      background: rgba(15, 23, 42, 0.85);
      box-shadow: 0 0 0 1.5px rgba(250, 204, 21, 0.65);
    }

    .eye-svg {
      display: block;
      overflow: visible;
    }

    .eye-sclera {
      fill: transparent;
      transition: fill 0.2s ease;
    }

    .password-toggle-btn.is-open .eye-sclera {
      fill: #ffffff;
    }

    .eye-outline {
      fill: none;
      stroke: #334155;
      stroke-width: 1.8;
      stroke-linejoin: round;
      transition: stroke 0.2s ease;
    }

    .password-toggle-btn.is-open .eye-outline {
      stroke: #fef08a;
    }

    .eye-iris-group {
      transition: transform 0.14s ease-out;
      transform-origin: 14px 10px;
    }

    .eye-iris {
      fill: #334155;
      transition: fill 0.2s ease;
    }

    .password-toggle-btn.is-open .eye-iris {
      fill: #0f172a;
    }

    .eye-pupil {
      fill: #090d16;
    }

    .eye-glint {
      fill: #ffffff;
    }

    .eye-lid-shutter {
      fill: rgba(255, 255, 255, 0.92);
      transform-origin: center top;
      transform: scaleY(0);
      transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), fill 0.2s ease;
    }

    .password-toggle-btn:not(.is-open) .eye-lid-shutter {
      transform: scaleY(0.22);
    }

    .eye-slash {
      stroke: #334155;
      stroke-width: 1.8;
      stroke-linecap: round;
      stroke-dasharray: 26;
      stroke-dashoffset: 0;
      opacity: 1;
      transition: stroke-dashoffset 0.22s ease, opacity 0.16s ease;
    }

    .password-toggle-btn.is-open .eye-slash {
      stroke-dashoffset: 26;
      opacity: 0;
    }

    /* Wrong Password Wipe Animation */
    .password-input-wrap.wrong-active {
      animation: sednaWrongShake 0.44s cubic-bezier(0.36, 0.07, 0.19, 0.97);
    }

    .password-wrong-wipe {
      position: absolute;
      inset: 0;
      border-radius: 6px;
      z-index: 6;
      pointer-events: none;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0 14px;
      background: linear-gradient(135deg, #f43f5e 0%, #e11d48 100%);
      border: 1px solid rgba(254, 205, 211, 0.75);
      box-shadow: 0 4px 18px rgba(244, 63, 94, 0.45);
      opacity: 0;
      clip-path: inset(0 0 0 100%);
      overflow: hidden;
    }

    .wrong-wipe-text {
      color: #ffffff;
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.2px;
      white-space: nowrap;
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.22);
    }

    @keyframes sednaWrongShake {
      0%, 100% { transform: translateX(0); }
      18% { transform: translateX(-6px); }
      38% { transform: translateX(6px); }
      58% { transform: translateX(-4px); }
      78% { transform: translateX(3px); }
    }

    @media (prefers-reduced-motion: reduce) {
      .password-beam,
      .eye-iris-group,
      .eye-lid-shutter,
      .eye-slash {
        transition-duration: 0.05s !important;
      }
      .password-input-wrap.wrong-active {
        animation: none !important;
      }
    }

    .utility-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12px;
      margin-top: 2px;
      margin-bottom: 4px;
    }

    .remember-label {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: #cbd5e1;
      cursor: pointer;
      user-select: none;
    }

    .remember-label input[type="checkbox"] {
      accent-color: #dc2626;
      width: 14px;
      height: 14px;
      cursor: pointer;
    }

    .forgot-link {
      color: #fbbf24;
      text-decoration: none;
      font-size: 11.5px;
      font-weight: 500;
      transition: color 0.15s;
    }

    .forgot-link:hover {
      color: #fef08a;
      text-decoration: underline;
    }
    .fp-backdrop { position: fixed; inset: 0; background: rgba(15, 23, 42, 0.55); backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center; z-index: 9999; padding: 16px; }
    .fp-modal { width: 100%; max-width: 400px; background: #fff; border-radius: 16px; padding: 22px; box-shadow: 0 20px 50px rgba(15, 23, 42, 0.25); }
    .fp-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
    .fp-head h3 { margin: 0; font-size: 18px; color: #0f172a; }
    .fp-close { border: none; background: transparent; font-size: 22px; cursor: pointer; color: #64748b; }
    .fp-sub { font-size: 13px; color: #475569; margin: 0 0 12px; }
    .fp-input { width: 100%; box-sizing: border-box; padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 8px; margin-bottom: 10px; font-size: 14px; }
    .fp-btn { width: 100%; padding: 11px; border: none; border-radius: 8px; background: #1d4ed8; color: #fff; font-weight: 600; cursor: pointer; font-size: 14px; }
    .fp-btn:disabled { opacity: 0.6; cursor: not-allowed; }
    .fp-alert { padding: 8px 10px; border-radius: 8px; font-size: 12.5px; margin-bottom: 10px; }
    .fp-success { background: #dcfce7; color: #166534; }
    .fp-error { background: #fee2e2; color: #991b1b; }

    .btn-red-pill {
      position: relative;
      isolation: isolate;
      background: rgba(18, 12, 22, 0.55);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      color: #ffffff;
      border: 1px solid rgba(255, 255, 255, 0.34);
      border-radius: 999px;
      height: 44px;
      font-size: 15px;
      font-weight: 700;
      letter-spacing: 0.4px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      box-shadow:
        0 10px 26px rgba(0, 0, 0, 0.55),
        0 4px 18px rgba(225, 29, 72, 0.28);
      transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.25s ease, border-color 0.25s ease;
      margin-top: 6px;
      padding: 0;
    }

    .btn-red-pill::before {
      content: '';
      position: absolute;
      inset: -3px;
      border-radius: inherit;
      background: linear-gradient(120deg, rgba(225, 29, 72, 0.65), rgba(245, 158, 11, 0.55), rgba(217, 70, 239, 0.55), rgba(56, 189, 248, 0.55));
      background-size: 260% 260%;
      filter: blur(14px);
      opacity: 0.55;
      z-index: -1;
      animation: liquidAuraShift 9s ease-in-out infinite;
      transition: opacity 0.25s ease, filter 0.25s ease;
    }

    .liquid-glass-bg {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      overflow: hidden;
      z-index: 0;
      pointer-events: none;
      background: radial-gradient(ellipse at 50% 50%, rgba(28, 10, 18, 0.72) 0%, rgba(12, 8, 16, 0.88) 100%);
    }

    .liquid-orb {
      position: absolute;
      border-radius: 50%;
      filter: blur(13px);
      mix-blend-mode: lighter;
      opacity: 0.62;
      will-change: transform, opacity;
    }

    .orb-red {
      width: 64%;
      height: 155%;
      top: -35%;
      left: -12%;
      background: radial-gradient(circle, rgba(225, 29, 72, 0.92) 0%, rgba(185, 28, 60, 0.6) 46%, transparent 72%);
      animation: liquidFloat1 7.5s ease-in-out infinite alternate;
    }

    .orb-amber {
      width: 56%;
      height: 150%;
      bottom: -40%;
      left: 16%;
      background: radial-gradient(circle, rgba(234, 88, 12, 0.82) 0%, rgba(217, 119, 6, 0.52) 45%, transparent 72%);
      animation: liquidFloat2 8.5s ease-in-out infinite alternate;
    }

    .orb-magenta {
      width: 60%;
      height: 155%;
      top: -30%;
      right: -10%;
      background: radial-gradient(circle, rgba(219, 39, 119, 0.78) 0%, rgba(147, 51, 234, 0.52) 48%, transparent 74%);
      animation: liquidFloat3 9.2s ease-in-out infinite alternate;
    }

    .orb-cyan {
      width: 50%;
      height: 145%;
      bottom: -35%;
      right: 12%;
      background: radial-gradient(circle, rgba(14, 165, 233, 0.68) 0%, rgba(6, 182, 212, 0.42) 48%, transparent 74%);
      animation: liquidFloat4 10.5s ease-in-out infinite alternate;
    }

    .liquid-glass-sheen {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      z-index: 1;
      pointer-events: none;
      background:
        linear-gradient(
          180deg,
          rgba(255, 255, 255, 0.52) 0%,
          rgba(255, 255, 255, 0.14) 14%,
          rgba(255, 255, 255, 0.0) 32%,
          rgba(0, 0, 0, 0.14) 68%,
          rgba(255, 255, 255, 0.10) 92%,
          rgba(255, 255, 255, 0.28) 100%
        );
      box-shadow:
        inset 0 1.5px 2px rgba(255, 255, 255, 0.78),
        inset 0 -2.5px 7px rgba(255, 195, 215, 0.34),
        inset 4px 0 10px rgba(255, 255, 255, 0.14),
        inset -4px 0 10px rgba(255, 255, 255, 0.14);
    }

    .btn-liquid-content {
      position: relative;
      z-index: 2;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      text-shadow: 0 1px 4px rgba(0, 0, 0, 0.55);
    }

    .btn-red-pill:hover:not(:disabled) {
      transform: translateY(-1.5px);
      border-color: rgba(255, 255, 255, 0.56);
      box-shadow:
        0 12px 30px rgba(0, 0, 0, 0.65),
        0 4px 24px rgba(236, 72, 153, 0.35);
    }

    .btn-red-pill:hover:not(:disabled)::before {
      opacity: 0.85;
      filter: blur(16px);
    }

    .btn-red-pill:active:not(:disabled) {
      transform: translateY(1px) scale(0.992);
      box-shadow:
        0 4px 12px rgba(0, 0, 0, 0.5),
        0 2px 10px rgba(225, 29, 72, 0.35);
    }

    .btn-red-pill:disabled {
      opacity: 0.65;
      cursor: not-allowed;
    }

    @keyframes liquidAuraShift {
      0% { background-position: 0% 50%; }
      50% { background-position: 100% 50%; }
      100% { background-position: 0% 50%; }
    }

    @keyframes liquidFloat1 {
      0% { transform: translate(0%, 0%) scale(1); }
      50% { transform: translate(55%, 18%) scale(1.18); }
      100% { transform: translate(18%, -12%) scale(0.95); }
    }

    @keyframes liquidFloat2 {
      0% { transform: translate(0%, 0%) scale(1); }
      50% { transform: translate(-35%, -22%) scale(1.22); }
      100% { transform: translate(45%, -8%) scale(1.05); }
    }

    @keyframes liquidFloat3 {
      0% { transform: translate(0%, 0%) scale(1.05); }
      50% { transform: translate(-55%, 16%) scale(0.92); }
      100% { transform: translate(-15%, -14%) scale(1.2); }
    }

    @keyframes liquidFloat4 {
      0% { transform: translate(15%, 5%) scale(0.95); opacity: 0.45; }
      50% { transform: translate(-50%, -18%) scale(1.18); opacity: 0.92; }
      100% { transform: translate(10%, 10%) scale(1); opacity: 0.55; }
    }

    .demo-section {
      margin-top: 18px;
      padding-top: 14px;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
    }

    .demo-divider {
      text-align: center;
      margin-bottom: 10px;
    }

    .demo-divider span {
      font-size: 9.5px;
      font-weight: 700;
      color: #94a3b8;
      letter-spacing: 0.8px;
      text-transform: uppercase;
    }

    .demo-chips-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 6px;
    }

    .gold-demo-chip {
      background: rgba(15, 23, 42, 0.65);
      border: 1px solid rgba(245, 158, 11, 0.4);
      border-radius: 16px;
      padding: 5px 8px;
      color: #fbbf24;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      transition: all 0.15s ease;
    }

    .gold-demo-chip:hover {
      background: rgba(245, 158, 11, 0.15);
      border-color: #fbbf24;
      color: #ffffff;
      transform: translateY(-1px);
    }

    /* 6. BOTTOM FOOTER */
    .login-footer {
      position: relative;
      z-index: 1;
      width: 100%;
      max-width: 1600px;
      margin: 0 auto;
      padding: 12px clamp(24px, 4vw, 64px) 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 11px;
      color: #94a3b8;
      border-top: 1px solid rgba(255, 255, 255, 0.06);
    }

    .footer-left {
      color: #94a3b8;
    }

    .footer-right {
      display: flex;
      gap: 8px;
      align-items: center;
    }

    .footer-right a {
      color: #94a3b8;
      text-decoration: none;
      transition: color 0.15s;
    }

    .footer-right a:hover {
      color: #e2e8f0;
      text-decoration: underline;
    }

    .sep {
      color: #475569;
    }

    /* 7. RESPONSIVE BREAKPOINTS */
    @media (max-width: 1024px) {
      .login-content {
        grid-template-columns: 1fr;
        justify-items: center;
        gap: 36px;
        min-height: auto;
        padding-top: 36px;
        padding-bottom: 24px;
      }

      .brand-column {
        max-width: 100%;
        text-align: center;
      }

      .brand-header-group {
        justify-content: center;
      }

      .gold-slogan-divider {
        margin: 0 auto;
      }

      .feature-badges-row {
        justify-content: center;
      }

      .login-card-wrapper {
        justify-content: center;
      }
    }

    @media (max-width: 600px) {
      .login-content {
        padding: 18px 14px;
        gap: 24px;
      }

      .sedna-origin-badge {
        padding: 0;
      }

      .sedna-origin-logo {
        width: clamp(175px, 52vw, 230px);
      }

      .product-main-title {
        font-size: 23px;
      }

      .glass-login-card {
        padding: 24px 18px 20px;
        border-radius: 16px;
      }

      .feature-badges-row {
        gap: 12px;
      }

      .badge-icon-circle {
        width: 42px;
        height: 42px;
        font-size: 16px;
      }

      .utility-row {
        flex-wrap: wrap;
        gap: 8px;
      }

      .demo-chips-grid {
        grid-template-columns: repeat(auto-fit, minmax(84px, 1fr));
      }

      .login-footer {
        flex-direction: column;
        gap: 8px;
        text-align: center;
        padding: 12px 14px 16px;
      }

      .footer-right {
        flex-wrap: wrap;
        justify-content: center;
      }
    }

    @media (max-width: 380px) {
      .sedna-origin-logo {
        width: 165px;
      }

      .product-main-title {
        font-size: 20px;
        letter-spacing: 1.5px;
      }

      .red-initial {
        font-size: 26px;
      }
    }
  `],
})
export class LoginComponent {
  private auth = inject(AuthService);
  private transition = inject(LoginTransitionService);

  @ViewChild('brandOrigin') brandOrigin?: ElementRef<HTMLImageElement>;
  @ViewChild('passwordWrap') passwordWrap?: ElementRef<HTMLDivElement>;
  @ViewChild('passwordInput') passwordInput?: ElementRef<HTMLInputElement>;
  @ViewChild('wrongWipe') wrongWipe?: ElementRef<HTMLDivElement>;

  email = 'admin@sednainfosystems.com';
  password = 'SednaAdmin@2026!';
  rememberMe = true;
  showPassword = signal(false);
  wrongPasswordAnim = signal(false);
  loading = signal(false);
  errorMessage = signal('');
  eyeOffsetX = signal(0);
  eyeOffsetY = signal(0);
  private wrongTimer: ReturnType<typeof setTimeout> | null = null;
  private wrongWipeAnimation: Animation | null = null;

  togglePasswordVisibility() {
    const next = !this.showPassword();
    this.showPassword.set(next);
    if (next) {
      // Aim pupil leftward along the light beam toward the revealed text
      this.eyeOffsetX.set(-2.2);
      this.eyeOffsetY.set(0);
    } else {
      this.eyeOffsetX.set(0);
      this.eyeOffsetY.set(0);
      this.passwordWrap?.nativeElement.style.setProperty('--beam-tilt', '0px');
    }
  }

  onPasswordMouseMove(event: MouseEvent) {
    const el = this.passwordWrap?.nativeElement;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const eyeX = rect.right - 22;
    const eyeY = rect.top + rect.height / 2;
    const dx = Math.max(-1, Math.min(1, (event.clientX - eyeX) / (rect.width * 0.6)));
    const dy = Math.max(-1, Math.min(1, (event.clientY - eyeY) / 48));

    const open = this.showPassword();
    this.eyeOffsetX.set(Number((open ? -1.4 + dx * 1.1 : dx * 1.6).toFixed(2)));
    this.eyeOffsetY.set(Number((dy * 1.4).toFixed(2)));
    if (open) {
      el.style.setProperty('--beam-tilt', `${Math.round(dy * 16)}px`);
    }
  }

  onPasswordMouseLeave() {
    this.eyeOffsetX.set(this.showPassword() ? -2.2 : 0);
    this.eyeOffsetY.set(0);
    this.passwordWrap?.nativeElement.style.setProperty('--beam-tilt', '0px');
  }

  isTransitionOverlayActive = computed(() => {
    const s = this.transition.state();
    return s !== 'IDLE' && s !== 'LOGIN_ERROR' && s !== 'CANCELLED';
  });

  fillDemo(role: 'admin' | 'sales' | 'accounts') {
    if (role === 'admin') {
      this.email = 'admin@sednainfosystems.com';
      this.password = 'SednaAdmin@2026!';
    } else if (role === 'sales') {
      this.email = 'sales@sednainfosystems.com';
      this.password = 'SednaSales@2026!';
    } else if (role === 'accounts') {
      this.email = 'accounts@sednainfosystems.com';
      this.password = 'SednaAccounts@2026!';
    }
  }

  onSubmit() {
    if (this.loading() || this.isTransitionOverlayActive()) {
      return;
    }

    if (!this.email || !this.password) {
      this.errorMessage.set('Please provide both email and password.');
      return;
    }

    this.loading.set(true);
    this.errorMessage.set('');
    this.dismissWrongPasswordEffect();

    const rect =
      this.brandOrigin?.nativeElement.getBoundingClientRect() ??
      new DOMRect(window.innerWidth * 0.15, window.innerHeight * 0.2, 240, 92);

    this.auth.login({ email: this.email, password: this.password }).subscribe({
      next: () => {
        const runId = this.transition.start(rect);
        this.transition.markAuthSuccess(runId);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(err.error?.error || 'Login failed. Please verify credentials.');
        this.triggerWrongPasswordEffect();
      },
    });
  }

  private triggerWrongPasswordEffect() {
    this.dismissWrongPasswordEffect();
    this.showPassword.set(false);
    this.eyeOffsetX.set(0);
    this.eyeOffsetY.set(0);

    this.wrongTimer = setTimeout(() => {
      this.wrongPasswordAnim.set(true);
      const wipeEl = this.wrongWipe?.nativeElement;
      if (!wipeEl) return;

      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      this.wrongWipeAnimation?.cancel();

      if (reduced) {
        wipeEl.style.clipPath = 'inset(0 0 0 0)';
        wipeEl.style.opacity = '1';
        this.wrongTimer = setTimeout(() => {
          this.password = '';
          this.dismissWrongPasswordEffect();
        }, 1200);
        return;
      }

      this.wrongWipeAnimation = wipeEl.animate(
        [
          { clipPath: 'inset(0 0 0 100%)', opacity: 0.92, offset: 0, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
          { clipPath: 'inset(0 0 0 0%)', opacity: 1, offset: 0.22, easing: 'linear' },
          { clipPath: 'inset(0 0 0 0%)', opacity: 1, offset: 0.76, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' },
          { clipPath: 'inset(0 100% 0 0%)', opacity: 0.85, offset: 0.99, easing: 'linear' },
          { clipPath: 'inset(0 100% 0 0%)', opacity: 0, offset: 1 },
        ],
        { duration: 1900, easing: 'linear', fill: 'none' }
      );

      this.wrongTimer = setTimeout(() => {
        // Clear wrong password cleanly right as the red wipe sweeps away (matching video frame 00:02)
        this.password = '';
      }, 1520);

      this.wrongWipeAnimation.onfinish = () => {
        this.wrongPasswordAnim.set(false);
        this.wrongWipeAnimation = null;
        this.passwordInput?.nativeElement?.focus();
      };
    }, 0);
  }

  dismissWrongPasswordEffect() {
    if (this.wrongTimer) {
      clearTimeout(this.wrongTimer);
      this.wrongTimer = null;
    }
    this.wrongWipeAnimation?.cancel();
    this.wrongWipeAnimation = null;
    if (this.wrongPasswordAnim()) {
      this.wrongPasswordAnim.set(false);
    }
    const wipeEl = this.wrongWipe?.nativeElement;
    if (wipeEl) {
      wipeEl.style.clipPath = '';
      wipeEl.style.opacity = '';
    }
  }

  private http = inject(HttpClient);
  forgotOpen = signal(false);
  forgotStep = signal<1 | 2>(1);
  forgotLoading = signal(false);
  forgotMsg = signal<string | null>(null);
  forgotError = signal<string | null>(null);
  forgotEmail = '';
  forgotOtp = '';
  forgotNewPassword = '';

  openForgotModal() {
    this.forgotEmail = this.email || '';
    this.forgotOtp = '';
    this.forgotNewPassword = '';
    this.forgotStep.set(1);
    this.forgotMsg.set(null);
    this.forgotError.set(null);
    this.forgotOpen.set(true);
  }

  sendResetOtp() {
    this.forgotError.set(null);
    this.forgotMsg.set(null);
    if (!this.forgotEmail.trim()) {
      this.forgotError.set('Please enter your email address.');
      return;
    }
    this.forgotLoading.set(true);
    this.http.post<any>('/api/v1/auth/forgot-password', { email: this.forgotEmail.trim() }).subscribe({
      next: (res) => {
        this.forgotLoading.set(false);
        this.forgotMsg.set(res?.message || 'OTP sent to your email.');
        this.forgotStep.set(2);
      },
      error: (err) => {
        this.forgotLoading.set(false);
        this.forgotError.set(err?.error?.message || 'Failed to send OTP.');
      },
    });
  }

  submitResetPassword() {
    this.forgotError.set(null);
    this.forgotMsg.set(null);
    if (!this.forgotOtp.trim() || this.forgotNewPassword.length < 6) {
      this.forgotError.set('Enter the 6-digit OTP and a password of at least 6 characters.');
      return;
    }
    this.forgotLoading.set(true);
    this.http
      .post<any>('/api/v1/auth/reset-password', {
        email: this.forgotEmail.trim(),
        otp: this.forgotOtp.trim(),
        newPassword: this.forgotNewPassword,
      })
      .subscribe({
        next: (res) => {
          this.forgotLoading.set(false);
          this.forgotMsg.set(res?.message || 'Password reset successfully!');
          setTimeout(() => this.forgotOpen.set(false), 1200);
        },
        error: (err) => {
          this.forgotLoading.set(false);
          this.forgotError.set(err?.error?.message || 'Invalid or expired OTP.');
        },
      });
  }
}
