import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/login/login.component').then(m => m.LoginComponent),
  },
  {
    path: 'shared/invoices/:token',
    loadComponent: () => import('./features/invoices/public-invoice-view.component').then(m => m.PublicInvoiceViewComponent),
  },
  {
    path: '',
    loadComponent: () => import('./layout/shell.component').then(m => m.ShellComponent),
    canActivate: [authGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'dashboard',
      },
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent),
      },
      {
        path: 'quotations',
        loadComponent: () => import('./features/quotations/quotation-list.component').then(m => m.QuotationListComponent),
      },
      {
        path: 'quotations/new',
        loadComponent: () => import('./features/quotations/quotation-editor.component').then(m => m.QuotationEditorComponent),
      },
      {
        path: 'quotations/:id',
        loadComponent: () => import('./features/quotations/quotation-detail.component').then(m => m.QuotationDetailComponent),
      },
      {
        path: 'quotations/:id/edit',
        loadComponent: () => import('./features/quotations/quotation-editor.component').then(m => m.QuotationEditorComponent),
      },
      {
        path: 'invoices',
        canActivate: [roleGuard(['ADMIN', 'ACCOUNTS'])],
        loadComponent: () => import('./features/invoices/invoice-list.component').then(m => m.InvoiceListComponent),
      },
      {
        path: 'invoices/new',
        canActivate: [roleGuard(['ADMIN', 'ACCOUNTS'])],
        loadComponent: () => import('./features/invoices/invoice-editor.component').then(m => m.InvoiceEditorComponent),
      },
      {
        path: 'invoices/:id',
        canActivate: [roleGuard(['ADMIN', 'ACCOUNTS'])],
        loadComponent: () => import('./features/invoices/invoice-detail.component').then(m => m.InvoiceDetailComponent),
      },
      {
        path: 'invoices/:id/edit',
        canActivate: [roleGuard(['ADMIN', 'ACCOUNTS'])],
        loadComponent: () => import('./features/invoices/invoice-editor.component').then(m => m.InvoiceEditorComponent),
      },
      {
        path: 'customers',
        loadComponent: () => import('./features/customers/customer-list.component').then(m => m.CustomerListComponent),
      },
      {
        path: 'catalog',
        loadComponent: () => import('./features/catalog/catalog.component').then(m => m.CatalogComponent),
      },
      {
        path: 'payments',
        canActivate: [roleGuard(['ADMIN', 'ACCOUNTS'])],
        loadComponent: () => import('./features/payments/payment-list.component').then(m => m.PaymentListComponent),
      },
      {
        path: 'expenses',
        loadComponent: () => import('./features/expenses/expense-list.component').then(m => m.ExpenseListComponent),
      },
      {
        path: 'reports',
        loadComponent: () => import('./features/reports/reports.component').then(m => m.ReportsComponent),
      },
      {
        path: 'company-profile',
        loadComponent: () => import('./features/company-profile/company-profile.component').then(m => m.CompanyProfileComponent),
      },
      {
        path: 'users',
        loadComponent: () => import('./features/users/users.component').then(m => m.UserManagementComponent),
      },
    ],
  },
  {
    path: '**',
    redirectTo: 'dashboard',
  },
];
