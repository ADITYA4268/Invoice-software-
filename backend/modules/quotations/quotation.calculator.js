"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QuotationCalculator = void 0;
const number_to_words_1 = require("../../utils/number-to-words");
function round2(val) {
    return Math.round((val + Number.EPSILON) * 100) / 100;
}
class QuotationCalculator {
    static calculatePackageMode(data) {
        let subtotal = 0;
        const packages = [];
        for (let i = 0; i < (data.packages || []).length; i++) {
            const p = data.packages[i];
            const price = round2(Number(p.package_price) || 0);
            subtotal = round2(subtotal + price);
            packages.push({
                sequence_number: i + 1,
                heading: p.heading?.trim() || `Package ${i + 1}`,
                description: p.description?.trim() || '',
                duration: p.duration?.trim() || '',
                duration_unit: p.duration_unit || 'Year',
                services_included_label: p.services_included_label?.trim() || 'Services Included:',
                package_price: price,
                price_basis: p.price_basis?.trim() || 'per year',
                tax_treatment: p.tax_treatment || 'GST extra if applicable',
                package_note: p.package_note || '',
                sort_order: i + 1,
                deliverables: (p.deliverables || [])
                    .map((d) => (typeof d === 'string' ? d.trim() : d.deliverable_text?.trim()))
                    .filter(Boolean),
            });
        }
        const discountType = data.overallDiscountType || 'PERCENTAGE';
        const discountVal = Number(data.overallDiscountValue) || 0;
        let discountAmount = 0;
        if (discountType === 'PERCENTAGE') {
            discountAmount = round2((subtotal * discountVal) / 100);
        }
        else {
            discountAmount = round2(Math.min(subtotal, discountVal));
        }
        const taxableAmount = round2(Math.max(0, subtotal - discountAmount));
        const taxRate = Number(data.taxRate) || 0;
        const taxAmount = taxRate > 0 ? round2((taxableAmount * taxRate) / 100) : 0;
        const grandTotal = round2(taxableAmount + taxAmount);
        return {
            mode: 'PACKAGE',
            packages,
            subtotal,
            discount_type: discountType,
            discount_value: discountVal,
            discount_amount: discountAmount,
            taxable_amount: taxableAmount,
            tax_amount: taxAmount,
            grand_total: grandTotal,
            amount_in_words: (0, number_to_words_1.numberToIndianWords)(grandTotal),
        };
    }
    static calculateItemizedMode(data) {
        let subtotal = 0;
        let totalTax = 0;
        let totalTaxable = 0;
        let totalLineDiscount = 0;
        const items = [];
        for (let i = 0; i < (data.items || []).length; i++) {
            const it = data.items[i];
            const qty = Number(it.quantity) || 1;
            const unitPrice = Number(it.unit_price) || 0;
            const gross = round2(qty * unitPrice);
            const discType = it.discount_type || 'PERCENTAGE';
            const discVal = Number(it.discount_value) || 0;
            let discAmt = 0;
            if (discType === 'PERCENTAGE') {
                discAmt = round2((gross * discVal) / 100);
            }
            else {
                discAmt = round2(Math.min(gross, discVal));
            }
            const taxable = round2(Math.max(0, gross - discAmt));
            const taxRate = Number(it.tax_rate) || 0;
            const taxAmt = round2((taxable * taxRate) / 100);
            const lineTotal = round2(taxable + taxAmt);
            subtotal = round2(subtotal + gross);
            totalLineDiscount = round2(totalLineDiscount + discAmt);
            totalTaxable = round2(totalTaxable + taxable);
            totalTax = round2(totalTax + taxAmt);
            items.push({
                product_id: it.product_id || null,
                description: it.description?.trim() || '',
                hsn_sac: it.hsn_sac || '',
                unit: it.unit || 'Nos',
                quantity: qty,
                unit_price: unitPrice,
                gross_amount: gross,
                discount_type: discType,
                discount_value: discVal,
                discount_amount: discAmt,
                taxable_amount: taxable,
                tax_rate: taxRate,
                tax_amount: taxAmt,
                line_total: lineTotal,
                sort_order: i + 1,
            });
        }
        const discountType = data.overallDiscountType || 'PERCENTAGE';
        const discountVal = Number(data.overallDiscountValue) || 0;
        let overallDiscountAmount = 0;
        if (discountType === 'PERCENTAGE') {
            overallDiscountAmount = round2((totalTaxable * discountVal) / 100);
        }
        else {
            overallDiscountAmount = round2(Math.min(totalTaxable, discountVal));
        }
        const taxableAmount = round2(Math.max(0, totalTaxable - overallDiscountAmount));
        const charges = round2(Number(data.shippingOrCharges) || 0);
        const grandTotal = round2(taxableAmount + totalTax + charges);
        const totalDiscountAmount = round2(totalLineDiscount + overallDiscountAmount);
        return {
            mode: 'ITEMIZED',
            items,
            subtotal,
            discount_type: discountType,
            discount_value: discountVal,
            discount_amount: totalDiscountAmount,
            taxable_amount: taxableAmount,
            tax_amount: totalTax,
            grand_total: grandTotal,
            amount_in_words: (0, number_to_words_1.numberToIndianWords)(grandTotal),
        };
    }
}
exports.QuotationCalculator = QuotationCalculator;
