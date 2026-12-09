import {
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { LoginTransitionService } from '../../core/services/login-transition.service';

@Component({
  selector: 'app-sedna-login-transition',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (isVisible()) {
      <div
        class="sedna-transition"
        [class.sedna-transition--fading-out]="transition.fadingToDashboard() || isErrorDismissing()"
        [class.sedna-transition--no-pointer]="transition.fadingToDashboard()"
        aria-live="polite"
        aria-label="Signing in to Sedna Technologies"
      >
        <!-- Radial white wash expanding smoothly from original #brandOrigin position -->
        <div
          #washLayer
          class="sedna-transition__wash"
          [style.--origin-x.px]="originCenterX()"
          [style.--origin-y.px]="originCenterY()"
          [style.--wash-radius.px]="maxWashRadius()"
        ></div>

        <!-- Stage 1 & 2: Original transparent SEDNA logo traveling cleanly from #brandOrigin to viewport center -->
        <div
          #travelBrand
          class="sedna-transition__brand"
          [style.width.px]="centerLogoWidth()"
          [style.height.px]="centerLogoHeight()"
        >
          <img
            src="/images/sedna-logo.png"
            alt="Sedna Technologies"
            class="sedna-transition__img"
            decoding="sync"
          />
        </div>

        <!-- Stage 3–6: Refold-inspired crisp geometric unfold on pure white -->
        <div
          #centeredStage
          class="sedna-transition__stage"
          [style.width.px]="centerLogoWidth()"
          [style.height.px]="centerLogoHeight()"
        >
          <!-- Golden Anchor Ribbon (matches Refold's crisp horizontal bar fold moment) -->
          <div #anchorBar class="sedna-transition__anchor-bar" aria-hidden="true"></div>

          <!-- Wordmark letters (exact aligned /images/sedna-logo.png slices animated via WAAPI) -->
          <div class="sedna-transition__wordmark">
            <img
              #letterS
              src="/images/sedna-logo.png"
              alt=""
              class="sedna-transition__logo-part sedna-transition__part--s"
            />
            <img
              #letterE
              src="/images/sedna-logo.png"
              alt=""
              class="sedna-transition__logo-part sedna-transition__part--e"
            />
            <img
              #letterD
              src="/images/sedna-logo.png"
              alt=""
              class="sedna-transition__logo-part sedna-transition__part--d"
            />
            <img
              #letterN
              src="/images/sedna-logo.png"
              alt=""
              class="sedna-transition__logo-part sedna-transition__part--n"
            />
            <img
              #letterA
              src="/images/sedna-logo.png"
              alt=""
              class="sedna-transition__logo-part sedna-transition__part--a"
            />
          </div>

          <!-- Tagline (# START # SUSTAIN # SUCCEED) exact aligned PNG slices -->
          <div class="sedna-transition__tagline">
            <img #tagH1 src="/images/sedna-logo.png" alt="" class="sedna-transition__tagline-part sedna-transition__tag--hash1" />
            <img #tagStart src="/images/sedna-logo.png" alt="" class="sedna-transition__tagline-part sedna-transition__tag--start" />
            <img #tagH2 src="/images/sedna-logo.png" alt="" class="sedna-transition__tagline-part sedna-transition__tag--hash2" />
            <img #tagSustain src="/images/sedna-logo.png" alt="" class="sedna-transition__tagline-part sedna-transition__tag--sustain" />
            <img #tagH3 src="/images/sedna-logo.png" alt="" class="sedna-transition__tagline-part sedna-transition__tag--hash3" />
            <img #tagSucceed src="/images/sedna-logo.png" alt="" class="sedna-transition__tagline-part sedna-transition__tag--succeed" />
          </div>

          <!-- Final crisp unclipped assembly -->
          <img
            #finalImg
            src="/images/sedna-logo.png"
            alt="Sedna Technologies — # Start # Sustain # Succeed"
            class="sedna-transition__final-img"
            [class.is-visible]="finalLogoAssembled()"
          />
        </div>

        @if (transition.waitingForServer()) {
          <div class="sedna-transition__server-wait">
            <span class="sedna-transition__spinner"></span>
            <span>Completing sign-in...</span>
          </div>
        }
      </div>
    }
  `,
  styles: [`
    .sedna-transition {
      position: fixed;
      inset: 0;
      z-index: 9999;
      pointer-events: all;
      overflow: hidden;
      opacity: 1;
      transition: opacity 0.28s cubic-bezier(0.4, 0, 0.2, 1) 0.04s;
      user-select: none;
    }

    .sedna-transition--fading-out {
      opacity: 0;
    }

    .sedna-transition--fading-out .sedna-transition__stage {
      opacity: 0;
      transform: translate(-50%, -55%) scale(0.95) !important;
      transition:
        opacity 0.18s cubic-bezier(0.4, 0, 0.2, 1),
        transform 0.22s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .sedna-transition--no-pointer {
      pointer-events: none;
    }

    /* Phase 1: Pure white circular wash expanding from #brandOrigin */
    .sedna-transition__wash {
      position: fixed;
      inset: 0;
      background: #ffffff;
      clip-path: circle(0px at var(--origin-x, 200px) var(--origin-y, 140px));
      will-change: clip-path;
      z-index: 1;
    }

    /* Phase 1 & 2: Traveling original transparent logo */
    .sedna-transition__brand {
      position: fixed;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      transform-origin: center center;
      background: transparent;
      padding: 0;
      z-index: 3;
      will-change: transform, opacity, clip-path;
      pointer-events: none;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .sedna-transition__img,
    .sedna-transition__final-img {
      width: 100%;
      height: 100%;
      object-fit: contain;
      display: block;
    }

    /* Centered Refold-style Stage */
    .sedna-transition__stage {
      position: fixed;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      opacity: 1;
      z-index: 4;
      pointer-events: none;
      will-change: transform, opacity;
      transition:
        opacity 0.36s cubic-bezier(0.4, 0, 0.2, 1),
        transform 0.42s cubic-bezier(0.4, 0, 0.2, 1);
    }

    /* Sleek yellow-gold geometric ribbon bar corresponding to E center stroke (x: 23.6%..40.3%, y: 29%..39%) */
    .sedna-transition__anchor-bar {
      position: absolute;
      left: 23.6%;
      top: 29.2%;
      width: 16.6%;
      height: 9.8%;
      border-radius: 999px;
      background: #FDBA05;
      opacity: 0;
      transform-origin: center center;
      will-change: transform, opacity;
      z-index: 5;
    }

    .sedna-transition__wordmark,
    .sedna-transition__tagline,
    .sedna-transition__final-img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
    }

    .sedna-transition__logo-part,
    .sedna-transition__tagline-part {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: contain;
      opacity: 0;
      will-change: clip-path, transform, opacity;
    }

    /* Static base regions (385 x 147 exact boundaries) */
    .sedna-transition__part--s { clip-path: inset(0% 77.4% 30% 0%); }
    .sedna-transition__part--e { clip-path: inset(0% 58.6% 30% 22.6%); }
    .sedna-transition__part--d { clip-path: inset(0% 39.5% 30% 41.4%); }
    .sedna-transition__part--n { clip-path: inset(0% 20.4% 30% 60.5%); }
    .sedna-transition__part--a { clip-path: inset(0% 0% 30% 79.6%); }

    .sedna-transition__tag--hash1 { clip-path: inset(70% 91.2% 0% 0%); }
    .sedna-transition__tag--start { clip-path: inset(70% 69.2% 0% 8.8%); }
    .sedna-transition__tag--hash2 { clip-path: inset(70% 64.2% 0% 30.8%); }
    .sedna-transition__tag--sustain { clip-path: inset(70% 35.8% 0% 35.8%); }
    .sedna-transition__tag--hash3 { clip-path: inset(70% 30.8% 0% 64.2%); }
    .sedna-transition__tag--succeed { clip-path: inset(70% 0% 0% 69.2%); }

    .sedna-transition__final-img {
      z-index: 6;
      opacity: 0;
      transition: opacity 0.18s ease;
    }

    .sedna-transition__final-img.is-visible {
      opacity: 1;
    }

    /* Subtle server-wait pill (shown only if auth API > 5.4s) */
    .sedna-transition__server-wait {
      position: fixed;
      left: 50%;
      top: calc(50% + 120px);
      transform: translateX(-50%);
      z-index: 7;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 13px;
      font-weight: 600;
      color: #475569;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      padding: 6px 14px;
      border-radius: 9999px;
      box-shadow: 0 2px 8px rgba(15, 23, 42, 0.06);
    }

    .sedna-transition__spinner {
      width: 14px;
      height: 14px;
      border: 2px solid #cbd5e1;
      border-top-color: #264798;
      border-radius: 50%;
      animation: sednaSpin 0.7s linear infinite;
    }

    @keyframes sednaSpin {
      to { transform: rotate(360deg); }
    }

    @media (prefers-reduced-motion: reduce) {
      .sedna-transition,
      .sedna-transition__final-img {
        transition-duration: 0.15s !important;
      }
    }
  `],
})
export class SednaLoginTransitionComponent implements OnInit, OnDestroy {
  transition = inject(LoginTransitionService);

  @ViewChild('washLayer') washLayer?: ElementRef<HTMLDivElement>;
  @ViewChild('travelBrand') travelBrand?: ElementRef<HTMLDivElement>;
  @ViewChild('centeredStage') centeredStage?: ElementRef<HTMLDivElement>;
  @ViewChild('anchorBar') anchorBar?: ElementRef<HTMLDivElement>;
  @ViewChild('letterS') letterS?: ElementRef<HTMLImageElement>;
  @ViewChild('letterE') letterE?: ElementRef<HTMLImageElement>;
  @ViewChild('letterD') letterD?: ElementRef<HTMLImageElement>;
  @ViewChild('letterN') letterN?: ElementRef<HTMLImageElement>;
  @ViewChild('letterA') letterA?: ElementRef<HTMLImageElement>;
  @ViewChild('tagH1') tagH1?: ElementRef<HTMLImageElement>;
  @ViewChild('tagStart') tagStart?: ElementRef<HTMLImageElement>;
  @ViewChild('tagH2') tagH2?: ElementRef<HTMLImageElement>;
  @ViewChild('tagSustain') tagSustain?: ElementRef<HTMLImageElement>;
  @ViewChild('tagH3') tagH3?: ElementRef<HTMLImageElement>;
  @ViewChild('tagSucceed') tagSucceed?: ElementRef<HTMLImageElement>;

  private timers: ReturnType<typeof setTimeout>[] = [];
  private animations: Animation[] = [];
  private currentScheduledRunId = 0;

  finalLogoAssembled = signal<boolean>(false);

  isVisible = computed(() => this.transition.state() !== 'IDLE');
  isErrorDismissing = computed(
    () => this.transition.state() === 'LOGIN_ERROR' || this.transition.state() === 'CANCELLED'
  );

  originCenterX = computed(() => this.transition.originRect()?.centerX ?? window.innerWidth / 2);
  originCenterY = computed(() => this.transition.originRect()?.centerY ?? window.innerHeight / 2);

  maxWashRadius = computed(() => {
    const cx = this.originCenterX();
    const cy = this.originCenterY();
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
    return (
      Math.ceil(
        Math.max(
          Math.hypot(cx, cy),
          Math.hypot(vw - cx, cy),
          Math.hypot(cx, vh - cy),
          Math.hypot(vw - cx, vh - cy)
        )
      ) + 40
    );
  });

  centerLogoWidth = computed(() => {
    if (typeof window === 'undefined') return 385;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const byWidth = Math.min(440, Math.max(220, vw * 0.34));
    const byHeight = vh * 0.56 * (385 / 147);
    return Math.round(Math.min(byWidth, byHeight, vw - 48));
  });

  centerLogoHeight = computed(() => Math.round(this.centerLogoWidth() * (147 / 385)));

  constructor() {
    effect(() => {
      const state = this.transition.state();
      const runId = this.transition.getRunId();

      if (state === 'ORIGIN_REVEAL' && runId !== this.currentScheduledRunId) {
        this.currentScheduledRunId = runId;
        this.finalLogoAssembled.set(false);
        requestAnimationFrame(() => this.runSequence(runId));
      } else if (state === 'LOGIN_ERROR' || state === 'CANCELLED' || state === 'IDLE') {
        this.clearAllAnimations();
      }
    });
  }

  ngOnInit() {
    if (typeof Image !== 'undefined') {
      const pre = new Image();
      pre.src = '/images/sedna-logo.png';
    }
  }

  ngOnDestroy() {
    this.clearAllAnimations();
  }

  private runSequence(runId: number) {
    if (!this.transition.isActiveRun(runId)) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const washEl = this.washLayer?.nativeElement;
    const brandEl = this.travelBrand?.nativeElement;
    const stageEl = this.centeredStage?.nativeElement;
    const anchorEl = this.anchorBar?.nativeElement;
    const origin = this.transition.originRect();

    if (!washEl || !brandEl || !stageEl || !anchorEl || !origin) {
      this.transition.markAnimationCompleted(runId);
      return;
    }

    if (reducedMotion) {
      washEl.style.clipPath = `circle(${this.maxWashRadius()}px at ${origin.centerX}px ${origin.centerY}px)`;
      brandEl.style.opacity = '0';
      this.finalLogoAssembled.set(true);
      this.schedule(runId, 450, () => this.transition.markAnimationCompleted(runId));
      return;
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const dx = origin.centerX - vw / 2;
    const dy = origin.centerY - vh / 2;
    const initialScale = origin.width / this.centerLogoWidth();

    const originTransform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${initialScale})`;
    const centerTransform = `translate(-50%, -50%) scale(1)`;
    const crispEase = 'cubic-bezier(0.22, 1, 0.36, 1)';
    const snapEase = 'cubic-bezier(0.16, 1, 0.3, 1)';

    // PHASE 1: Pure white radial wash expanding smoothly from #brandOrigin
    this.track(
      washEl.animate(
        [
          { clipPath: `circle(0px at ${origin.centerX}px ${origin.centerY}px)` },
          { clipPath: `circle(${this.maxWashRadius()}px at ${origin.centerX}px ${origin.centerY}px)` },
        ],
        { duration: 340, easing: crispEase, fill: 'forwards' }
      )
    );

    // PHASE 1–2: Original transparent logo holds briefly at origin, glides smoothly to center, and folds inward
    this.track(
      brandEl.animate(
        [
          { transform: originTransform, clipPath: 'inset(0% 0% 0% 0%)', opacity: 1, offset: 0, easing: 'linear' },
          { transform: originTransform, clipPath: 'inset(0% 0% 0% 0%)', opacity: 1, offset: 0.28, easing: crispEase },
          { transform: centerTransform, clipPath: 'inset(0% 0% 0% 0%)', opacity: 1, offset: 0.76, easing: snapEase },
          { transform: centerTransform, clipPath: 'inset(29% 59.5% 61% 23.5%)', opacity: 0, offset: 1 },
        ],
        { duration: 740, easing: 'linear', fill: 'forwards' }
      )
    );

    // Golden anchor bar emerges cleanly right as brand folds in
    this.track(
      anchorEl.animate(
        [
          { opacity: 0, transform: 'translateX(40%) scaleX(0.35)', offset: 0, easing: crispEase },
          { opacity: 1, transform: 'translateX(0%) scaleX(1.18)', offset: 0.35, easing: crispEase },
          { opacity: 1, transform: 'translateX(0%) scaleX(1)', offset: 0.72, easing: crispEase },
          { opacity: 0, transform: 'translateX(0%) scaleX(0.95)', offset: 1 },
        ],
        { delay: 570, duration: 400, easing: 'linear', fill: 'forwards' }
      )
    );

    this.schedule(runId, 280, () => this.transition.setPhase(runId, 'LOGO_MOVEMENT'));
    this.schedule(runId, 740, () => this.transition.setPhase(runId, 'WORDMARK_REVEAL'));

    // PHASE 3: Crisp solid geometric unfold
    this.animateLetter(this.letterE?.nativeElement, {
      delay: 770,
      duration: 240,
      fromClip: 'inset(29% 58.6% 61% 22.6%)',
      toClip: 'inset(0% 58.6% 30% 22.6%)',
      fromTransform: 'scaleY(0.28)',
      toTransform: 'scaleY(1)',
      easing: snapEase,
    });

    this.animateLetter(this.letterS?.nativeElement, {
      delay: 865,
      duration: 255,
      fromClip: 'inset(0% 77.4% 30% 18%)',
      toClip: 'inset(0% 77.4% 30% 0%)',
      fromTransform: 'translateX(14%) scale(0.92)',
      toTransform: 'translateX(0) scale(1)',
      easing: snapEase,
    });

    this.animateLetter(this.letterD?.nativeElement, {
      delay: 1040,
      duration: 240,
      fromClip: 'inset(100% 39.5% 30% 41.4%)',
      toClip: 'inset(0% 39.5% 30% 41.4%)',
      fromTransform: 'translateY(14px) skewY(4deg)',
      toTransform: 'translateY(0) skewY(0deg)',
      easing: snapEase,
    });

    this.animateLetter(this.letterN?.nativeElement, {
      delay: 1135,
      duration: 240,
      fromClip: 'inset(100% 20.4% 30% 60.5%)',
      toClip: 'inset(0% 20.4% 30% 60.5%)',
      fromTransform: 'translateY(16px) skewY(4deg)',
      toTransform: 'translateY(0) skewY(0deg)',
      easing: snapEase,
    });

    this.animateLetter(this.letterA?.nativeElement, {
      delay: 1230,
      duration: 255,
      fromClip: 'inset(100% 0% 30% 79.6%)',
      toClip: 'inset(0% 0% 30% 79.6%)',
      fromTransform: 'translateY(18px) skewY(4deg)',
      toTransform: 'translateY(0) skewY(0deg)',
      easing: snapEase,
    });

    // PHASE 4: Tagline (# START # SUSTAIN # SUCCEED) smooth baseline unfold cascade
    this.schedule(runId, 1485, () => this.transition.setPhase(runId, 'TAGLINE_REVEAL'));

    this.animateTag(this.tagH1?.nativeElement, 1485, 135, 'inset(100% 91.2% 0% 0%)', 'inset(70% 91.2% 0% 0%)');
    this.animateTag(this.tagStart?.nativeElement, 1550, 200, 'inset(70% 91.2% 0% 8.8%)', 'inset(70% 69.2% 0% 8.8%)');
    this.animateTag(this.tagH2?.nativeElement, 1715, 135, 'inset(100% 64.2% 0% 30.8%)', 'inset(70% 64.2% 0% 30.8%)');
    this.animateTag(this.tagSustain?.nativeElement, 1780, 200, 'inset(70% 64.2% 0% 35.8%)', 'inset(70% 35.8% 0% 35.8%)');
    this.animateTag(this.tagH3?.nativeElement, 1945, 135, 'inset(100% 30.8% 0% 64.2%)', 'inset(70% 30.8% 0% 64.2%)');
    this.animateTag(this.tagSucceed?.nativeElement, 2010, 200, 'inset(70% 30.8% 0% 69.2%)', 'inset(70% 0% 0% 69.2%)');

    // PHASE 5: Crisp complete logo settlement & subtle micro-pop
    this.schedule(runId, 2220, () => {
      this.finalLogoAssembled.set(true);
      this.track(
        stageEl.animate(
          [
            { transform: 'translate(-50%, -50%) scale(1)' },
            { transform: 'translate(-50%, -50%) scale(1.016)' },
            { transform: 'translate(-50%, -50%) scale(1)' },
          ],
          { duration: 240, easing: crispEase, fill: 'none' }
        )
      );
    });

    // PHASE 6: Brief hold on pure white, then complete
    this.schedule(runId, 2420, () => this.transition.setPhase(runId, 'FINAL_HOLD'));
    this.schedule(runId, 2600, () => this.transition.markAnimationCompleted(runId));
  }

  private animateLetter(
    el: HTMLElement | undefined,
    opts: {
      delay: number;
      duration: number;
      fromClip: string;
      toClip: string;
      fromTransform: string;
      toTransform: string;
      easing: string;
    }
  ) {
    if (!el) return;
    this.track(
      el.animate(
        [
          { clipPath: opts.fromClip, transform: opts.fromTransform, opacity: 0, offset: 0 },
          { clipPath: opts.fromClip, transform: opts.fromTransform, opacity: 1, offset: 0.08 },
          { clipPath: opts.toClip, transform: opts.toTransform, opacity: 1, offset: 1 },
        ],
        {
          delay: opts.delay,
          duration: opts.duration,
          easing: opts.easing,
          fill: 'forwards',
        }
      )
    );
  }

  private animateTag(
    el: HTMLElement | undefined,
    delay: number,
    duration: number,
    fromClip: string,
    toClip: string
  ) {
    if (!el) return;
    this.track(
      el.animate(
        [
          { clipPath: fromClip, transform: 'translateY(8px)', opacity: 0, offset: 0 },
          { clipPath: fromClip, transform: 'translateY(6px)', opacity: 1, offset: 0.12 },
          { clipPath: toClip, transform: 'translateY(0px)', opacity: 1, offset: 1 },
        ],
        {
          delay,
          duration,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'forwards',
        }
      )
    );
  }

  private track(anim: Animation) {
    this.animations.push(anim);
  }

  private schedule(runId: number, delayMs: number, fn: () => void) {
    const id = setTimeout(() => {
      if (this.transition.isActiveRun(runId)) {
        fn();
      }
    }, delayMs);
    this.timers.push(id);
  }

  private clearAllAnimations() {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
    for (const a of this.animations) {
      try {
        a.cancel();
      } catch {}
    }
    this.animations = [];
  }
}
