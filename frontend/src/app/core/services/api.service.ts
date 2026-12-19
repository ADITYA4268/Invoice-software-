import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Customer, ServicePackage, ProductService, Quotation, Invoice, Payment, CompanyProfile, User, DashboardMetrics } from '../models';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class ApiService {
  private http = inject(HttpClient);
  private baseUrl = environment.apiUrl;

  // Generic methods
  get<T>(endpoint: string, params?: Record<string, any>): Observable<T> {
    let httpParams = new HttpParams();
    if (params) {
      Object.keys(params).forEach((key) => {
        if (params[key] !== undefined && params[key] !== null && params[key] !== '') {
          httpParams = httpParams.set(key, params[key]);
        }
      });
    }
    return this.http.get<T>(`${this.baseUrl}${endpoint}`, { params: httpParams });
  }

  post<T>(endpoint: string, body: any): Observable<T> {
    return this.http.post<T>(`${this.baseUrl}${endpoint}`, body);
  }

  put<T>(endpoint: string, body: any): Observable<T> {
    return this.http.put<T>(`${this.baseUrl}${endpoint}`, body);
  }

  patch<T>(endpoint: string, body: any): Observable<T> {
    return this.http.patch<T>(`${this.baseUrl}${endpoint}`, body);
  }

  delete<T>(endpoint: string): Observable<T> {
    return this.http.delete<T>(`${this.baseUrl}${endpoint}`);
  }

  getPdfBlob(endpoint: string, params?: Record<string, any>): Observable<Blob> {
    let httpParams = new HttpParams();
    if (params) {
      Object.keys(params).forEach((key) => {
        if (params[key] !== undefined && params[key] !== null && params[key] !== '') {
          httpParams = httpParams.set(key, params[key]);
        }
      });
    }
    return this.http.get(`${this.baseUrl}${endpoint}`, { params: httpParams, responseType: 'blob' });
  }

  getPreviewHtml(endpoint: string): Observable<string> {
    return this.http.get(`${this.baseUrl}${endpoint}`, { responseType: 'text' });
  }

  // Company Profile
  getCompanyProfile(): Observable<{ success: boolean; data: CompanyProfile }> {
    return this.get<{ success: boolean; data: CompanyProfile }>('/company');
  }

  updateCompanyProfile(data: any): Observable<{ success: boolean; data: CompanyProfile }> {
    return this.put<{ success: boolean; data: CompanyProfile }>('/company', data);
  }

  // Customers
  getCustomers(params?: any): Observable<{ success: boolean; data: Customer[] }> {
    return this.get<{ success: boolean; data: Customer[] }>('/customers', params);
  }

  getCustomer(id: number): Observable<{ success: boolean; data: Customer }> {
    return this.get<{ success: boolean; data: Customer }>(`/customers/${id}`);
  }

  getCustomerProfile(id: number, params?: any): Observable<{ success: boolean; data: any }> {
    return this.get<{ success: boolean; data: any }>(`/customers/${id}/profile`, params);
  }

  createCustomer(data: any): Observable<{ success: boolean; data: Customer }> {
    return this.post<{ success: boolean; data: Customer }>('/customers', data);
  }

  updateCustomer(id: number, data: any): Observable<{ success: boolean; data: Customer }> {
    return this.put<{ success: boolean; data: Customer }>(`/customers/${id}`, data);
  }

  updateCustomerStatus(id: number, is_active: boolean): Observable<{ success: boolean; data: Customer }> {
    return this.patch<{ success: boolean; data: Customer }>(`/customers/${id}/status`, { is_active });
  }

  lookupPincode(pincode: string): Observable<{
    success: boolean;
    data: { pincode: string; city: string; district: string; block: string; area: string; state: string; state_code: string; country: string };
  }> {
    return this.get(`/customers/lookup/pincode/${encodeURIComponent(pincode)}`);
  }

  lookupGstin(gstin: string): Observable<{
    success: boolean;
    data: {
      gstin: string;
      valid: boolean;
      checksum_valid: boolean;
      state: string;
      state_code: string;
      pan: string;
      customer_type: 'BUSINESS' | 'INDIVIDUAL';
      customer_name?: string;
      trade_name?: string;
      billing_address?: string;
      city?: string;
      pincode?: string;
      gst_status?: string;
      registry_lookup: boolean;
      message?: string;
    };
  }> {
    return this.get(`/customers/lookup/gstin/${encodeURIComponent(gstin)}`);
  }

  // Packages & Products Catalog
  getPackages(): Observable<{ success: boolean; data: ServicePackage[] }> {
    return this.get<{ success: boolean; data: ServicePackage[] }>('/catalog/packages');
  }

  getPackage(id: number): Observable<{ success: boolean; data: ServicePackage }> {
    return this.get<{ success: boolean; data: ServicePackage }>(`/catalog/packages/${id}`);
  }

  createPackage(data: any): Observable<{ success: boolean; data: ServicePackage }> {
    return this.post<{ success: boolean; data: ServicePackage }>('/catalog/packages', data);
  }

  updatePackage(id: number, data: any): Observable<{ success: boolean; data: ServicePackage }> {
    return this.put<{ success: boolean; data: ServicePackage }>(`/catalog/packages/${id}`, data);
  }

  getProducts(params?: any): Observable<{ success: boolean; data: ProductService[] }> {
    return this.get<{ success: boolean; data: ProductService[] }>('/catalog/products', params);
  }

  getProduct(id: number): Observable<{ success: boolean; data: ProductService }> {
    return this.get<{ success: boolean; data: ProductService }>(`/catalog/products/${id}`);
  }

  createProduct(data: any): Observable<{ success: boolean; data: ProductService }> {
    return this.post<{ success: boolean; data: ProductService }>('/catalog/products', data);
  }

  updateProduct(id: number, data: any): Observable<{ success: boolean; data: ProductService }> {
    return this.put<{ success: boolean; data: ProductService }>(`/catalog/products/${id}`, data);
  }

  // Quotations
  getQuotations(params?: any): Observable<{ success: boolean; data: Quotation[] }> {
    return this.get<{ success: boolean; data: Quotation[] }>('/quotations', params);
  }

  getQuotation(id: number): Observable<{ success: boolean; data: Quotation }> {
    return this.get<{ success: boolean; data: Quotation }>(`/quotations/${id}`);
  }

  createQuotation(data: any): Observable<{ success: boolean; data: Quotation }> {
    return this.post<{ success: boolean; data: Quotation }>('/quotations', data);
  }

  updateQuotation(id: number, data: any): Observable<{ success: boolean; data: Quotation }> {
    return this.put<{ success: boolean; data: Quotation }>(`/quotations/${id}`, data);
  }

  issueQuotation(id: number): Observable<{ success: boolean; data: Quotation }> {
    return this.post<{ success: boolean; data: Quotation }>(`/quotations/${id}/issue`, {});
  }

  markQuotationSent(id: number, data?: any): Observable<{ success: boolean; data: Quotation }> {
    return this.post<{ success: boolean; data: Quotation }>(`/quotations/${id}/mark-sent`, data || {});
  }

  acceptQuotation(id: number, data?: any): Observable<{ success: boolean; data: Quotation }> {
    return this.post<{ success: boolean; data: Quotation }>(`/quotations/${id}/accept`, data || {});
  }

  rejectQuotation(id: number, data?: any): Observable<{ success: boolean; data: Quotation }> {
    return this.post<{ success: boolean; data: Quotation }>(`/quotations/${id}/reject`, data || {});
  }

  reviseQuotation(id: number): Observable<{ success: boolean; data: Quotation }> {
    return this.post<{ success: boolean; data: Quotation }>(`/quotations/${id}/revise`, {});
  }

  duplicateQuotation(id: number): Observable<{ success: boolean; data: Quotation }> {
    return this.post<{ success: boolean; data: Quotation }>(`/quotations/${id}/duplicate`, {});
  }

  convertQuotationToInvoice(id: number): Observable<{ success: boolean; data: Invoice }> {
    return this.post<{ success: boolean; data: Invoice }>(`/quotations/${id}/convert-to-invoice`, {});
  }

  downloadQuotationPdf(id: number, docNumber: string): void {
    this.getPdfBlob(`/quotations/${id}/pdf`).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${docNumber.replace(/\|/g, '_')}.pdf`;
        a.click();
        window.URL.revokeObjectURL(url);
      },
      error: () => alert('Failed to download quotation PDF. Please ensure backend is running.')
    });
  }

  // Invoices
  getInvoices(params?: any): Observable<{ success: boolean; data: Invoice[] }> {
    return this.get<{ success: boolean; data: Invoice[] }>('/invoices', params);
  }

  getInvoice(id: number): Observable<{ success: boolean; data: Invoice }> {
    return this.get<{ success: boolean; data: Invoice }>(`/invoices/${id}`);
  }

  createInvoice(data: any): Observable<{ success: boolean; data: Invoice }> {
    return this.post<{ success: boolean; data: Invoice }>('/invoices', data);
  }

  updateInvoice(id: number, data: any): Observable<{ success: boolean; data: Invoice }> {
    return this.put<{ success: boolean; data: Invoice }>(`/invoices/${id}`, data);
  }

  issueInvoice(id: number): Observable<{ success: boolean; data: Invoice }> {
    return this.post<{ success: boolean; data: Invoice }>(`/invoices/${id}/issue`, {});
  }

  cancelInvoice(id: number, reason?: string): Observable<{ success: boolean; data: Invoice }> {
    return this.post<{ success: boolean; data: Invoice }>(`/invoices/${id}/cancel`, { cancellation_reason: reason });
  }

  downloadInvoicePdf(id: number, docNumber: string): void {
    this.getPdfBlob(`/invoices/${id}/pdf`).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${docNumber.replace(/\|/g, '_')}.pdf`;
        a.click();
        window.URL.revokeObjectURL(url);
      },
      error: () => alert('Failed to download invoice PDF. Please try again.')
    });
  }

  // Payments
  getPayments(params?: any): Observable<{ success: boolean; data: Payment[] }> {
    return this.get<{ success: boolean; data: Payment[] }>('/payments', params);
  }

  getInvoicePayments(invoiceId: number): Observable<{ success: boolean; data: Payment[] }> {
    return this.get<{ success: boolean; data: Payment[] }>('/payments', { invoiceId });
  }

  recordPayment(data: any): Observable<{ success: boolean; data: Payment }> {
    return this.post<{ success: boolean; data: Payment }>('/payments', data);
  }

  getPaymentReceiptPdfBlob(paymentId: number): Observable<Blob> {
    return this.getPdfBlob(`/payments/${paymentId}/receipt/pdf`);
  }

  getPaymentReceiptPreviewHtml(paymentId: number): Observable<string> {
    return this.getPreviewHtml(`/payments/${paymentId}/receipt/preview-html`);
  }

  saveBlobDownload(blob: Blob, filename: string): void {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => window.URL.revokeObjectURL(url), 500);
  }

  downloadPaymentReceiptPdf(
    paymentId: number,
    paymentNumber: string,
    onComplete?: () => void,
    onError?: (err: any) => void
  ): void {
    const safeNum = (paymentNumber || `PAY-${paymentId}`).replace(/[/\\|:*?"<>]/g, '_');
    this.getPaymentReceiptPdfBlob(paymentId).subscribe({
      next: (blob) => {
        this.saveBlobDownload(blob, `Payment-Receipt-${safeNum}.pdf`);
        onComplete?.();
      },
      error: (err) => {
        if (onError) {
          onError(err);
        } else {
          alert('Failed to download payment receipt PDF. Please try again.');
        }
      },
    });
  }

  // Dashboard & Reports
  getDashboardMetrics(period: string = 'this_month'): Observable<{ success: boolean; data: DashboardMetrics }> {
    return this.get<{ success: boolean; data: DashboardMetrics }>('/dashboard', { period });
  }

  getReports(reportType: string, params?: any): Observable<{ success: boolean; data: any }> {
    return this.get<{ success: boolean; data: any }>(`/reports/${reportType}`, params);
  }

  getCustomerStatement(params: Record<string, any>): Observable<{ success: boolean; data: any }> {
    return this.get<{ success: boolean; data: any }>('/reports/customer-statement', params);
  }

  getCustomerStatementPdfBlob(params: Record<string, any>): Observable<Blob> {
    return this.getPdfBlob('/reports/customer-statement/pdf', params);
  }

  // Users
  getUsers(): Observable<{ success: boolean; data: User[] }> {
    return this.get<{ success: boolean; data: User[] }>('/users');
  }

  createUser(data: any): Observable<{ success: boolean; data: User }> {
    return this.post<{ success: boolean; data: User }>('/users', data);
  }

  updateUser(id: number, data: any): Observable<{ success: boolean; data: User }> {
    return this.put<{ success: boolean; data: User }>(`/users/${id}`, data);
  }

  deleteCustomer(id: number): Observable<{ success: boolean; data: any }> {
    return this.delete<{ success: boolean; data: any }>(`/customers/${id}`);
  }

  deleteQuotation(id: number): Observable<{ success: boolean; data: any }> {
    return this.delete<{ success: boolean; data: any }>(`/quotations/${id}`);
  }

  deleteInvoice(id: number): Observable<{ success: boolean; data: any }> {
    return this.delete<{ success: boolean; data: any }>(`/invoices/${id}`);
  }

  deleteUser(id: number): Observable<{ success: boolean; data: any }> {
    return this.delete<{ success: boolean; data: any }>(`/users/${id}`);
  }

  // Customers Additional Emails
  addCustomerEmail(customerId: number, email: string, label?: string): Observable<any> {
    return this.post<any>(`/customers/${customerId}/emails`, { email, label });
  }

  // Invoice Actions: Clone, Delete Draft, Emails, Reminders, Share Links, Debit Notes
  cloneInvoice(id: number): Observable<{ success: boolean; data: Invoice }> {
    return this.post<{ success: boolean; data: Invoice }>(`/invoices/${id}/clone`, {});
  }

  deleteDraftInvoice(id: number): Observable<any> {
    return this.delete<any>(`/invoices/${id}`);
  }

  getInvoiceEmails(invoiceId: number): Observable<any> {
    return this.get<any>(`/invoices/${invoiceId}/emails`);
  }

  sendInvoiceEmail(invoiceId: number, payload: any): Observable<any> {
    return this.post<any>(`/invoices/${invoiceId}/emails/send`, payload);
  }

  toggleInvoiceReminder(invoiceId: number, enabled: boolean): Observable<any> {
    return this.post<any>(`/invoices/${invoiceId}/emails/reminder-toggle`, { enabled });
  }

  retryInvoiceEmail(invoiceId: number, logId: number): Observable<any> {
    return this.post<any>(`/invoices/${invoiceId}/emails/${logId}/retry`, {});
  }

  getInvoiceShareLinks(invoiceId: number): Observable<any> {
    return this.get<any>(`/invoices/${invoiceId}/share-links`);
  }

  generateShareLink(invoiceId: number, payload: any): Observable<any> {
    return this.post<any>(`/invoices/${invoiceId}/share-links`, payload);
  }

  disableAllShareLinks(invoiceId: number): Observable<any> {
    return this.post<any>(`/invoices/${invoiceId}/share-links/disable-all`, {});
  }

  getInvoiceDebitNotes(invoiceId: number): Observable<any> {
    return this.get<any>(`/invoices/${invoiceId}/debit-notes`);
  }

  createDebitNote(invoiceId: number, payload: any): Observable<any> {
    return this.post<any>(`/invoices/${invoiceId}/debit-notes`, payload);
  }

  // Payment Drafts & Secure Attachments
  getPaymentDrafts(invoiceId: number): Observable<any> {
    return this.get<any>('/payments/drafts', { invoiceId });
  }

  savePaymentDraft(payload: any): Observable<any> {
    return this.post<any>('/payments/drafts', payload);
  }

  uploadPaymentAttachments(targetId: number, files: File[], isDraft: boolean = false): Observable<any> {
    const formData = new FormData();
    files.forEach((f) => formData.append('files', f));
    return this.http.post<any>(
      `${this.baseUrl}/payments/${targetId}/attachments${isDraft ? '?draft=true' : ''}`,
      formData
    );
  }

  downloadPaymentAttachmentBlob(attachmentId: number): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/payments/attachments/${attachmentId}`, {
      responseType: 'blob',
    });
  }

  // Expenses
  getExpenses(params?: any): Observable<any> {
    return this.get<any>('/expenses', params);
  }

  createExpense(data: any): Observable<any> {
    return this.post<any>('/expenses', data);
  }

  updateExpense(id: number, data: any): Observable<any> {
    return this.put<any>(`/expenses/${id}`, data);
  }

  deleteExpense(id: number): Observable<any> {
    return this.delete<any>(`/expenses/${id}`);
  }

  // Public Share Links
  getPublicSharedInvoice(token: string): Observable<any> {
    return this.get<any>(`/public/invoices/share/${token}`);
  }

  getPublicSharedHtml(token: string): Observable<string> {
    return this.getPreviewHtml(`/public/invoices/share/${token}/preview-html`);
  }

  getPublicSharedPdfBlob(token: string): Observable<Blob> {
    return this.getPdfBlob(`/public/invoices/share/${token}/pdf`);
  }
}
