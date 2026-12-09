"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.numberToIndianWords = numberToIndianWords;
const ones = [
    '',
    'One',
    'Two',
    'Three',
    'Four',
    'Five',
    'Six',
    'Seven',
    'Eight',
    'Nine',
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
];
const tens = [
    '',
    '',
    'Twenty',
    'Thirty',
    'Forty',
    'Fifty',
    'Sixty',
    'Seventy',
    'Eighty',
    'Ninety',
];
function convertLessThanOneThousand(num) {
    let current;
    if (num % 100 < 20) {
        current = ones[num % 100];
        num = Math.floor(num / 100);
    }
    else {
        current = ones[num % 10];
        num = Math.floor(num / 10);
        current = tens[num % 10] + (current ? ' ' + current : '');
        num = Math.floor(num / 10);
    }
    if (num === 0)
        return current;
    return ones[num] + ' Hundred' + (current ? ' ' + current : '');
}
/**
 * Converts a number to Indian numbering currency words (Lakhs, Crores)
 * e.g. 24000 -> Rupees Twenty Four Thousand Only
 */
function numberToIndianWords(amount) {
    if (isNaN(amount) || amount === 0) {
        return 'Rupees Zero Only';
    }
    const isNegative = amount < 0;
    const absAmount = Math.abs(amount);
    const integerPart = Math.floor(absAmount);
    const decimalPart = Math.round((absAmount - integerPart) * 100);
    let numStr = integerPart.toString();
    let result = '';
    // Indian format: Crores, Lakhs, Thousands, Hundreds/Units
    const crores = Math.floor(integerPart / 10000000);
    let rem = integerPart % 10000000;
    const lakhs = Math.floor(rem / 100000);
    rem = rem % 100000;
    const thousands = Math.floor(rem / 1000);
    rem = rem % 1000;
    if (crores > 0) {
        result += convertLessThanOneThousand(crores) + ' Crore ';
    }
    if (lakhs > 0) {
        result += convertLessThanOneThousand(lakhs) + ' Lakh ';
    }
    if (thousands > 0) {
        result += convertLessThanOneThousand(thousands) + ' Thousand ';
    }
    if (rem > 0) {
        result += convertLessThanOneThousand(rem);
    }
    result = result.trim();
    if (!result) {
        result = 'Zero';
    }
    let finalWords = (isNegative ? 'Minus ' : '') + 'Rupees ' + result;
    if (decimalPart > 0) {
        const paiseWords = convertLessThanOneThousand(decimalPart);
        finalWords += ' and ' + paiseWords + ' Paise';
    }
    finalWords += ' Only';
    return finalWords.replace(/\s+/g, ' ');
}
