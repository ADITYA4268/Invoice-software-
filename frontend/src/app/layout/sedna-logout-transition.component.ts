import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import { LogoutTransitionService } from '../core/services/logout-transition.service';

@Component({
  selector: 'app-sedna-logout-transition',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (transition.isActive()) {
      <div
        class="sedna-logout-root"
        role="status"
        aria-live="polite"
        aria-label="Signing out safely"
      >
        <div #backdrop class="sedna-logout-backdrop">
          <div class="sedna-logout-aura" aria-hidden="true"></div>
          <div class="sedna-logout-grid" aria-hidden="true"></div>
          <div #originOrb class="sedna-logout-orb" aria-hidden="true"></div>

          <!-- Executive Glassmorphic Sign-Out Card -->
          <div #centerStage class="logout-stage-card">
            <div class="logout-logo-pill" #logoPill>
              <img src="/images/sedna-logo.png" alt="Sedna Technologies" class="logout-logo-img" />
            </div>

            <div class="logout-emblem-wrap">
              <div #pulseHalo class="logout-halo" aria-hidden="true"></div>
              <svg class="logout-ring-svg" viewBox="0 0 120 120" fill="none" aria-hidden="true">
                <defs>
                  <linearGradient id="logoutRingGrad" x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#38bdf8" />
                    <stop offset="50%" stop-color="#10b981" />
                    <stop offset="100%" stop-color="#f59e0b" />
                  </linearGradient>
                </defs>
                <!-- Subtle track circle -->
                <circle
                  cx="60"
                  cy="60"
                  r="48"
                  stroke="rgba(255,255,255,0.12)"
                  stroke-width="4"
                />
                <!-- Animated gradient sweep circle -->
                <circle
                  #ringPath
                  cx="60"
                  cy="60"
                  r="48"
                  stroke="url(#logoutRingGrad)"
                  stroke-width="4.5"
                  stroke-linecap="round"
                  transform="rotate(-90 60 60)"
                />
                <!-- Crisp Checkmark -->
                <path
                  #checkShortLeg
                  d="M40 61L53 74"
                  stroke="#ffffff"
                  stroke-width="6.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
                <path
                  #checkLongLeg
                  d="M53 74L81 45"
                  stroke="#6ee7b7"
                  stroke-width="6.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </div>

            <h2 #titleEl class="logout-title">Signed Out Safely</h2>
            <p #subEl class="logout-subtitle">Your Sedna session has been secured. See you soon!</p>

            <div #progressWrap class="logout-progress-track">
              <div #progressBar class="logout-progress-fill"></div>
            </div>
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .sedna-logout-root {
        position: fixed;
        inset: 0;
        z-index: 99999;
        pointer-events: all;
        overflow: hidden;
        user-select: none;
      }

      .sedna-logout-backdrop {
        position: absolute;
        inset: 0;
        background:
          radial-gradient(circle at 18% 20%, rgba(16, 185, 129, 0.2), transparent 46%),
          radial-gradient(circle at 82% 80%, rgba(245, 158, 11, 0.18), transparent 48%),
          radial-gradient(circle at 50% 45%, rgba(37, 99, 235, 0.26), transparent 62%),
          linear-gradient(135deg, #050d1a 0%, #0b1b32 52%, #111827 100%);
        display: grid;
        place-items: center;
        padding: 20px;
        will-change: clip-path, opacity;
      }

      .sedna-logout-aura {
        position: absolute;
        inset: -20%;
        background:
          radial-gradient(circle at 48% 48%, rgba(56, 189, 248, 0.14), transparent 36%),
          radial-gradient(circle at 58% 42%, rgba(16, 185, 129, 0.12), transparent 44%);
        filter: blur(36px);
        pointer-events: none;
      }

      .sedna-logout-grid {
        position: absolute;
        inset: 0;
        opacity: 0.12;
        background-image:
          linear-gradient(to right, rgba(255, 255, 255, 0.08) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(255, 255, 255, 0.08) 1px, transparent 1px);
        background-size: 52px 52px;
        mask-image: radial-gradient(circle at center, black 25%, transparent 76%);
        pointer-events: none;
      }

      .sedna-logout-orb {
        position: fixed;
        width: 64px;
        height: 64px;
        border-radius: 50%;
        pointer-events: none;
        transform: translate(-50%, -50%) scale(0.4);
        background: radial-gradient(
          circle,
          rgba(255, 255, 255, 0.94) 0%,
          rgba(56, 189, 248, 0.7) 45%,
          rgba(16, 185, 129, 0) 76%
        );
        box-shadow:
          0 0 32px rgba(56, 189, 248, 0.55),
          0 0 72px rgba(16, 185, 129, 0.35);
        will-change: transform, opacity;
      }

      .logout-stage-card {
        position: relative;
        width: 410px;
        max-width: 92vw;
        padding: 36px 32px 30px;
        border-radius: 22px;
        background: rgba(15, 23, 42, 0.68);
        backdrop-filter: blur(18px);
        -webkit-backdrop-filter: blur(18px);
        border: 1px solid rgba(255, 255, 255, 0.14);
        box-shadow:
          0 28px 70px rgba(2, 6, 23, 0.65),
          inset 0 1px 0 rgba(255, 255, 255, 0.16);
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        color: #f8fafc;
        will-change: transform, opacity;
      }

      .logout-logo-pill {
        background: #ffffff;
        padding: 7px 16px;
        border-radius: 12px;
        box-shadow: 0 8px 22px rgba(2, 6, 23, 0.35);
        margin-bottom: 22px;
      }

      .logout-logo-img {
        height: 30px;
        width: auto;
        display: block;
      }

      .logout-emblem-wrap {
        position: relative;
        width: 112px;
        height: 112px;
        display: grid;
        place-items: center;
        margin-bottom: 18px;
      }

      .logout-halo {
        position: absolute;
        inset: 6px;
        border-radius: 50%;
        background: radial-gradient(circle, rgba(16, 185, 129, 0.32), transparent 68%);
        pointer-events: none;
      }

      .logout-ring-svg {
        width: 112px;
        height: 112px;
        position: relative;
        z-index: 1;
      }

      .logout-title {
        margin: 0 0 8px;
        font-size: 24px;
        font-weight: 800;
        letter-spacing: -0.02em;
        color: #ffffff;
      }

      .logout-subtitle {
        margin: 0 0 22px;
        font-size: 13.5px;
        line-height: 1.5;
        color: #94a3b8;
        max-width: 300px;
      }

      .logout-progress-track {
        width: 100%;
        height: 4px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.1);
        overflow: hidden;
      }

      .logout-progress-fill {
        width: 100%;
        height: 100%;
        border-radius: 999px;
        background: linear-gradient(90deg, #38bdf8, #10b981, #f59e0b);
        transform-origin: left center;
        transform: scaleX(0);
      }
    `,
  ],
})
export class SednaLogoutTransitionComponent implements OnDestroy {
  readonly transition = inject(LogoutTransitionService);

  private readonly backdropRef = viewChild<ElementRef<HTMLDivElement>>('backdrop');
  private readonly orbRef = viewChild<ElementRef<HTMLDivElement>>('originOrb');
  private readonly centerRef = viewChild<ElementRef<HTMLDivElement>>('centerStage');
  private readonly haloRef = viewChild<ElementRef<HTMLDivElement>>('pulseHalo');
  private readonly ringRef = viewChild<ElementRef<SVGCircleElement>>('ringPath');
  private readonly shortLegRef = viewChild<ElementRef<SVGPathElement>>('checkShortLeg');
  private readonly longLegRef = viewChild<ElementRef<SVGPathElement>>('checkLongLeg');
  private readonly titleRef = viewChild<ElementRef<HTMLHeadingElement>>('titleEl');
  private readonly subRef = viewChild<ElementRef<HTMLParagraphElement>>('subEl');
  private readonly progressBarRef = viewChild<ElementRef<HTMLDivElement>>('progressBar');

  private timers: ReturnType<typeof setTimeout>[] = [];
  private animations: Animation[] = [];
  private lastPlayedState: string | null = null;

  constructor() {
    effect(() => {
      const state = this.transition.state();
      const backdrop = this.backdropRef()?.nativeElement;
      if (state === 'EXPANDING' && backdrop && this.lastPlayedState !== 'EXPANDING') {
        this.lastPlayedState = 'EXPANDING';
        this.playLogoutSequence();
      } else if (state === 'IDLE') {
        this.lastPlayedState = null;
        this.clearRunners();
      }
    });
  }

  private playLogoutSequence(): void {
    this.clearRunners();

    const backdrop = this.backdropRef()?.nativeElement;
    const orb = this.orbRef()?.nativeElement;
    const centerStage = this.centerRef()?.nativeElement;
    const halo = this.haloRef()?.nativeElement;
    const ring = this.ringRef()?.nativeElement;
    const shortLeg = this.shortLegRef()?.nativeElement;
    const longLeg = this.longLegRef()?.nativeElement;
    const titleEl = this.titleRef()?.nativeElement;
    const subEl = this.subRef()?.nativeElement;
    const progressBar = this.progressBarRef()?.nativeElement;

    if (!backdrop) return;

    const rect = this.transition.originRect();
    const ox = rect ? rect.left + rect.width / 2 : 36;
    const oy = rect ? rect.top + rect.height / 2 : window.innerHeight - 44;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const maxRadius = Math.ceil(
      Math.hypot(Math.max(ox, vw - ox), Math.max(oy, vh - oy))
    );

    if (orb) {
      orb.style.left = `${ox}px`;
      orb.style.top = `${oy}px`;
      this.animations.push(
        orb.animate(
          [
            { transform: 'translate(-50%, -50%) scale(0.35)', opacity: 0.95 },
            { transform: 'translate(-50%, -50%) scale(2.8)', opacity: 0 },
          ],
          { duration: 480, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' }
        )
      );
    }

    // 1. Smooth circular iris expansion from Sign Out button
    this.animations.push(
      backdrop.animate(
        [
          { clipPath: `circle(0px at ${ox}px ${oy}px)` },
          { clipPath: `circle(${maxRadius}px at ${ox}px ${oy}px)` },
        ],
        { duration: 460, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
      )
    );

    // 2. Glassmorphic card entrance
    if (centerStage) {
      this.animations.push(
        centerStage.animate(
          [
            { opacity: 0, transform: 'translateY(18px) scale(0.92)' },
            { opacity: 1, transform: 'translateY(0) scale(1)' },
          ],
          { duration: 420, delay: 180, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'both' }
        )
      );
    }

    if (halo) {
      this.animations.push(
        halo.animate(
          [
            { transform: 'scale(0.65)', opacity: 0 },
            { transform: 'scale(1.15)', opacity: 0.95, offset: 0.55 },
            { transform: 'scale(1)', opacity: 0.7 },
          ],
          { duration: 680, delay: 260, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'both' }
        )
      );
    }

    // 3. SVG ring + checkmark stroke draw
    if (ring) {
      const ringLen = Math.ceil(2 * Math.PI * 48);
      ring.style.strokeDasharray = `${ringLen}`;
      ring.style.strokeDashoffset = `${ringLen}`;
      this.animations.push(
        ring.animate(
          [{ strokeDashoffset: ringLen }, { strokeDashoffset: 0 }],
          { duration: 520, delay: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
        )
      );
    }

    const shortLen = this.prepareStroke(shortLeg, 1);
    const longLen = this.prepareStroke(longLeg, 1);

    if (shortLeg) {
      this.animations.push(
        shortLeg.animate(
          [{ strokeDashoffset: shortLen, opacity: 0.7 }, { strokeDashoffset: 0, opacity: 1 }],
          { duration: 180, delay: 470, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
        )
      );
    }

    if (longLeg) {
      this.animations.push(
        longLeg.animate(
          [{ strokeDashoffset: longLen, opacity: 0.95 }, { strokeDashoffset: 0, opacity: 1 }],
          { duration: 260, delay: 620, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' }
        )
      );
    }

    if (titleEl) {
      this.animations.push(
        titleEl.animate(
          [
            { opacity: 0, transform: 'translateY(8px)' },
            { opacity: 1, transform: 'translateY(0)' },
          ],
          { duration: 320, delay: 420, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'both' }
        )
      );
    }

    if (subEl) {
      this.animations.push(
        subEl.animate(
          [
            { opacity: 0, transform: 'translateY(8px)' },
            { opacity: 1, transform: 'translateY(0)' },
          ],
          { duration: 320, delay: 500, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'both' }
        )
      );
    }

    if (progressBar) {
      this.animations.push(
        progressBar.animate(
          [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
          { duration: 1050, delay: 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
        )
      );
    }

    // 4. Commit auth logout & navigate to /login while screen is cleanly covered
    this.timers.push(
      setTimeout(() => {
        this.transition.commitNavigation();
      }, 950)
    );

    // 5. Cross-dissolve cleanly onto /login
    this.timers.push(
      setTimeout(() => {
        this.transition.markFading();

        if (centerStage) {
          this.animations.push(
            centerStage.animate(
              [
                { opacity: 1, transform: 'scale(1)' },
                { opacity: 0, transform: 'scale(0.95) translateY(-8px)' },
              ],
              { duration: 320, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' }
            )
          );
        }

        const overlayExit = backdrop.animate(
          [{ opacity: 1 }, { opacity: 0 }],
          {
            duration: 420,
            delay: 80,
            easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
            fill: 'forwards',
          }
        );
        this.animations.push(overlayExit);
        overlayExit.onfinish = () => {
          this.transition.finish();
        };
      }, 1480)
    );
  }

  private prepareStroke(path: SVGPathElement | undefined, hiddenRatio: number): number {
    if (!path) return 60;
    const len = Math.ceil(path.getTotalLength?.() || 60);
    path.style.strokeDasharray = `${len}`;
    path.style.strokeDashoffset = `${len * hiddenRatio}`;
    return len;
  }

  private clearRunners(): void {
    for (const timer of this.timers) {
      clearTimeout(timer);
    }
    this.timers = [];
    for (const anim of this.animations) {
      anim.cancel();
    }
    this.animations = [];
  }

  ngOnDestroy(): void {
    this.clearRunners();
  }
}
