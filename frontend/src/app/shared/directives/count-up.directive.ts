import { Directive, ElementRef, Input, OnChanges, OnDestroy, AfterViewInit, inject } from '@angular/core';

@Directive({
  selector: '[appCountUp]',
  standalone: true,
})
export class CountUpDirective implements AfterViewInit, OnChanges, OnDestroy {
  @Input('appCountUp') targetValue: number | string | null | undefined = 0;
  @Input() countPrefix = '';
  @Input() countSuffix = '';
  @Input() countDecimals = 0;
  @Input() countDuration = 1200;

  private el = inject(ElementRef<HTMLElement>);
  private rafId: number | null = null;
  private observer: IntersectionObserver | null = null;
  private hasAnimated = false;
  private lastRendered = '';

  ngAfterViewInit(): void {
    this.el.nativeElement.style.fontVariantNumeric = 'tabular-nums';
    if (typeof IntersectionObserver !== 'undefined') {
      this.observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting && !this.hasAnimated) {
              this.animate();
              this.observer?.disconnect();
              this.observer = null;
              break;
            }
          }
        },
        { threshold: 0.1 }
      );
      this.observer.observe(this.el.nativeElement);
    } else {
      this.animate();
    }
  }

  ngOnChanges(): void {
    if (this.hasAnimated) {
      this.animate();
    }
  }

  ngOnDestroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    this.observer?.disconnect();
  }

  private animate(): void {
    const raw = Number(this.targetValue ?? 0);
    const target = Number.isFinite(raw) ? raw : 0;

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }

    this.hasAnimated = true;
    const duration = Math.max(200, this.countDuration);
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // easeOutQuart for smooth deceleration
      const eased = 1 - Math.pow(1 - progress, 4);
      const current = target * eased;

      const formatted = current.toLocaleString('en-IN', {
        minimumFractionDigits: this.countDecimals,
        maximumFractionDigits: this.countDecimals,
      });

      const nextText = `${this.countPrefix}${formatted}${this.countSuffix}`;
      if (nextText !== this.lastRendered) {
        this.el.nativeElement.textContent = nextText;
        this.lastRendered = nextText;
      }

      if (progress < 1) {
        this.rafId = requestAnimationFrame(step);
      } else {
        const finalFormatted = target.toLocaleString('en-IN', {
          minimumFractionDigits: this.countDecimals,
          maximumFractionDigits: this.countDecimals,
        });
        const finalText = `${this.countPrefix}${finalFormatted}${this.countSuffix}`;
        this.el.nativeElement.textContent = finalText;
        this.lastRendered = finalText;
        this.rafId = null;
      }
    };

    this.rafId = requestAnimationFrame(step);
  }
}
