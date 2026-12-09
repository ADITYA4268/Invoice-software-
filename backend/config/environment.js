"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.config = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
dotenv_1.default.config({ path: path_1.default.resolve(__dirname, '../../.env') });
exports.config = {
    port: parseInt(process.env.PORT || '5000', 10),
    nodeEnv: process.env.NODE_ENV || 'development',
    apiPrefix: process.env.API_PREFIX || '/api/v1',
    corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:4200',
    jwtSecret: process.env.JWT_SECRET || 'sedna_technologies_super_secure_jwt_secret_key_2026_q508',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
    databaseUrl: process.env.DATABASE_URL || 'mysql://root:@localhost:3306/sedna_quotation_invoice',
    puppeteerExecutablePath: process.env.PUPPETEER_EXECUTABLE_PATH ||
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    smtp: {
        host: process.env.SMTP_HOST || '',
        port: parseInt(process.env.SMTP_PORT || '587', 10),
        secure: process.env.SMTP_SECURE === 'true',
        user: process.env.SMTP_USER || '',
        pass: process.env.SMTP_PASS || '',
        fromName: process.env.SMTP_FROM_NAME || 'Sedna Technologies',
        fromEmail: process.env.SMTP_FROM_EMAIL || 'info@sednainfosystems.com',
    },
    uploadDir: path_1.default.resolve(__dirname, '../../uploads'),
};
