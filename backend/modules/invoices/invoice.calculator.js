"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.InvoiceCalculator = void 0;
const number_to_words_1 = require("../../utils/number-to-words");
function round2(val) {
    return Math.round((val + Number.EPSILON) * 100) / 100;
}
class InvoiceCalculator {
    static calculate(params) {
        let subtotal = 0;
        let totalDiscount = 0;
        let taxableTotal = 0;
        let totalCgst = 0;
        let totalSgst = 0;
        let totalIgst = 0;
        const isIntraState = params.isGstRegistered &&
            params.supplierStateCode.trim() === params.placeOfSupplyStateCode.trim();
        const items = [];
        for (let i = 0; i < (params.items || []).length; i++) {
            const it = params.items[i];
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
            const taxRate = params.isGstRegistered ? Number(it.tax_rate) || 0 : 0;
            let cgstRate = 0;
            let cgstAmt = 0;
            let sgstRate = 0;
            let sgstAmt = 0;
            let igstRate = 0;
            let igstAmt = 0;
            if (taxRate > 0) {
                if (isIntraState) {
                    cgstRate = round2(taxRate / 2);
                    sgstRate = round2(taxRate / 2);
                    cgstAmt = round2((taxable * cgstRate) / 100);
                    sgstAmt = round2((taxable * sgstRate) / 100);
                }
                else {
                    igstRate = taxRate;
                    igstAmt = round2((taxable * igstRate) / 100);
                }
            }
            const lineTotal = round2(taxable + cgstAmt + sgstAmt + igstAmt);
            subtotal = round2(subtotal + gross);
            totalDiscount = round2(totalDiscount + discAmt);
            taxableTotal = round2(taxableTotal + taxable);
            totalCgst = round2(totalCgst + cgstAmt);
            totalSgst = round2(totalSgst + sgstAmt);
            totalIgst = round2(totalIgst + igstAmt);
            items.push({
                product_id: it.product_id || null,
                item_source: it.item_source || 'ADDITIONAL',
                source_quotation_item_id: it.source_quotation_item_id || null,
                item_name: it.item_name || '',
                item_code: it.item_code || '',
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
                cgst_rate: cgstRate,
                cgst_amount: cgstAmt,
                sgst_rate: sgstRate,
                sgst_amount: sgstAmt,
                igst_rate: igstRate,
                igst_amount: igstAmt,
                line_total: lineTotal,
                sort_order: i + 1,
            });
        }
        const totalTax = round2(totalCgst + totalSgst + totalIgst);
        const charges = round2(Number(params.additionalCharges) || 0);
        const unroundedTotal = round2(taxableTotal + totalTax + charges);
        // Standard financial rounding to nearest rupee
        const grandTotal = Math.round(unroundedTotal);
        const roundOff = round2(grandTotal - unroundedTotal);
        return {
            items,
            subtotal,
            discount_amount: totalDiscount,
            taxable_amount: taxableTotal,
            cgst_amount: totalCgst,
            sgst_amount: totalSgst,
            igst_amount: totalIgst,
            total_tax_amount: totalTax,
            additional_charges: charges,
            round_off: roundOff,
            grand_total: grandTotal,
            grand_total_in_words: (0, number_to_words_1.numberToIndianWords)(grandTotal),
        };
    }
}
exports.InvoiceCalculator = InvoiceCalculator;
