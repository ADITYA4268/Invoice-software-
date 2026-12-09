import { Injectable, signal, computed } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class LoadingService {
  private activeRequests = signal(0);
  private navigating = signal(false);

  isLoading = computed(() => this.activeRequests() > 0 || this.navigating());

  show(): void {
    this.activeRequests.update((n) => n + 1);
  }

  hide(): void {
    this.activeRequests.update((n) => Math.max(0, n - 1));
  }

  setNavigating(state: boolean): void {
    this.navigating.set(state);
  }
}
