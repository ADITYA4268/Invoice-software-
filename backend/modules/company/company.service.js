"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CompanyService = void 0;
const database_1 = require("../../config/database");
class CompanyService {
    static async getProfile(organizationId = 1) {
        const rows = await (0, database_1.query)('SELECT * FROM company_profiles WHERE organization_id = ? ORDER BY id ASC LIMIT 1', [organizationId]);
        if (rows.length === 0) {
            throw { statusCode: 404, isOperational: true, message: 'Company profile not found.' };
        }
        return rows[0];
    }
    static async updateProfile(data, organizationId = 1) {
        const fields = [
            'legal_name',
            'display_name',
            'tagline',
            'address_line1',
            'address_line2',
            'area',
            'city',
            'state',
            'state_code',
            'country',
            'pincode',
            'phone1',
            'phone2',
            'phone3',
            'email',
            'website',
            'business_type',
            'pan',
            'gstin',
            'is_gst_registered',
            'bank_name',
            'account_holder',
            'account_number',
            'ifsc',
            'branch',
            'upi_id',
            'payment_instructions',
            'signatory_name',
            'signatory_designation',
            'default_quotation_title',
            'default_intro',
            'default_closing',
            'default_note',
            'default_payment_terms',
            'default_validity_days',
            'currency',
            'quotation_number_pattern',
            'invoice_number_pattern',
            'default_quotation_mode',
        ];
        const updates = [];
        const values = [];
        for (const f of fields) {
            if (data[f] !== undefined) {
                updates.push(`${f} = ?`);
                values.push(data[f]);
            }
        }
        if (updates.length === 0) {
            return this.getProfile(organizationId);
        }
        const existing = await (0, database_1.query)('SELECT id FROM company_profiles WHERE organization_id = ? LIMIT 1', [organizationId]);
        if (existing.length === 0) {
            return this.getProfile(organizationId);
        }
        const id = existing[0].id;
        values.push(id, organizationId);
        await (0, database_1.query)(`UPDATE company_profiles SET ${updates.join(', ')} WHERE id = ? AND organization_id = ?`, values);
        return this.getProfile(organizationId);
    }
    static async updateLogo(logoPath, organizationId = 1) {
        const existing = await (0, database_1.query)('SELECT id FROM company_profiles WHERE organization_id = ? LIMIT 1', [organizationId]);
        if (existing.length > 0) {
            await (0, database_1.query)('UPDATE company_profiles SET logo_path = ? WHERE id = ? AND organization_id = ?', [logoPath, existing[0].id, organizationId]);
        }
        return { logo_path: logoPath };
    }
    static async updateSignature(sigPath, organizationId = 1) {
        const existing = await (0, database_1.query)('SELECT id FROM company_profiles WHERE organization_id = ? LIMIT 1', [organizationId]);
        if (existing.length > 0) {
            await (0, database_1.query)('UPDATE company_profiles SET signature_path = ? WHERE id = ? AND organization_id = ?', [sigPath, existing[0].id, organizationId]);
        }
        return { signature_path: sigPath };
    }
}
exports.CompanyService = CompanyService;
