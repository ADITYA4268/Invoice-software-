"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = require("../config/database");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
async function purgeData() {
    const pool = (0, database_1.getDbPool)();
    console.log('Connecting to database to purge quotation and invoice data...');
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        // Disable foreign key checks for clean truncation/deletion
        await connection.query('SET FOREIGN_KEY_CHECKS = 0');
        console.log('Deleting payments...');
        await connection.query('TRUNCATE TABLE payments');
        console.log('Deleting invoice items...');
        await connection.query('TRUNCATE TABLE invoice_items');
        console.log('Deleting invoices...');
        await connection.query('TRUNCATE TABLE invoices');
        console.log('Deleting quotation revisions...');
        await connection.query('TRUNCATE TABLE quotation_revisions');
        console.log('Deleting quotation package items...');
        await connection.query('TRUNCATE TABLE quotation_package_items');
        console.log('Deleting quotation packages...');
        await connection.query('TRUNCATE TABLE quotation_packages');
        console.log('Deleting quotation items...');
        await connection.query('TRUNCATE TABLE quotation_items');
        console.log('Deleting quotations...');
        await connection.query('TRUNCATE TABLE quotations');
        console.log('Cleaning document_files...');
        await connection.query("DELETE FROM document_files WHERE entity_type IN ('QUOTATION', 'INVOICE')");
        console.log('Cleaning email delivery logs...');
        await connection.query("DELETE FROM email_delivery_logs WHERE entity_type IN ('QUOTATION', 'INVOICE')");
        console.log('Cleaning audit logs...');
        await connection.query("DELETE FROM audit_logs WHERE entity_type IN ('QUOTATION', 'INVOICE', 'PAYMENT')");
        console.log('Resetting document sequences to 0...');
        await connection.query("UPDATE document_sequences SET current_number = 0 WHERE sequence_type IN ('QUOTATION', 'INVOICE')");
        await connection.query('SET FOREIGN_KEY_CHECKS = 1');
        await connection.commit();
        console.log('Database tables cleared and reset successfully!');
    }
    catch (err) {
        await connection.rollback();
        console.error('Failed to clear database tables:', err);
        throw err;
    }
    finally {
        connection.release();
    }
    // Delete generated PDFs from uploads/pdfs
    const pdfDir = path_1.default.join(__dirname, 'uploads', 'pdfs');
    if (fs_1.default.existsSync(pdfDir)) {
        const files = fs_1.default.readdirSync(pdfDir);
        let count = 0;
        for (const f of files) {
            if (f.endsWith('.pdf')) {
                fs_1.default.unlinkSync(path_1.default.join(pdfDir, f));
                count++;
            }
        }
        console.log(`Deleted ${count} generated PDF files from ${pdfDir}`);
    }
    await pool.end();
    console.log('Purge complete!');
}
purgeData().catch(err => {
    console.error(err);
    process.exit(1);
});
