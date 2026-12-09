import { Component, OnInit, OnDestroy, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-public-invoice-view',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="public-wrap">
      @if (loading()) {
        <div class="center-box"><i class="fa fa-spinner fa-spin fa-2x"></i><p>Loading shared invoice...</p></div>
      } @else if (errorMsg()) {
        <div class="error-card">
          <i class="fa fa-circle-exclamation fa-2x"></i>
          <h2>Invoice Link Unavailable</h2>
          <p>{{ errorMsg() }}</p>
        </div>
      } @else if (invoice()) {
        <div class="public-bar">
          <div>
            <strong>{{ invoice()!.invoice_number }}</strong>
            <span class="sub"> • {{ company()?.legal_name || 'Sedna' }}</span>
          </div>
          <div class="actions">
            <button type="button" class="btn-pub" (click)="printInvoice()"><i class="fa fa-print"></i> Print</button>
            <button type="button" class="btn-pub primary" (click)="downloadPdf()"><i class="fa fa-download"></i> Download PDF</button>
          </div>
        </div>
        @if (previewSafeUrl()) {
          <div class="paper-box">
            <iframe [src]="previewSafeUrl()" class="pub-iframe" title="Shared Invoice"></iframe>
          </div>
        }
      }
    </div>
  `,
  styles: [`
    .public-wrap { min-height: 100vh; background: #f1f5f9; padding: 20px; }
    .public-bar { max-width: 900px; margin: 0 auto 14px; background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 18px; display: flex; justify-content: space-between; align-items: center; }
    .sub { color: #64748b; font-size: 13px; }
    .actions { display: flex; gap: 10px; }
    .btn-pub { padding: 7px 14px; border-radius: 6px; border: 1px solid #cbd5e1; background: #fff; font-weight: 600; cursor: pointer; }
    .btn-pub.primary { background: #16a34a; color: #fff; border-color: #16a34a; }
    .paper-box { max-width: 900px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; box-shadow: 0 8px 30px rgba(15, 23, 42, 0.08); }
    .pub-iframe { width: 100%; height: 880px; border: none; display: block; }
    .center-box, .error-card { max-width: 480px; margin: 80px auto; background: #fff; padding: 36px; border-radius: 12px; text-align: center; color: #475569; }
    .error-card i { color: #dc2626; margin-bottom: 10px; }
  `],
})
export class PublicInvoiceViewComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private api = inject(ApiService);
  private sanitizer = inject(DomSanitizer);

  token = '';
  loading = signal(true);
  errorMsg = signal<string | null>(null);
  invoice = signal<any>(null);
  company = signal<any>(null);
  previewSafeUrl = signal<SafeResourceUrl | null>(null);
  private blobUrl: string | null = null;

  ngOnInit() {
    this.token = this.route.snapshot.paramMap.get('token') || '';
    this.api.getPublicSharedInvoice(this.token).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.invoice.set(res.data?.invoice);
        this.company.set(res.data?.company);
        this.loadHtml();
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMsg.set(err?.error?.message || 'This invoice link is invalid, expired, or has been revoked.');
      },
    });
  }

  ngOnDestroy() {
    if (this.blobUrl) URL.revokeObjectURL(this.blobUrl);
  }

  loadHtml() {
    this.api.getPublicSharedHtml(this.token).subscribe({
      next: (html) => {
        if (this.blobUrl) URL.revokeObjectURL(this.blobUrl);
        const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
        this.blobUrl = URL.createObjectURL(blob);
        this.previewSafeUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(this.blobUrl));
      },
    });
  }

  downloadPdf() {
    this.api.getPublicSharedPdfBlob(this.token).subscribe({
      next: (blob) => {
        this.api.saveBlobDownload(blob, `${this.invoice()?.invoice_number || 'invoice'}.pdf`);
      },
      error: () => alert('Failed to download invoice PDF.'),
    });
  }

  printInvoice() {
    this.api.getPublicSharedHtml(this.token).subscribe({
      next: (html) => {
        const w = window.open('', '_blank');
        if (!w) return;
        w.document.open();
        w.document.write(html);
        w.document.close();
        setTimeout(() => w.print(), 300);
      },
    });
  }
}
