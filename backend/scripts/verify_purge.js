"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = require("../config/database");
async function verify() {
    const pool = (0, database_1.getDbPool)();
    const [q] = await pool.query('SELECT COUNT(*) as cnt FROM quotations');
    const [i] = await pool.query('SELECT COUNT(*) as cnt FROM invoices');
    const [p] = await pool.query('SELECT COUNT(*) as cnt FROM payments');
    const [c] = await pool.query('SELECT COUNT(*) as cnt FROM customers');
    const [seqs] = await pool.query('SELECT sequence_type, current_number FROM document_sequences');
    console.log('--- VERIFICATION ---');
    console.log('Quotations in DB:', q[0].cnt);
    console.log('Invoices in DB:', i[0].cnt);
    console.log('Payments in DB:', p[0].cnt);
    console.log('Customers in DB (preserved):', c[0].cnt);
    console.log('Document Sequences:', JSON.stringify(seqs));
    await pool.end();
    process.exit(0);
}
verify().catch(e => {
    console.error(e);
    process.exit(1);
});
