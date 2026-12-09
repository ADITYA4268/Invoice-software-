import { Injectable, computed, signal } from '@angular/core';

export type LogoutTransitionState = 'IDLE' | 'EXPANDING' | 'FADING';

@Injectable({
  providedIn: 'root',
})
export class LogoutTransitionService {
  readonly state = signal<LogoutTransitionState>('IDLE');
  readonly originRect = signal<DOMRect | null>(null);
  readonly isActive = computed(() => this.state() !== 'IDLE');

  private activeCommitCb: (() => void) | null = null;
  private commitTimer: ReturnType<typeof setTimeout> | null = null;

  /**
   * Starts the smooth logout transition from the trigger button's bounding box.
   * Executes `onCommit` once the backdrop fully covers the viewport so the route
   * switches cleanly to `/login` underneath the opaque overlay.
   */
  start(rect: DOMRect | null, onCommit: () => void): void {
    if (this.isActive()) {
      return;
    }

    const fallbackRect =
      typeof window !== 'undefined'
        ? new DOMRect(36, window.innerHeight - 44, 34, 34)
        : new DOMRect(36, 600, 34, 34);

    this.originRect.set(rect && (rect.width > 0 || rect.height > 0) ? rect : fallbackRect);
    this.activeCommitCb = onCommit;
    this.state.set('EXPANDING');
  }

  /**
   * Invoked by the overlay component at the midpoint of the opaque phase to
   * clear auth credentials and navigate to `/login`.
   */
  commitNavigation(): void {
    if (this.activeCommitCb) {
      const cb = this.activeCommitCb;
      this.activeCommitCb = null;
      cb();
    }
  }

  markFading(): void {
    if (this.state() === 'EXPANDING') {
      this.state.set('FADING');
    }
  }

  finish(): void {
    if (this.commitTimer) {
      clearTimeout(this.commitTimer);
      this.commitTimer = null;
    }
    this.commitNavigation();
    this.state.set('IDLE');
    this.originRect.set(null);
  }
}
