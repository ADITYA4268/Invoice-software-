import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

export type LoginTransitionState =
  | 'IDLE'
  | 'AUTHENTICATING'
  | 'ORIGIN_REVEAL'
  | 'LOGO_MOVEMENT'
  | 'WORDMARK_REVEAL'
  | 'TAGLINE_REVEAL'
  | 'FINAL_HOLD'
  | 'TRANSITION_COMPLETE'
  | 'LOGIN_ERROR'
  | 'CANCELLED';

export interface LogoOriginRect {
  left: number;
  top: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
}

@Injectable({
  providedIn: 'root',
})
export class LoginTransitionService {
  private router = inject(Router);

  state = signal<LoginTransitionState>('IDLE');
  originRect = signal<LogoOriginRect | null>(null);
  authSucceeded = signal<boolean>(false);
  authFailed = signal<boolean>(false);
  animationCompleted = signal<boolean>(false);
  waitingForServer = signal<boolean>(false);
  fadingToDashboard = signal<boolean>(false);

  private activeRunId = 0;
  private navigatedRunId = 0;
  private fadeTimer: ReturnType<typeof setTimeout> | null = null;

  start(rect: DOMRect): number {
    this.clearTimers();
    this.activeRunId += 1;
    const runId = this.activeRunId;

    this.originRect.set({
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      centerX: rect.left + rect.width / 2,
      centerY: rect.top + rect.height / 2,
    });

    this.authSucceeded.set(false);
    this.authFailed.set(false);
    this.animationCompleted.set(false);
    this.waitingForServer.set(false);
    this.fadingToDashboard.set(false);
    this.state.set('ORIGIN_REVEAL');
    return runId;
  }

  getRunId(): number {
    return this.activeRunId;
  }

  isActiveRun(runId: number): boolean {
    return (
      runId === this.activeRunId &&
      this.state() !== 'IDLE' &&
      this.state() !== 'LOGIN_ERROR' &&
      this.state() !== 'CANCELLED'
    );
  }

  setPhase(runId: number, phase: LoginTransitionState) {
    if (!this.isActiveRun(runId)) return;
    this.state.set(phase);
  }

  markAuthSuccess(runId: number) {
    if (runId !== this.activeRunId || this.authFailed() || this.state() === 'CANCELLED') {
      return;
    }
    this.authSucceeded.set(true);
    this.waitingForServer.set(false);
    this.tryCompleteTransition(runId);
  }

  markAuthError(runId: number) {
    if (runId !== this.activeRunId) return;
    this.clearTimers();
    this.activeRunId += 1;
    this.authFailed.set(true);
    this.authSucceeded.set(false);
    this.animationCompleted.set(false);
    this.waitingForServer.set(false);
    this.fadingToDashboard.set(false);
    this.state.set('LOGIN_ERROR');

    this.fadeTimer = setTimeout(() => {
      if (this.state() === 'LOGIN_ERROR') {
        this.state.set('IDLE');
        this.originRect.set(null);
      }
    }, 320);
  }

  markAnimationCompleted(runId: number) {
    if (!this.isActiveRun(runId)) return;
    this.animationCompleted.set(true);
    if (!this.authSucceeded()) {
      this.waitingForServer.set(true);
      return;
    }
    this.tryCompleteTransition(runId);
  }

  cancel() {
    this.clearTimers();
    this.activeRunId += 1;
    this.authSucceeded.set(false);
    this.authFailed.set(false);
    this.animationCompleted.set(false);
    this.waitingForServer.set(false);
    this.fadingToDashboard.set(false);
    this.state.set('CANCELLED');
    this.originRect.set(null);
    this.state.set('IDLE');
  }

  private tryCompleteTransition(runId: number) {
    if (runId !== this.activeRunId) return;
    if (!this.authSucceeded() || !this.animationCompleted()) return;
    if (this.navigatedRunId === runId) return;
    if (this.authFailed() || this.state() === 'CANCELLED') return;

    this.navigatedRunId = runId;
    this.state.set('TRANSITION_COMPLETE');

    this.router.navigate(['/dashboard']).then(() => {
      if (runId !== this.activeRunId) return;
      requestAnimationFrame(() => {
        // Brief paint/data settle so dashboard content renders cleanly before dissolving
        this.fadeTimer = setTimeout(() => {
          if (runId !== this.activeRunId) return;
          this.fadingToDashboard.set(true);
          this.fadeTimer = setTimeout(() => {
            if (runId !== this.activeRunId) return;
            this.state.set('IDLE');
            this.fadingToDashboard.set(false);
            this.originRect.set(null);
          }, 320);
        }, 80);
      });
    });
  }

  private clearTimers() {
    if (this.fadeTimer) {
      clearTimeout(this.fadeTimer);
      this.fadeTimer = null;
    }
  }
}
