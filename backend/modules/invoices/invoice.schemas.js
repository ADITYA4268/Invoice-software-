"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.invoiceUpdateSchema = exports.invoiceCreateSchema = exports.invoiceItemInputSchema = void 0;
const zod_1 = require("zod");
exports.invoiceItemInputSchema = zod_1.z.object({
    id: zod_1.z.coerce.number().optional().nullable(),
    product_id: zod_1.z.coerce.number().optional().nullable(),
    item_source: zod_1.z.enum(['QUOTATION', 'ADDITIONAL']).default('ADDITIONAL'),
    source_quotation_item_id: zod_1.z.coerce.number().optional().nullable(),
    item_name: zod_1.z.string().nullish().or(zod_1.z.literal('')),
    item_code: zod_1.z.string().nullish().or(zod_1.z.literal('')),
    description: zod_1.z.string().nullish().or(zod_1.z.literal('')),
    hsn_sac: zod_1.z.string().nullish().or(zod_1.z.literal('')),
    unit: zod_1.z.string().nullish().default('Nos'),
    quantity: zod_1.z.coerce.number().positive('Quantity must be greater than zero'),
    unit_price: zod_1.z.coerce.number().min(0, 'Unit price must be >= 0'),
    discount_type: zod_1.z.enum(['PERCENTAGE', 'FIXED']).default('PERCENTAGE'),
    discount_value: zod_1.z.coerce.number().min(0).default(0),
    tax_rate: zod_1.z.coerce.number().min(0).default(18),
    sort_order: zod_1.z.coerce.number().optional().nullable(),
});
exports.invoiceCreateSchema = zod_1.z.object({
    customer_id: zod_1.z.coerce.number().positive('Customer is required'),
    quotation_id: zod_1.z.coerce.number().optional().nullable(),
    invoice_type: zod_1.z.enum(['TAX_INVOICE', 'INVOICE']).default('TAX_INVOICE'),
    issue_date: zod_1.z.string().nullish(),
    due_date: zod_1.z.string().nullish(),
    po_number: zod_1.z.string().nullish().or(zod_1.z.literal('')),
    place_of_supply: zod_1.z.string().nullish().default('Maharashtra (27)'),
    currency: zod_1.z.string().nullish().default('INR'),
    payment_terms: zod_1.z.string().nullish().default('Due upon receipt'),
    reverse_charge: zod_1.z.boolean().default(false),
    notes: zod_1.z.string().nullish().or(zod_1.z.literal('')),
    terms: zod_1.z.string().nullish().or(zod_1.z.literal('')),
    additional_charges: zod_1.z.coerce.number().default(0),
    items: zod_1.z.array(exports.invoiceItemInputSchema).min(1, 'At least one invoice item is required'),
});
exports.invoiceUpdateSchema = zod_1.z.object({
    customer_id: zod_1.z.coerce.number().positive('Customer is required').optional(),
    quotation_id: zod_1.z.coerce.number().optional().nullable(),
    invoice_type: zod_1.z.enum(['TAX_INVOICE', 'INVOICE']).optional(),
    issue_date: zod_1.z.string().nullish(),
    due_date: zod_1.z.string().nullish(),
    po_number: zod_1.z.string().nullish().or(zod_1.z.literal('')),
    place_of_supply: zod_1.z.string().nullish(),
    currency: zod_1.z.string().nullish(),
    payment_terms: zod_1.z.string().nullish(),
    reverse_charge: zod_1.z.boolean().optional(),
    notes: zod_1.z.string().nullish().or(zod_1.z.literal('')),
    terms: zod_1.z.string().nullish().or(zod_1.z.literal('')),
    additional_charges: zod_1.z.coerce.number().optional(),
    items: zod_1.z.array(exports.invoiceItemInputSchema).min(1, 'At least one invoice item is required').optional(),
});
