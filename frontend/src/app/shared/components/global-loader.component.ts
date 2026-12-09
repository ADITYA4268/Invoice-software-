import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LoadingService } from '../../core/services/loading.service';

@Component({
  selector: 'app-global-loader',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (loadingService.isLoading()) {
      <div class="global-progress-bar" aria-hidden="true">
        <div class="global-progress-fill"></div>
      </div>
      <div class="global-loader-pill" role="status" aria-live="polite">
        <span class="sedna-spinner"></span>
        <span class="loader-text">Loading...</span>
      </div>
    }
  `,
  styles: [`
    .global-progress-bar {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      height: 3px;
      z-index: 99999;
      background: rgba(35, 104, 201, 0.14);
      overflow: hidden;
      pointer-events: none;
    }
    .global-progress-fill {
      height: 100%;
      width: 40%;
      background: linear-gradient(90deg, #2368C9, #06b6d4, #164DAB);
      border-radius: 999px;
      animation: sednaSlide 1.1s ease-in-out infinite;
    }
    .global-loader-pill {
      position: fixed;
      top: 14px;
      right: 20px;
      z-index: 99999;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 7px 14px;
      border-radius: 999px;
      background: rgba(13, 34, 56, 0.88);
      backdrop-filter: blur(8px);
      color: #ffffff;
      font-size: 12px;
      font-weight: 600;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.22);
      pointer-events: none;
      animation: pillFadeIn 0.18s ease-out;
    }
    .sedna-spinner {
      width: 14px;
      height: 14px;
      border-radius: 50%;
      border: 2px solid rgba(255, 255, 255, 0.25);
      border-top-color: #38bdf8;
      animation: sednaSpin 0.7s linear infinite;
    }
    @keyframes sednaSlide {
      0% { transform: translateX(-100%); }
      100% { transform: translateX(350%); }
    }
    @keyframes sednaSpin {
      to { transform: rotate(360deg); }
    }
    @keyframes pillFadeIn {
      from { opacity: 0; transform: translateY(-6px); }
      to { opacity: 1; transform: translateY(0); }
    }
  `],
})
export class GlobalLoaderComponent {
  loadingService = inject(LoadingService);
}
