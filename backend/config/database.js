"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getDbPool = getDbPool;
exports.query = query;
exports.withTransaction = withTransaction;
const promise_1 = __importDefault(require("mysql2/promise"));
const environment_1 = require("./environment");
let pool = null;
function getDbPool() {
    if (!pool) {
        // Parse DATABASE_URL or fallback
        // e.g., mysql://root:@localhost:3306/sedna_quotation_invoice
        const url = new URL(environment_1.config.databaseUrl);
        pool = promise_1.default.createPool({
            host: url.hostname || 'localhost',
            port: parseInt(url.port || '3306', 10),
            user: url.username || 'root',
            password: url.password || '',
            database: url.pathname.replace(/^\//, '') || 'sedna_quotation_invoice',
            waitForConnections: true,
            connectionLimit: 20,
            queueLimit: 0,
            charset: 'utf8mb4',
            decimalNumbers: true,
        });
    }
    return pool;
}
async function query(sql, params = []) {
    const [rows] = await getDbPool().execute(sql, params);
    return rows;
}
async function withTransaction(callback) {
    const connection = await getDbPool().getConnection();
    await connection.beginTransaction();
    try {
        const result = await callback(connection);
        await connection.commit();
        return result;
    }
    catch (error) {
        await connection.rollback();
        throw error;
    }
    finally {
        connection.release();
    }
}
