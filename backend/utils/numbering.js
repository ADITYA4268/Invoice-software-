"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateNextDocumentNumber = generateNextDocumentNumber;
exports.formatCustomerNumber = formatCustomerNumber;
exports.extractDocumentYear = extractDocumentYear;
exports.allocateNextCustomerNumber = allocateNextCustomerNumber;
exports.ensureCustomerNumber = ensureCustomerNumber;
exports.generateCustomerDocumentNumber = generateCustomerDocumentNumber;
/**
 * Atomically generates the next sequential document number with row locking
 */
async function generateNextDocumentNumber(connection, sequenceType, documentDate = new Date(), organizationId = 1) {
    // Lock the sequence row FOR UPDATE within this organization
    let [rows] = await connection.execute('SELECT * FROM document_sequences WHERE organization_id = ? AND sequence_type = ? FOR UPDATE', [organizationId, sequenceType]);
    let seqRow = rows[0];
    const now = documentDate;
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yy = String(now.getFullYear()).slice(-2);
    const yyyy = String(now.getFullYear());
    const yearMonth = `${mm}-${yy}`;
    // Indian Financial Year: April 1 to March 31
    const fyStart = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    const fyEnd = String(fyStart + 1).slice(-2);
    const financialYear = `${fyStart}-${fyEnd}`;
    let nextVal = 1;
    if (!seqRow) {
        // Default initial sequences (safe under concurrency via INSERT IGNORE + FOR UPDATE)
        const defaultPrefix = sequenceType === 'QUOTATION'
            ? 'QUO'
            : sequenceType === 'PAYMENT'
                ? 'PAY'
                : sequenceType === 'DEBIT_NOTE'
                    ? 'DN'
                    : 'INV';
        const defaultPattern = sequenceType === 'QUOTATION'
            ? 'QUO-{YYYY}-{sequence}'
            : sequenceType === 'PAYMENT'
                ? 'PAY-{YYYY}-{sequence}'
                : sequenceType === 'DEBIT_NOTE'
                    ? 'DN-{YYYY}-{sequence}'
                    : 'INV-{YYYY}-{sequence}';
        let seedNumber = 0;
        if (sequenceType === 'PAYMENT') {
            const [payStats] = await connection.execute(`SELECT COALESCE(MAX(CAST(SUBSTRING_INDEX(payment_number, '-', -1) AS UNSIGNED)), 0) AS max_num,
                COUNT(*) AS cnt
         FROM payments WHERE organization_id = ?`, [organizationId]);
            seedNumber = Math.max(Number(payStats[0]?.max_num || 0), Number(payStats[0]?.cnt || 0));
        }
        await connection.execute(`INSERT IGNORE INTO document_sequences 
        (organization_id, sequence_type, prefix, \`separator\`, current_number, padding, pattern, \`year_month\`, financial_year)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, [organizationId, sequenceType, defaultPrefix, '-', seedNumber, 4, defaultPattern, yearMonth, financialYear]);
        const [reloaded] = await connection.execute('SELECT * FROM document_sequences WHERE organization_id = ? AND sequence_type = ? FOR UPDATE', [organizationId, sequenceType]);
        seqRow = reloaded[0];
        nextVal = Number(seqRow.current_number) + 1;
        await connection.execute(`UPDATE document_sequences 
       SET current_number = ?, \`year_month\` = ?, financial_year = ?, updated_at = NOW() 
       WHERE organization_id = ? AND sequence_type = ?`, [nextVal, yearMonth, financialYear, organizationId, sequenceType]);
    }
    else {
        nextVal = Number(seqRow.current_number) + 1;
        await connection.execute(`UPDATE document_sequences 
       SET current_number = ?, \`year_month\` = ?, financial_year = ?, updated_at = NOW() 
       WHERE organization_id = ? AND sequence_type = ?`, [nextVal, yearMonth, financialYear, organizationId, sequenceType]);
    }
    const paddedSequence = String(nextVal).padStart(seqRow.padding || 3, '0');
    // Format using pattern
    let formatted = seqRow.pattern || '{prefix}{separator}{sequence}{separator}{MM-YY}';
    formatted = formatted.replace(/{prefix}/g, seqRow.prefix || '');
    formatted = formatted.replace(/{separator}/g, seqRow.separator || '|');
    formatted = formatted.replace(/{sequence}/g, paddedSequence);
    formatted = formatted.replace(/{MM-YY}/g, yearMonth);
    formatted = formatted.replace(/{YYYY}/g, yyyy);
    formatted = formatted.replace(/{FY}/g, financialYear);
    return formatted;
}
/**
 * Formats a numeric sequence value as a zero-padded 4-digit string (or full digits if > 9999).
 */
function formatCustomerNumber(value) {
    const str = String(value).trim();
    return str.length >= 4 ? str : str.padStart(4, '0');
}
/**
 * Extracts a 4-digit year from a Date or YYYY-MM-DD string using the existing document-date convention.
 */
function extractDocumentYear(documentDate = new Date()) {
    if (typeof documentDate === 'string') {
        const match = documentDate.trim().match(/^(\d{4})-/);
        if (match)
            return match[1];
        const parsed = new Date(documentDate);
        if (!Number.isNaN(parsed.getTime())) {
            return String(parsed.getFullYear());
        }
        return String(new Date().getFullYear());
    }
    const d = documentDate instanceof Date && !Number.isNaN(documentDate.getTime())
        ? documentDate
        : new Date();
    return String(d.getFullYear());
}
/**
 * Atomically allocates the next permanent customer number using row locking on document_sequences.
 * Must be called inside a database transaction.
 */
async function allocateNextCustomerNumber(connection, organizationId = 1) {
    const now = new Date();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yy = String(now.getFullYear()).slice(-2);
    const yearMonth = `${mm}-${yy}`;
    const fyStart = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    const fyEnd = String(fyStart + 1).slice(-2);
    const financialYear = `${fyStart}-${fyEnd}`;
    let [rows] = await connection.execute("SELECT * FROM document_sequences WHERE organization_id = ? AND sequence_type = 'CUSTOMER' FOR UPDATE", [organizationId]);
    if (!rows || rows.length === 0) {
        const [custStats] = await connection.execute(`SELECT COALESCE(MAX(CAST(customer_number AS UNSIGNED)), 0) AS max_num
       FROM customers
       WHERE organization_id = ? AND customer_number REGEXP '^[0-9]+$'`, [organizationId]);
        const seedNum = Number(custStats[0]?.max_num || 0);
        await connection.execute(`INSERT IGNORE INTO document_sequences
        (organization_id, sequence_type, prefix, \`separator\`, current_number, padding, pattern, \`year_month\`, financial_year)
       VALUES (?, 'CUSTOMER', '', '', ?, 4, '{sequence}', ?, ?)`, [organizationId, seedNum, yearMonth, financialYear]);
        [rows] = await connection.execute("SELECT * FROM document_sequences WHERE organization_id = ? AND sequence_type = 'CUSTOMER' FOR UPDATE", [organizationId]);
    }
    const seqRow = rows[0];
    let nextVal = Number(seqRow.current_number) + 1;
    let candidate = formatCustomerNumber(nextVal);
    // Guard against any pre-existing customer_number collision within this organization
    while (true) {
        const [existing] = await connection.execute('SELECT id FROM customers WHERE organization_id = ? AND customer_number = ? LIMIT 1', [organizationId, candidate]);
        if (!existing || existing.length === 0)
            break;
        nextVal += 1;
        candidate = formatCustomerNumber(nextVal);
    }
    await connection.execute(`UPDATE document_sequences
     SET current_number = ?, \`year_month\` = ?, financial_year = ?, updated_at = NOW()
     WHERE organization_id = ? AND sequence_type = 'CUSTOMER'`, [nextVal, yearMonth, financialYear, organizationId]);
    return candidate;
}
/**
 * Ensures a customer has a permanent customer_number, returning the existing one or
 * atomically assigning one if missing. Must be called inside a transaction.
 */
async function ensureCustomerNumber(connection, customerId, organizationId = 1) {
    const [rows] = await connection.execute('SELECT id, customer_number FROM customers WHERE id = ? AND organization_id = ? FOR UPDATE', [customerId, organizationId]);
    if (!rows || rows.length === 0) {
        throw { statusCode: 404, isOperational: true, message: 'Customer not found.' };
    }
    const existing = rows[0].customer_number ? String(rows[0].customer_number).trim() : '';
    if (existing) {
        return existing;
    }
    const assigned = await allocateNextCustomerNumber(connection, organizationId);
    await connection.execute('UPDATE customers SET customer_number = ? WHERE id = ? AND organization_id = ?', [assigned, customerId, organizationId]);
    return assigned;
}
/**
 * Generates a customer-wise quotation or invoice number in the format:
 * QUO-{YYYY}-{CUSTOMER_NUMBER} or INV-{YYYY}-{CUSTOMER_NUMBER}.
 * Reuses the customer's permanent customer_number across all quotations and invoices.
 */
async function generateCustomerDocumentNumber(connection, customerId, docType, documentDate = new Date(), organizationId = 1) {
    const customerNumber = await ensureCustomerNumber(connection, customerId, organizationId);
    const year = extractDocumentYear(documentDate);
    const prefix = docType === 'QUOTATION' ? 'QUO' : 'INV';
    return {
        documentNumber: `${prefix}-${year}-${customerNumber}`,
        customerNumber,
    };
}
