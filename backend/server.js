"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = __importDefault(require("./app"));
const environment_1 = require("./config/environment");
const logger_1 = require("./utils/logger");
const database_1 = require("./config/database");
const email_service_1 = require("./modules/emails/email.service");
async function bootstrap() {
    try {
        // Verify DB connection
        const pool = (0, database_1.getDbPool)();
        await pool.execute('SELECT 1');
        logger_1.logger.info('Connected to MySQL / MariaDB database successfully.');
        app_1.default.listen(environment_1.config.port, () => {
            logger_1.logger.info(`Sedna Backend Server is running at http://localhost:${environment_1.config.port}`);
            logger_1.logger.info(`API Prefix: ${environment_1.config.apiPrefix}`);
            logger_1.logger.info(`Health check: http://localhost:${environment_1.config.port}${environment_1.config.apiPrefix}/health`);
        });
        // Database-backed 2-day payment reminder worker (runs every 60 seconds, safe under restarts)
        setInterval(() => {
            email_service_1.EmailService.processDueReminders().catch((err) => {
                logger_1.logger.error('Reminder worker tick failed:', err);
            });
        }, 60 * 1000);
    }
    catch (error) {
        logger_1.logger.error('Failed to start server:', error);
        process.exit(1);
    }
}
bootstrap();
