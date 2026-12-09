"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.runV2Migration = runV2Migration;
const database_1 = require("../config/database");
const logger_1 = require("../utils/logger");
async function runV2Migration() {
    const pool = (0, database_1.getDbPool)();
    logger_1.logger.info('Running migration for Quotation-to-Invoice enhancement...');
    // 1. Check and add columns to invoice_items
    const [cols] = await pool.execute('DESCRIBE invoice_items');
    const colNames = cols.map((c) => c.Field);
    if (!colNames.includes('item_source')) {
        await pool.execute("ALTER TABLE invoice_items ADD COLUMN item_source ENUM('QUOTATION', 'ADDITIONAL') NOT NULL DEFAULT 'ADDITIONAL' AFTER product_id");
        logger_1.logger.info('Added item_source column to invoice_items');
    }
    if (!colNames.includes('source_quotation_item_id')) {
        await pool.execute('ALTER TABLE invoice_items ADD COLUMN source_quotation_item_id INT NULL AFTER item_source');
        logger_1.logger.info('Added source_quotation_item_id column to invoice_items');
    }
    if (!colNames.includes('item_name')) {
        await pool.execute('ALTER TABLE invoice_items ADD COLUMN item_name VARCHAR(255) NULL AFTER source_quotation_item_id');
        logger_1.logger.info('Added item_name column to invoice_items');
    }
    // 2. Update sequence patterns
    await pool.execute(`UPDATE document_sequences 
     SET prefix = 'QUO', pattern = 'QUO-{YYYY}-{sequence}', padding = 4, \`separator\` = '-'
     WHERE sequence_type = 'QUOTATION'`);
    await pool.execute(`UPDATE document_sequences 
     SET prefix = 'INV', pattern = 'INV-{YYYY}-{sequence}', padding = 4, \`separator\` = '-'
     WHERE sequence_type = 'INVOICE'`);
    logger_1.logger.info('Updated document_sequences patterns to QUO-{YYYY}-{sequence} and INV-{YYYY}-{sequence}');
    // 3. Mark items of already converted invoices as QUOTATION
    await pool.execute(`UPDATE invoice_items ii
     JOIN invoices inv ON ii.invoice_id = inv.id
     SET ii.item_source = 'QUOTATION'
     WHERE inv.quotation_id IS NOT NULL`);
    logger_1.logger.info('V2 Migration completed successfully.');
}
if (require.main === module) {
    runV2Migration()
        .then(() => {
        console.log('Migration done.');
        process.exit(0);
    })
        .catch((err) => {
        console.error('Migration failed:', err);
        process.exit(1);
    });
}
