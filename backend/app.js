"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
// Hardcoded environment configuration (no .env file required)
Object.assign(process.env, {
    DATABASE_URL: process.env.DATABASE_URL || 'mysql://sednauser:OjWxlNUC04pymu6oQslE@127.0.0.1:3306/sednadb',
    PORT: process.env.PORT || '5000',
    NODE_ENV: process.env.NODE_ENV || 'development',
    API_PREFIX: process.env.API_PREFIX || '/api/v1',
    CORS_ORIGIN: process.env.CORS_ORIGIN || 'https://sedna.srindustries.tech,http://localhost:4200',
    JWT_SECRET: process.env.JWT_SECRET || 'sedna_technologies_super_secure_jwt_secret_key_2026_q508',
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
    PUPPETEER_EXECUTABLE_PATH: process.env.PUPPETEER_EXECUTABLE_PATH ||
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    SMTP_HOST: process.env.SMTP_HOST || 'smtp.gmail.com',
    SMTP_PORT: process.env.SMTP_PORT || '587',
    SMTP_SECURE: process.env.SMTP_SECURE || 'false',
    SMTP_USER: process.env.SMTP_USER || 'sednatech.help@gmail.com',
    SMTP_PASS: process.env.SMTP_PASS || 'vbst yigo bvvx cdgb',
    SMTP_FROM_NAME: process.env.SMTP_FROM_NAME || 'Sedna Technologies',
    SMTP_FROM_EMAIL: process.env.SMTP_FROM_EMAIL || 'sednatech.help@gmail.com',
});
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const environment_1 = require("./config/environment");
const error_middleware_1 = require("./middleware/error.middleware");
const auth_controller_1 = require("./modules/auth/auth.controller");
const company_controller_1 = require("./modules/company/company.controller");
const customer_controller_1 = require("./modules/customers/customer.controller");
const catalog_controller_1 = require("./modules/catalog/catalog.controller");
const quotation_controller_1 = require("./modules/quotations/quotation.controller");
const invoice_controller_1 = require("./modules/invoices/invoice.controller");
const payment_controller_1 = require("./modules/payments/payment.controller");
const dashboard_controller_1 = require("./modules/dashboard/dashboard.controller");
const report_controller_1 = require("./modules/reports/report.controller");
const user_controller_1 = require("./modules/users/user.controller");
const organization_controller_1 = require("./modules/organizations/organization.controller");
const expense_controller_1 = require("./modules/expenses/expense.controller");
const public_share_controller_1 = require("./modules/invoices/public-share.controller");
const app = (0, express_1.default)();
// Security and CORS
app.use((0, helmet_1.default)({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
}));
const ALLOWED_ORIGINS = (process.env.CORS_ORIGIN || 'https://sedna.srindustries.tech,http://localhost:4200')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
app.use((0, cors_1.default)({
    origin: (origin, callback) => {
        if (!origin || ALLOWED_ORIGINS.includes(origin)) {
            callback(null, true);
        }
        else {
            callback(null, true);
        }
    },
    credentials: true,
}));
app.use(express_1.default.json({ limit: '10mb' }));
app.use(express_1.default.urlencoded({ extended: true, limit: '10mb' }));
// Static uploads directory
app.use('/uploads', express_1.default.static(environment_1.config.uploadDir));
// Health check
app.get(`${environment_1.config.apiPrefix}/health`, (req, res) => {
    res.json({
        status: 'OK',
        app: 'Sedna Technologies Quotation & Invoice Management API',
        version: '1.0.0',
        timestamp: new Date().toISOString(),
    });
});
// API Routes
app.use(`${environment_1.config.apiPrefix}/auth`, auth_controller_1.authRouter);
app.use(`${environment_1.config.apiPrefix}/company`, company_controller_1.companyRouter);
app.use(`${environment_1.config.apiPrefix}/customers`, customer_controller_1.customerRouter);
app.use(`${environment_1.config.apiPrefix}/catalog`, catalog_controller_1.catalogRouter);
app.use(`${environment_1.config.apiPrefix}/quotations`, quotation_controller_1.quotationRouter);
app.use(`${environment_1.config.apiPrefix}/invoices`, invoice_controller_1.invoiceRouter);
app.use(`${environment_1.config.apiPrefix}/payments`, payment_controller_1.paymentRouter);
app.use(`${environment_1.config.apiPrefix}/dashboard`, dashboard_controller_1.dashboardRouter);
app.use(`${environment_1.config.apiPrefix}/reports`, report_controller_1.reportRouter);
app.use(`${environment_1.config.apiPrefix}/users`, user_controller_1.userRouter);
app.use(`${environment_1.config.apiPrefix}/organizations`, organization_controller_1.organizationRouter);
app.use(`${environment_1.config.apiPrefix}/expenses`, expense_controller_1.expenseRouter);
app.use(`${environment_1.config.apiPrefix}/public/invoices/share`, public_share_controller_1.publicShareRouter);
// Serve built Angular frontend when available (supports single-origin Cloudflare Tunnel / LAN access)
const candidateDistDirs = [
    path_1.default.resolve(__dirname, '../../frontend/dist/frontend/browser'),
    path_1.default.resolve(process.cwd(), '../frontend/dist/frontend/browser'),
    path_1.default.resolve(process.cwd(), 'frontend/dist/frontend/browser'),
];
const frontendDistDir = candidateDistDirs.find((dir) => fs_1.default.existsSync(path_1.default.join(dir, 'index.html')));
if (frontendDistDir) {
    app.use(express_1.default.static(frontendDistDir));
    app.use((req, res, next) => {
        if (req.method === 'GET' &&
            !req.path.startsWith(environment_1.config.apiPrefix) &&
            !req.path.startsWith('/uploads')) {
            return res.sendFile(path_1.default.join(frontendDistDir, 'index.html'));
        }
        return next();
    });
}
// 404 handler
app.use((req, res) => {
    res.status(404).json({ success: false, error: `Route not found: ${req.method} ${req.url}` });
});
// Centralized error handler
app.use(error_middleware_1.errorHandler);
exports.default = app;

if (require.main === module) { require('./server.js'); }

if (require.main === module) { require('./server.js'); }
