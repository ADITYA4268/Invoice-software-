import { Component, EventEmitter, Input, Output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

export type DateFilterMode = 'all' | 'date' | 'month' | 'year' | 'range';

export interface DateFilterPayload {
  dateMode: DateFilterMode;
  exactDate?: string;
  month?: number;
  year?: number;
  startDate?: string;
  endDate?: string;
  filenamePeriod: string;
}

@Component({
  selector: 'app-date-filter-bar',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="df-wrap">
      <div class="df-controls">
        <div class="df-field">
          <label class="df-label">Date Filter</label>
          <select [(ngModel)]="mode" (change)="onModeChange()" class="form-control df-select">
            <option value="all">All Dates</option>
            <option value="date">Specific Date</option>
            <option value="month">Month &amp; Year</option>
            <option value="year">Specific Year</option>
            <option value="range">Custom Date Range</option>
          </select>
        </div>

        @if (mode === 'date') {
          <div class="df-field">
            <label class="df-label">Select Date</label>
            <input type="date" [(ngModel)]="exactDate" (change)="onInputChanged()" class="form-control" />
          </div>
        }

        @if (mode === 'month') {
          <div class="df-field">
            <label class="df-label">Month</label>
            <select [(ngModel)]="month" (change)="onInputChanged()" class="form-control df-select-sm">
              @for (m of months; track m.value) {
                <option [ngValue]="m.value">{{ m.label }}</option>
              }
            </select>
          </div>
          <div class="df-field">
            <label class="df-label">Year</label>
            <select [(ngModel)]="year" (change)="onInputChanged()" class="form-control df-select-xs">
              @for (y of years; track y) {
                <option [ngValue]="y">{{ y }}</option>
              }
            </select>
          </div>
        }

        @if (mode === 'year') {
          <div class="df-field">
            <label class="df-label">Year</label>
            <select [(ngModel)]="year" (change)="onInputChanged()" class="form-control df-select-xs">
              @for (y of years; track y) {
                <option [ngValue]="y">{{ y }}</option>
              }
            </select>
          </div>
        }

        @if (mode === 'range') {
          <div class="df-field">
            <label class="df-label">From Date</label>
            <input type="date" [(ngModel)]="startDate" (change)="onInputChanged()" class="form-control" />
          </div>
          <div class="df-field">
            <label class="df-label">To Date</label>
            <input type="date" [(ngModel)]="endDate" (change)="onInputChanged()" class="form-control" />
          </div>
        }

        <div class="df-btns">
          <button type="button" (click)="applyFilter()" class="btn btn-primary btn-sm">
            <i class="fa fa-filter"></i> Apply Filter
          </button>
          <button type="button" (click)="resetFilter()" class="btn btn-secondary btn-sm">
            <i class="fa fa-rotate-left"></i> Reset Filter
          </button>
        </div>
      </div>

      @if (errorMsg()) {
        <div class="df-error">
          <i class="fa fa-exclamation-circle"></i> {{ errorMsg() }}
        </div>
      }
    </div>
  `,
  styles: [`
    .df-wrap {
      width: 100%;
    }
    .df-controls {
      display: flex;
      align-items: flex-end;
      flex-wrap: wrap;
      gap: 10px;
    }
    .df-field {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
    }
    .df-label {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      color: var(--text-secondary, #475569);
    }
    .df-select {
      min-width: 170px;
    }
    .df-select-sm {
      min-width: 140px;
    }
    .df-select-xs {
      min-width: 100px;
    }
    .df-btns {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .df-error {
      margin-top: 8px;
      padding: 6px 10px;
      border-radius: 6px;
      background: #fef2f2;
      color: #b91c1c;
      border: 1px solid #fecaca;
      font-size: 12px;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    @media (max-width: 640px) {
      .df-field, .df-btns {
        width: 100%;
      }
      .df-select, .df-select-sm, .df-select-xs {
        width: 100%;
      }
    }
  `],
})
export class DateFilterBarComponent {
  @Input() autoApply = false;
  @Output() applied = new EventEmitter<DateFilterPayload>();
  @Output() reset = new EventEmitter<void>();

  mode: DateFilterMode = 'all';
  exactDate = '';
  month = new Date().getMonth() + 1;
  year = new Date().getFullYear();
  startDate = '';
  endDate = '';
  errorMsg = signal<string | null>(null);

  months = [
    { value: 1, label: 'January' },
    { value: 2, label: 'February' },
    { value: 3, label: 'March' },
    { value: 4, label: 'April' },
    { value: 5, label: 'May' },
    { value: 6, label: 'June' },
    { value: 7, label: 'July' },
    { value: 8, label: 'August' },
    { value: 9, label: 'September' },
    { value: 10, label: 'October' },
    { value: 11, label: 'November' },
    { value: 12, label: 'December' },
  ];

  years: number[] = (() => {
    const cur = new Date().getFullYear();
    const list: number[] = [];
    for (let y = cur + 2; y >= 2020; y--) list.push(y);
    return list;
  })();

  onModeChange() {
    this.errorMsg.set(null);
    if (this.autoApply && (this.mode === 'all' || this.mode === 'month' || this.mode === 'year')) {
      this.applyFilter();
    }
  }

  onInputChanged() {
    this.errorMsg.set(null);
    if (this.autoApply && this.isValidForAutoApply()) {
      this.applyFilter();
    }
  }

  private isValidForAutoApply(): boolean {
    if (this.mode === 'date') return Boolean(this.exactDate);
    if (this.mode === 'range') {
      if (!this.startDate && !this.endDate) return true;
      if (this.startDate && this.endDate && this.startDate > this.endDate) {
        this.errorMsg.set('From Date cannot be later than To Date.');
        return false;
      }
      return true;
    }
    return true;
  }

  buildPayload(): DateFilterPayload | null {
    this.errorMsg.set(null);
    if (this.mode === 'all') {
      return { dateMode: 'all', filenamePeriod: 'All_Dates' };
    }
    if (this.mode === 'date') {
      if (!this.exactDate) {
        this.errorMsg.set('Please select a specific calendar date.');
        return null;
      }
      return { dateMode: 'date', exactDate: this.exactDate, filenamePeriod: this.exactDate };
    }
    if (this.mode === 'month') {
      const mName = this.months.find((m) => m.value === Number(this.month))?.label || String(this.month);
      return {
        dateMode: 'month',
        month: Number(this.month),
        year: Number(this.year),
        filenamePeriod: `${mName}_${this.year}`,
      };
    }
    if (this.mode === 'year') {
      return {
        dateMode: 'year',
        year: Number(this.year),
        filenamePeriod: String(this.year),
      };
    }
    if (!this.startDate && !this.endDate) {
      return { dateMode: 'all', filenamePeriod: 'All_Dates' };
    }
    if (this.startDate && this.endDate && this.startDate > this.endDate) {
      this.errorMsg.set('From Date cannot be later than To Date.');
      return null;
    }
    const slug =
      this.startDate && this.endDate
        ? `${this.startDate}_to_${this.endDate}`
        : this.startDate
          ? `From_${this.startDate}`
          : `UpTo_${this.endDate}`;
    return {
      dateMode: 'range',
      ...(this.startDate ? { startDate: this.startDate } : {}),
      ...(this.endDate ? { endDate: this.endDate } : {}),
      filenamePeriod: slug,
    };
  }

  applyFilter() {
    const payload = this.buildPayload();
    if (payload) {
      this.applied.emit(payload);
    }
  }

  resetFields() {
    this.mode = 'all';
    this.exactDate = '';
    this.month = new Date().getMonth() + 1;
    this.year = new Date().getFullYear();
    this.startDate = '';
    this.endDate = '';
    this.errorMsg.set(null);
  }

  resetFilter() {
    this.resetFields();
    this.reset.emit();
  }
}
