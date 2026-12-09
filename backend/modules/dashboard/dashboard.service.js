"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DashboardService = void 0;
const database_1 = require("../../config/database");
function getFiscalRange(fiscalPeriod = 'this_fy', now = new Date()) {
    // Indian Fiscal Year: April 1 to March 31
    const currentFyStartYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    let startYear = currentFyStartYear;
    let label = `FY ${startYear}-${String(startYear + 1).slice(-2)}`;
    if (fiscalPeriod === 'prev_fy') {
        startYear = currentFyStartYear - 1;
        label = `Previous Fiscal Year (${startYear}-${String(startYear + 1).slice(-2)})`;
    }
    else if (fiscalPeriod === 'this_year') {
        const y = now.getFullYear();
        const months = Array.from({ length: 12 }, (_, idx) => {
            const m = String(idx + 1).padStart(2, '0');
            const monthName = new Date(y, idx, 1).toLocaleString('en-US', { month: 'short' });
            return { key: `${y}-${m}`, label: `${monthName} ${y}` };
        });
        return { startDate: `${y}-01-01`, endDate: `${y}-12-31`, label: `Calendar Year ${y}`, months };
    }
    const startDate = `${startYear}-04-01`;
    const endDate = `${startYear + 1}-03-31`;
    const months = [];
    for (let i = 0; i < 12; i++) {
        const dt = new Date(startYear, 3 + i, 1);
        const y = dt.getFullYear();
        const m = String(dt.getMonth() + 1).padStart(2, '0');
        const monthName = dt.toLocaleString('en-US', { month: 'short' });
        months.push({ key: `${y}-${m}`, label: `${monthName} ${y}` });
    }
    return { startDate, endDate, label, months };
}
class DashboardService {
    static async getMetrics(period, startDate, endDate, organizationId = 1, salesPeriod = 'this_fy') {
        const conditionsQuotes = ['organization_id = ?'];
        const conditionsInvoices = ['organization_id = ?'];
        const paramsQuotes = [organizationId];
        const paramsInvoices = [organizationId];
        const now = new Date();
        if (period === 'this_month') {
            const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
            conditionsQuotes.push('document_date >= ?');
            conditionsInvoices.push('issue_date >= ?');
            paramsQuotes.push(firstDay);
            paramsInvoices.push(firstDay);
        }
        else if (period === 'last_month') {
            const firstDayPrev = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().split('T')[0];
            const lastDayPrev = new Date(now.getFullYear(), now.getMonth(), 0).toISOString().split('T')[0];
            conditionsQuotes.push('document_date >= ? AND document_date <= ?');
            conditionsInvoices.push('issue_date >= ? AND issue_date <= ?');
            paramsQuotes.push(firstDayPrev, lastDayPrev);
            paramsInvoices.push(firstDayPrev, lastDayPrev);
        }
        else if (startDate && endDate) {
            conditionsQuotes.push('document_date >= ? AND document_date <= ?');
            conditionsInvoices.push('issue_date >= ? AND issue_date <= ?');
            paramsQuotes.push(startDate, endDate);
            paramsInvoices.push(startDate, endDate);
        }
        const dateFilterQuotes = `WHERE ${conditionsQuotes.join(' AND ')}`;
        const dateFilterInvoices = `WHERE ${conditionsInvoices.join(' AND ')}`;
        // 1. Quotation stats (org-scoped)
        const quoteStatsRows = await (0, database_1.query)(`SELECT 
        COUNT(*) as total_count,
        SUM(grand_total) as total_value,
        SUM(CASE WHEN status = 'DRAFT' THEN 1 ELSE 0 END) as draft_count,
        SUM(CASE WHEN status = 'SENT' THEN 1 ELSE 0 END) as sent_count,
        SUM(CASE WHEN status = 'ACCEPTED' THEN 1 ELSE 0 END) as accepted_count,
        SUM(CASE WHEN status = 'REJECTED' THEN 1 ELSE 0 END) as rejected_count,
        SUM(CASE WHEN status = 'EXPIRED' THEN 1 ELSE 0 END) as expired_count,
        SUM(CASE WHEN status = 'CONVERTED' THEN 1 ELSE 0 END) as converted_count
       FROM quotations ${dateFilterQuotes}`, paramsQuotes);
        const quoteStats = quoteStatsRows[0] || {};
        const totalQuotes = Number(quoteStats?.total_count || 0);
        const acceptedCount = Number(quoteStats?.accepted_count || 0);
        const convertedCount = Number(quoteStats?.converted_count || 0);
        const decidedDenominator = totalQuotes - Number(quoteStats?.draft_count || 0);
        const conversionRate = decidedDenominator > 0
            ? Math.round(((acceptedCount + convertedCount) / decidedDenominator) * 100)
            : 0;
        // 2. Invoice stats (org-scoped)
        const invoiceStatsRows = await (0, database_1.query)(`SELECT 
        COUNT(*) as total_invoices,
        SUM(grand_total) as total_invoiced,
        SUM(paid_amount) as total_paid,
        SUM(balance_due) as total_outstanding,
        SUM(CASE WHEN status = 'ISSUED' AND (payment_status = 'OVERDUE' OR (due_date < CURDATE() AND balance_due > 0)) THEN 1 ELSE 0 END) as overdue_count,
        SUM(CASE WHEN status = 'ISSUED' AND (payment_status = 'OVERDUE' OR (due_date < CURDATE() AND balance_due > 0)) THEN balance_due ELSE 0 END) as overdue_amount
       FROM invoices ${dateFilterInvoices}`, paramsInvoices);
        const invoiceStats = invoiceStatsRows[0] || {};
        // 3. Total Receivables Ageing (ISSUED invoices with balance_due > 0 only; excludes DRAFT, CANCELLED, PAID)
        const ageingRows = await (0, database_1.query)(`SELECT
        COALESCE(SUM(balance_due), 0) AS total_receivables,
        COALESCE(SUM(CASE WHEN due_date IS NULL OR DATEDIFF(CURDATE(), due_date) <= 0 THEN balance_due ELSE 0 END), 0) AS current_amount,
        COALESCE(SUM(CASE WHEN DATEDIFF(CURDATE(), due_date) BETWEEN 1 AND 15 THEN balance_due ELSE 0 END), 0) AS overdue_1_15,
        COALESCE(SUM(CASE WHEN DATEDIFF(CURDATE(), due_date) BETWEEN 16 AND 30 THEN balance_due ELSE 0 END), 0) AS overdue_16_30,
        COALESCE(SUM(CASE WHEN DATEDIFF(CURDATE(), due_date) BETWEEN 31 AND 45 THEN balance_due ELSE 0 END), 0) AS overdue_31_45,
        COALESCE(SUM(CASE WHEN DATEDIFF(CURDATE(), due_date) > 45 THEN balance_due ELSE 0 END), 0) AS above_45
       FROM invoices
       WHERE organization_id = ?
         AND status = 'ISSUED'
         AND balance_due > 0
         AND payment_status != 'PAID'`, [organizationId]);
        const ageing = ageingRows[0] || {};
        // 4. Sales, Receipts, and Expenses monthly chart (org-scoped)
        const fiscal = getFiscalRange(salesPeriod, now);
        const monthlySalesRows = await (0, database_1.query)(`SELECT DATE_FORMAT(issue_date, '%Y-%m') AS ym, COALESCE(SUM(grand_total), 0) AS total
       FROM invoices
       WHERE organization_id = ? AND status = 'ISSUED' AND issue_date >= ? AND issue_date <= ?
       GROUP BY ym`, [organizationId, fiscal.startDate, fiscal.endDate]);
        const monthlyReceiptsRows = await (0, database_1.query)(`SELECT DATE_FORMAT(payment_date, '%Y-%m') AS ym, COALESCE(SUM(amount), 0) AS total
       FROM payments
       WHERE organization_id = ? AND status = 'RECORDED' AND payment_date >= ? AND payment_date <= ?
       GROUP BY ym`, [organizationId, fiscal.startDate, fiscal.endDate]);
        const monthlyExpensesRows = await (0, database_1.query)(`SELECT DATE_FORMAT(expense_date, '%Y-%m') AS ym, COALESCE(SUM(amount), 0) AS total
       FROM expenses
       WHERE organization_id = ? AND expense_date >= ? AND expense_date <= ?
       GROUP BY ym`, [organizationId, fiscal.startDate, fiscal.endDate]);
        const salesMap = new Map(monthlySalesRows.map((r) => [r.ym, Number(r.total || 0)]));
        const receiptsMap = new Map(monthlyReceiptsRows.map((r) => [r.ym, Number(r.total || 0)]));
        const expensesMap = new Map(monthlyExpensesRows.map((r) => [r.ym, Number(r.total || 0)]));
        let totalSales = 0;
        let totalReceipts = 0;
        let totalExpenses = 0;
        const monthlySeries = fiscal.months.map((m) => {
            const s = salesMap.get(m.key) || 0;
            const r = receiptsMap.get(m.key) || 0;
            const e = expensesMap.get(m.key) || 0;
            totalSales += s;
            totalReceipts += r;
            totalExpenses += e;
            return {
                month: m.key,
                label: m.label,
                sales: s,
                receipts: r,
                expenses: e,
            };
        });
        // 5. Recent activities (org-scoped)
        const recentQuotations = await (0, database_1.query)(`SELECT q.id, q.quotation_number, q.document_date, q.quotation_title, q.grand_total, q.status, c.name as customer_name
       FROM quotations q JOIN customers c ON q.customer_id = c.id
       WHERE q.organization_id = ?
       ORDER BY q.id DESC LIMIT 5`, [organizationId]);
        const recentInvoices = await (0, database_1.query)(`SELECT i.id, i.invoice_number, i.issue_date, i.due_date, i.grand_total, i.balance_due, i.payment_status, i.status, c.name as customer_name
       FROM invoices i JOIN customers c ON i.customer_id = c.id
       WHERE i.organization_id = ?
       ORDER BY i.id DESC LIMIT 5`, [organizationId]);
        const recentPayments = await (0, database_1.query)(`SELECT p.id, p.payment_number, p.payment_date, p.amount, p.payment_method, i.invoice_number, c.name as customer_name
       FROM payments p
       JOIN invoices i ON p.invoice_id = i.id
       JOIN customers c ON i.customer_id = c.id
       WHERE p.organization_id = ? AND p.status = 'RECORDED'
       ORDER BY p.id DESC LIMIT 5`, [organizationId]);
        return {
            quotations: {
                total_count: totalQuotes,
                total_value: Number(quoteStats?.total_value || 0),
                draft_count: Number(quoteStats?.draft_count || 0),
                sent_count: Number(quoteStats?.sent_count || 0),
                accepted_count: acceptedCount,
                rejected_count: Number(quoteStats?.rejected_count || 0),
                expired_count: Number(quoteStats?.expired_count || 0),
                converted_count: convertedCount,
                conversion_rate_percentage: conversionRate,
            },
            invoices: {
                total_invoices: Number(invoiceStats?.total_invoices || 0),
                total_invoiced: Number(invoiceStats?.total_invoiced || 0),
                total_paid: Number(invoiceStats?.total_paid || 0),
                total_outstanding: Number(invoiceStats?.total_outstanding || 0),
                overdue_count: Number(invoiceStats?.overdue_count || 0),
                overdue_amount: Number(invoiceStats?.overdue_amount || 0),
            },
            receivables: {
                total_receivables: Number(ageing.total_receivables || 0),
                current: Number(ageing.current_amount || 0),
                overdue_1_15: Number(ageing.overdue_1_15 || 0),
                overdue_16_30: Number(ageing.overdue_16_30 || 0),
                overdue_31_45: Number(ageing.overdue_31_45 || 0),
                above_45: Number(ageing.above_45 || 0),
            },
            salesAndExpenses: {
                period: salesPeriod,
                label: fiscal.label,
                startDate: fiscal.startDate,
                endDate: fiscal.endDate,
                total_sales: totalSales,
                total_receipts: totalReceipts,
                total_expenses: totalExpenses,
                monthly: monthlySeries,
            },
            recentQuotations,
            recentInvoices,
            recentPayments,
        };
    }
}
exports.DashboardService = DashboardService;
