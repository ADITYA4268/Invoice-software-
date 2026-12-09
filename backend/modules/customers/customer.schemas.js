"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.customerSchema = void 0;
const zod_1 = require("zod");
exports.customerSchema = zod_1.z.object({
    customer_code: zod_1.z.string().optional(),
    customer_type: zod_1.z.enum(['BUSINESS', 'INDIVIDUAL']).default('BUSINESS'),
    name: zod_1.z.string().min(2, 'Customer name is required'),
    contact_person: zod_1.z.string().optional(),
    email: zod_1.z.string().trim().min(1, 'Official email is required').email('Please enter a valid email address'),
    phone: zod_1.z.string().trim().regex(/^[0-9]{10}$/, 'Mobile number must be exactly 10 digits'),
    alternate_phone: zod_1.z.string().optional().or(zod_1.z.literal('')),
    billing_address: zod_1.z.string().min(3, 'Billing address is required'),
    delivery_address: zod_1.z.string().optional().or(zod_1.z.literal('')),
    city: zod_1.z.string().optional().or(zod_1.z.literal('')),
    state: zod_1.z.string().default('Maharashtra'),
    state_code: zod_1.z.string().default('27'),
    country: zod_1.z.string().default('India'),
    pincode: zod_1.z.string().optional().or(zod_1.z.literal('')),
    gstin: zod_1.z.string().optional().or(zod_1.z.literal('')),
    pan: zod_1.z.string().optional().or(zod_1.z.literal('')),
    notes: zod_1.z.string().optional().or(zod_1.z.literal('')),
    is_active: zod_1.z.boolean().default(true),
});
