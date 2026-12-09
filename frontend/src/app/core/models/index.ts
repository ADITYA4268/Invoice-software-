export interface Organization {
  id: number;
  external_org_id: string;
  name: string;
  account_type: 'GST' | 'NON_GST';
  is_gst_registered: boolean;
  logo_path?: string;
  role?: 'ADMIN' | 'SALES' | 'ACCOUNTS';
  is_default?: boolean;
}

export interface User {
  id: number;
  email: string;
  name: string;
  full_name?: string;
  role: 'ADMIN' | 'SALES' | 'ACCOUNTS';
  organizationId?: number;
  is_active?: boolean;
  created_at?: string;
}

export interface CompanyProfile {
  id: number;
  company_name?: string;
  legal_name: string;
  display_name: string;
  tagline?: string;
  logo_path?: string;
  address_line1: string;
  address_line2?: string;
  area?: string;
  city: string;
  state: string;
  state_code?: string;
  country: string;
  pincode: string;
  phone?: string;
  phone1: string;
  phone2?: string;
  secondary_phone?: string;
  phone3?: string;
  email: string;
  website: string;
  business_type?: string;
  pan?: string;
  gstin?: string;
  is_gst_registered?: boolean;
  bank_name?: string;
  account_holder?: string;
  bank_account_holder?: string;
  account_number?: string;
  bank_account_number?: string;
  ifsc?: string;
  bank_ifsc?: string;
  branch?: string;
  bank_branch?: string;
  upi_id?: string;
  bank_upi_id?: string;
  payment_instructions?: string;
  signatory_name?: string;
  authorized_signatory_name?: string;
  signatory_designation?: string;
  authorized_signatory_designation?: string;
  signature_path?: string;
  default_quotation_title?: string;
  default_intro?: string;
  default_quotation_intro?: string;
  default_closing?: string;
  default_quotation_closing?: string;
  default_note?: string;
  default_quotation_note?: string;
  default_payment_terms?: string;
  default_validity_days?: number;
  currency?: string;
  quotation_number_pattern?: string;
  invoice_number_pattern?: string;
  quotation_prefix?: string;
  invoice_prefix?: string;
  default_quotation_mode?: 'PACKAGE' | 'ITEMIZED';
}

export interface Customer {
  id: number;
  customer_code: string;
  customer_type: 'BUSINESS' | 'INDIVIDUAL';
  name: string;
  customer_name: string;
  contact_person?: string;
  email?: string;
  phone: string;
  mobile?: string;
  alternate_phone?: string;
  billing_address: string;
  delivery_address?: string;
  city?: string;
  state?: string;
  state_code?: string;
  country?: string;
  pincode?: string;
  gstin?: string;
  pan?: string;
  notes?: string;
  is_active: boolean;
  created_at?: string;
}

export interface ProductServiceItem {
  id: number;
  code: string;
  name: string;
  description?: string;
  category?: string;
  unit?: string;
  hsn_sac?: string;
  default_price: number;
  tax_rate: number;
  is_active: boolean;
}

export type ProductService = ProductServiceItem;

export interface PackageDeliverable {
  id?: number;
  deliverable_text: string;
  sort_order?: number;
}

export interface ServicePackage {
  id: number;
  code: string;
  package_code?: string;
  title: string;
  package_title?: string;
  description?: string;
  duration: string;
  duration_value?: string;
  duration_unit: string;
  price: number;
  default_price?: number;
  price_basis: string;
  note?: string;
  tax_treatment?: string;
  is_active: boolean;
  is_demo?: boolean;
  deliverables?: PackageDeliverable[];
}

export interface QuotationPackageItem {
  id?: number;
  deliverable_text: string;
  sort_order?: number;
}

export interface QuotationPackage {
  id?: number;
  sequence_number?: number;
  heading: string;
  description?: string;
  duration?: string;
  duration_unit?: string;
  services_included_label?: string;
  package_price: number;
  price_basis?: string;
  tax_treatment?: string;
  package_note?: string;
  deliverables?: (string | QuotationPackageItem)[];
}

export interface QuotationItem {
  id?: number;
  product_id?: number;
  description: string;
  hsn_sac?: string;
  unit?: string;
  quantity: number;
  unit_price: number;
  gross_amount?: number;
  discount_type?: 'PERCENTAGE' | 'FIXED';
  discount_value?: number;
  discount_amount?: number;
  taxable_amount?: number;
  tax_rate: number;
  tax_amount?: number;
  line_total?: number;
}

export interface QuotationVersionSummary {
  id: number;
  quotation_id: number;
  quotation_number: string;
  version_number: number;
  version_label: string;
  grand_total: number;
  pdf_path?: string | null;
  status: string;
  created_by_id?: number | null;
  created_by_name?: string | null;
  created_at: string;
}

export interface Quotation {
  id: number;
  quotation_number: string;
  revision_number: number;
  customer_id: number;
  customer_name?: string;
  customer_phone?: string;
  customer_email?: string;
  customer_pan?: string;
  customer_address?: string;
  document_date: string;
  customer_facing_date?: string;
  valid_until?: string;
  quotation_title: string;
  subject: string;
  salutation?: string;
  greeting?: string;
  introductory_text?: string;
  mode: 'PACKAGE' | 'ITEMIZED';
  subtotal: number;
  discount_type?: 'PERCENTAGE' | 'FIXED';
  discount_value?: number;
  discount_amount: number;
  taxable_amount: number;
  tax_amount: number;
  grand_total: number;
  amount_in_words?: string;
  currency?: string;
  terms_and_conditions?: string;
  notes?: string;
  closing_text?: string;
  from_representative?: string;
  from_mobile?: string;
  signatory_name?: string;
  signatory_company?: string;
  signatory_phone?: string;
  status: 'DRAFT' | 'SENT' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED' | 'CONVERTED';
  invoice_id?: number | null;
  invoice_number?: string | null;
  packages?: QuotationPackage[];
  items?: QuotationItem[];
  revisions?: any[];
  versions?: QuotationVersionSummary[];
  is_demo?: boolean;
  created_at?: string;
}

export interface InvoiceItem {
  id?: number;
  product_id?: number;
  item_source?: 'QUOTATION' | 'ADDITIONAL';
  source_quotation_item_id?: number | null;
  item_name?: string;
  item_code?: string;
  description: string;
  hsn_sac?: string;
  unit?: string;
  quantity: number;
  unit_price: number;
  gross_amount?: number;
  discount_type?: 'PERCENTAGE' | 'FIXED';
  discount_value?: number;
  discount_amount?: number;
  taxable_amount?: number;
  tax_rate: number;
  cgst_rate?: number;
  cgst_amount?: number;
  sgst_rate?: number;
  sgst_amount?: number;
  igst_rate?: number;
  igst_amount?: number;
  line_total: number;
}

export interface Invoice {
  id: number;
  invoice_number: string;
  invoice_type: 'TAX_INVOICE' | 'INVOICE';
  issue_date: string;
  document_date?: string;
  due_date: string;
  quotation_id?: number;
  source_quotation_id?: number;
  source_quotation_number?: string;
  customer_id: number;
  customer_name?: string;
  customer_phone?: string;
  customer_email?: string;
  customer_pan?: string;
  customer_address?: string;
  customer_gstin?: string;
  po_number?: string;
  place_of_supply?: string;
  currency?: string;
  payment_terms?: string;
  reverse_charge?: boolean;
  notes?: string;
  terms?: string;
  subtotal: number;
  discount_amount: number;
  taxable_amount: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  total_tax_amount: number;
  additional_charges: number;
  round_off: number;
  grand_total: number;
  amount_in_words?: string;
  grand_total_in_words?: string;
  bank_details?: string;
  signatory_name?: string;
  paid_amount: number;
  amount_paid?: number;
  balance_due: number;
  payment_status: 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'OVERDUE';
  status: 'DRAFT' | 'ISSUED' | 'CANCELLED';
  items?: InvoiceItem[];
  payments?: Payment[];
  created_at?: string;
}

export interface Payment {
  id: number;
  paymentId?: number;
  paymentNumber?: string;
  invoiceId?: number;
  invoice_id: number;
  invoice_number?: string;
  invoice_payment_status?: 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'OVERDUE';
  customer_name?: string;
  payment_number: string;
  payment_date: string;
  amount: number;
  payment_method: 'BANK_TRANSFER' | 'UPI' | 'CASH' | 'CHEQUE' | 'CARD' | 'OTHER';
  reference_number?: string;
  transaction_reference?: string;
  notes?: string;
  invoice_total_snapshot?: number | null;
  paid_before_snapshot?: number | null;
  paid_after_snapshot?: number | null;
  balance_before_snapshot?: number | null;
  balance_after_snapshot?: number | null;
  status: 'RECORDED' | 'REVERSED';
  recorded_by_name?: string;
  reversed_by_name?: string;
  reversed_at?: string;
  reversal_reason?: string;
  created_at?: string;
}

export interface DashboardMetrics {
  total_quotations: number;
  total_quotation_value: number;
  quotations_by_status: Record<string, number>;
  conversion_rate: number;
  total_invoices: number;
  total_invoiced_value: number;
  total_paid_value: number;
  total_outstanding_value: number;
  overdue_invoices_count: number;
  overdue_invoices_value: number;
  recent_quotations: Quotation[];
  recent_invoices: Invoice[];
  recent_payments: Payment[];
  receivables?: {
    total_receivables: number;
    current: number;
    overdue_1_15: number;
    overdue_16_30: number;
    overdue_31_45: number;
    above_45: number;
  };
  salesAndExpenses?: {
    period: string;
    label: string;
    total_sales: number;
    total_receipts: number;
    total_expenses: number;
    monthly: Array<{
      month: string;
      label: string;
      sales: number;
      receipts: number;
      expenses: number;
    }>;
  };
}
