"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveDateFilter = resolveDateFilter;
const MONTH_NAMES = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
];
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function isValidIsoDate(dateStr) {
    if (!ISO_DATE_RE.test(dateStr))
        return false;
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return (dt.getUTCFullYear() === y &&
        dt.getUTCMonth() === m - 1 &&
        dt.getUTCDate() === d);
}
function formatReadableIsoDate(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const monthShort = MONTH_NAMES[m - 1]?.slice(0, 3) || '';
    return `${String(d).padStart(2, '0')} ${monthShort} ${y}`;
}
/**
 * Resolves calendar date filter parameters into validated YYYY-MM-DD bounds
 * compatible with MySQL DATE columns (document_date, issue_date).
 */
function resolveDateFilter(input) {
    const rawMode = (input.dateMode || '').toString().trim().toLowerCase();
    const exactDate = input.exactDate ? String(input.exactDate).trim() : '';
    const startDate = input.startDate ? String(input.startDate).trim() : '';
    const endDate = input.endDate ? String(input.endDate).trim() : '';
    const monthNum = input.month !== undefined && input.month !== '' ? Number(input.month) : NaN;
    const yearNum = input.year !== undefined && input.year !== '' ? Number(input.year) : NaN;
    let mode = 'all';
    if (rawMode === 'date' || (!rawMode && exactDate)) {
        mode = 'date';
    }
    else if (rawMode === 'month' || (!rawMode && !isNaN(monthNum))) {
        mode = 'month';
    }
    else if (rawMode === 'year' || (!rawMode && !isNaN(yearNum) && !startDate && !endDate)) {
        mode = 'year';
    }
    else if (rawMode === 'range' || (!rawMode && (startDate || endDate))) {
        mode = 'range';
    }
    if (mode === 'all') {
        return { mode: 'all', periodLabel: 'All Dates', filenamePeriod: 'All_Dates' };
    }
    if (mode === 'date') {
        if (!exactDate || !isValidIsoDate(exactDate)) {
            throw { statusCode: 400, isOperational: true, message: 'Please provide a valid specific date (YYYY-MM-DD).' };
        }
        return {
            mode: 'date',
            startDate: exactDate,
            endDate: exactDate,
            periodLabel: formatReadableIsoDate(exactDate),
            filenamePeriod: exactDate,
        };
    }
    if (mode === 'month') {
        if (!Number.isInteger(monthNum) || monthNum < 1 || monthNum > 12) {
            throw { statusCode: 400, isOperational: true, message: 'Please select a valid month (1-12).' };
        }
        if (!Number.isInteger(yearNum) || yearNum < 1900 || yearNum > 2100) {
            throw { statusCode: 400, isOperational: true, message: 'Please select a valid year.' };
        }
        const mm = String(monthNum).padStart(2, '0');
        const lastDay = new Date(Date.UTC(yearNum, monthNum, 0)).getUTCDate();
        const sDate = `${yearNum}-${mm}-01`;
        const eDate = `${yearNum}-${mm}-${String(lastDay).padStart(2, '0')}`;
        const mName = MONTH_NAMES[monthNum - 1];
        return {
            mode: 'month',
            startDate: sDate,
            endDate: eDate,
            periodLabel: `${mName} ${yearNum}`,
            filenamePeriod: `${mName}_${yearNum}`,
        };
    }
    if (mode === 'year') {
        if (!Number.isInteger(yearNum) || yearNum < 1900 || yearNum > 2100) {
            throw { statusCode: 400, isOperational: true, message: 'Please select a valid year.' };
        }
        return {
            mode: 'year',
            startDate: `${yearNum}-01-01`,
            endDate: `${yearNum}-12-31`,
            periodLabel: `Year ${yearNum}`,
            filenamePeriod: String(yearNum),
        };
    }
    // Custom date range
    if (!startDate && !endDate) {
        return { mode: 'all', periodLabel: 'All Dates', filenamePeriod: 'All_Dates' };
    }
    if (startDate && !isValidIsoDate(startDate)) {
        throw { statusCode: 400, isOperational: true, message: 'Invalid From Date format (expected YYYY-MM-DD).' };
    }
    if (endDate && !isValidIsoDate(endDate)) {
        throw { statusCode: 400, isOperational: true, message: 'Invalid To Date format (expected YYYY-MM-DD).' };
    }
    if (startDate && endDate && startDate > endDate) {
        throw { statusCode: 400, isOperational: true, message: 'From Date cannot be later than To Date.' };
    }
    let periodLabel = 'Custom Range';
    let filenamePeriod = 'Custom_Range';
    if (startDate && endDate) {
        periodLabel = `${formatReadableIsoDate(startDate)} to ${formatReadableIsoDate(endDate)}`;
        filenamePeriod = `${startDate}_to_${endDate}`;
    }
    else if (startDate) {
        periodLabel = `From ${formatReadableIsoDate(startDate)}`;
        filenamePeriod = `From_${startDate}`;
    }
    else if (endDate) {
        periodLabel = `Up to ${formatReadableIsoDate(endDate)}`;
        filenamePeriod = `UpTo_${endDate}`;
    }
    return {
        mode: 'range',
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        periodLabel,
        filenamePeriod,
    };
}
