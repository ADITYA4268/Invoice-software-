"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EmailService = void 0;
exports.parseAndValidateEmails = parseAndValidateEmails;
const nodemailer_1 = __importDefault(require("nodemailer"));
const os_1 = __importDefault(require("os"));
const database_1 = require("../../config/database");
const environment_1 = require("../../config/environment");
const logger_1 = require("../../utils/logger");
const invoice_service_1 = require("../invoices/invoice.service");
const company_service_1 = require("../company/company.service");
const customer_service_1 = require("../customers/customer.service");
const pdf_service_1 = require("../pdf/pdf.service");
const organization_service_1 = require("../organizations/organization.service");
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function parseAndValidateEmails(list) {
    if (!list)
        return [];
    const rawArr = Array.isArray(list) ? list : String(list).split(/[,;\n]/);
    const seen = new Set();
    const valid = [];
    for (const item of rawArr) {
        const clean = String(item || '').trim().toLowerCase();
        if (!clean)
            continue;
        if (!EMAIL_REGEX.test(clean)) {
            throw { statusCode: 400, isOperational: true, message: `Invalid email address: ${clean}` };
        }
        if (!seen.has(clean)) {
            seen.add(clean);
            valid.push(clean);
        }
    }
    return valid;
}
function formatInr(num) {
    return Number(num || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}
function formatDateDisplay(d) {
    if (!d)
        return 'On Receipt';
    const dt = new Date(d);
    if (Number.isNaN(dt.getTime()))
        return String(d);
    return `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()}`;
}
function escapeHtml(val) {
    return String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}
class EmailService {
    static customTransport = null;
    /**
     * Allows automated tests to inject a deterministic SMTP transport (including simulated failures).
     */
    static setTestTransport(fn) {
        this.customTransport = fn;
    }
    static isSmtpConfigured() {
        if (this.customTransport)
            return true;
        return Boolean(environment_1.config.smtp.host && environment_1.config.smtp.user && environment_1.config.smtp.pass);
    }
    static async deliverViaSmtp(mailOptions) {
        if (this.customTransport) {
            return this.customTransport(mailOptions);
        }
        if (!environment_1.config.smtp.host || !environment_1.config.smtp.user || !environment_1.config.smtp.pass) {
            throw {
                statusCode: 503,
                isOperational: true,
                message: 'SMTP email service is not configured. Please configure SMTP_HOST, SMTP_USER, and SMTP_PASS in backend/.env.',
            };
        }
        const transporter = nodemailer_1.default.createTransport({
            host: environment_1.config.smtp.host,
            port: environment_1.config.smtp.port,
            secure: environment_1.config.smtp.secure,
            auth: {
                user: environment_1.config.smtp.user,
                pass: environment_1.config.smtp.pass,
            },
        });
        return transporter.sendMail({
            from: mailOptions.from,
            to: mailOptions.to.join(', '),
            cc: mailOptions.cc && mailOptions.cc.length ? mailOptions.cc.join(', ') : undefined,
            bcc: mailOptions.bcc && mailOptions.bcc.length ? mailOptions.bcc.join(', ') : undefined,
            subject: mailOptions.subject,
            html: mailOptions.html,
            attachments: mailOptions.attachments.map((a) => ({
                filename: a.filename,
                content: a.content,
                contentType: a.contentType || 'application/pdf',
            })),
        });
    }
    static async getInvoiceEmailSummary(invoiceId, organizationId = 1) {
        await invoice_service_1.InvoiceService.getById(invoiceId, organizationId);
        const history = await (0, database_1.query)(`SELECT l.*, u.name as sent_by_name
       FROM email_delivery_logs l
       LEFT JOIN users u ON l.sent_by_id = u.id
       WHERE l.organization_id = ? AND l.entity_type = 'INVOICE' AND l.entity_id = ?
       ORDER BY l.id DESC`, [organizationId, invoiceId]);
        const lastEmailSent = history.find((h) => h.status === 'SENT') || null;
        const lastAttemptedEmail = history[0] || null;
        const schedRows = await (0, database_1.query)('SELECT * FROM invoice_reminder_schedules WHERE invoice_id = ? AND organization_id = ? LIMIT 1', [invoiceId, organizationId]);
        return {
            history,
            lastEmailSent,
            lastAttemptedEmail,
            reminderSchedule: schedRows[0] || null,
            smtpConfigured: this.isSmtpConfigured(),
        };
    }
    static async setReminderEnabled(invoiceId, enabled, organizationId = 1) {
        const invoice = await invoice_service_1.InvoiceService.getById(invoiceId, organizationId);
        const existing = await (0, database_1.query)('SELECT * FROM invoice_reminder_schedules WHERE invoice_id = ? AND organization_id = ? LIMIT 1', [invoiceId, organizationId]);
        if (existing.length === 0) {
            const recipients = invoice.customer_email ? [invoice.customer_email] : [];
            const nextAt = enabled && invoice.status === 'ISSUED' && Number(invoice.balance_due) > 0
                ? new Date(Date.now() + 2 * 86400000)
                : null;
            await (0, database_1.query)(`INSERT INTO invoice_reminder_schedules
         (organization_id, invoice_id, is_enabled, recipient_emails_json, next_reminder_at)
         VALUES (?, ?, ?, ?, ?)`, [organizationId, invoiceId, enabled ? 1 : 0, JSON.stringify(recipients), nextAt]);
        }
        else {
            const nextAt = enabled && invoice.status === 'ISSUED' && Number(invoice.balance_due) > 0
                ? existing[0].next_reminder_at || new Date(Date.now() + 2 * 86400000)
                : null;
            await (0, database_1.query)('UPDATE invoice_reminder_schedules SET is_enabled = ?, next_reminder_at = ? WHERE invoice_id = ? AND organization_id = ?', [enabled ? 1 : 0, nextAt, invoiceId, organizationId]);
        }
        const updated = await (0, database_1.query)('SELECT * FROM invoice_reminder_schedules WHERE invoice_id = ? AND organization_id = ? LIMIT 1', [invoiceId, organizationId]);
        return updated[0];
    }
    static async sendInvoiceEmail(params) {
        const toList = parseAndValidateEmails(params.to);
        if (toList.length === 0) {
            throw { statusCode: 400, isOperational: true, message: 'At least one recipient email is required.' };
        }
        const ccList = parseAndValidateEmails(params.cc);
        const bccList = parseAndValidateEmails(params.bcc);
        const invoice = await invoice_service_1.InvoiceService.getById(params.invoiceId, params.organizationId);
        const company = await company_service_1.CompanyService.getProfile(params.organizationId);
        const org = await organization_service_1.OrganizationService.getById(params.organizationId);
        // Optionally save newly added emails to customer_emails (never overwriting primary email)
        if (params.saveNewEmailsToCustomer && params.saveNewEmailsToCustomer.length > 0) {
            const toSave = parseAndValidateEmails(params.saveNewEmailsToCustomer);
            for (const em of toSave) {
                await customer_service_1.CustomerService.addEmail(invoice.customer_id, em, 'Additional', params.organizationId);
            }
        }
        const senderName = company.display_name || company.legal_name || org.name || environment_1.config.smtp.fromName;
        const senderEmail = environment_1.config.smtp.fromEmail || environment_1.config.smtp.user || company.email;
        const fromHeader = `${senderName} <${senderEmail}>`;
        const safeFileNum = String(invoice.invoice_number).replace(/[\/\\|]/g, '_');
        const attachmentName = `${safeFileNum}.pdf`;
        const pdfBuffer = await pdf_service_1.PdfService.generateInvoicePdf(invoice.id, params.organizationId);
        const bodyHtml = params.body.includes('<')
            ? params.body
            : `<div style="font-family: Arial, sans-serif; font-size: 14px; line-height: 1.6; color: #1e293b;">${escapeHtml(params.body).replace(/\n/g, '<br/>')}</div>`;
        const existingSent = await (0, database_1.query)(`SELECT id FROM email_delivery_logs
       WHERE organization_id = ? AND entity_type = 'INVOICE' AND entity_id = ? AND status = 'SENT' LIMIT 1`, [params.organizationId, invoice.id]);
        const emailType = existingSent.length === 0 ? 'INITIAL_INVOICE' : 'MANUAL';
        const insertRes = await (0, database_1.query)(`INSERT INTO email_delivery_logs
       (organization_id, entity_type, entity_id, email_type, trigger_type, recipient_email, cc_emails, bcc_emails, subject, body_html, attachments_json, status, last_attempted_at, sent_by_id)
       VALUES (?, 'INVOICE', ?, ?, 'MANUAL', ?, ?, ?, ?, ?, ?, 'PENDING', NOW(), ?)`, [
            params.organizationId,
            invoice.id,
            emailType,
            toList.join(', '),
            ccList.length ? ccList.join(', ') : null,
            bccList.length ? bccList.join(', ') : null,
            params.subject,
            bodyHtml,
            JSON.stringify([attachmentName]),
            params.userId,
        ]);
        const logId = insertRes.insertId;
        try {
            await this.deliverViaSmtp({
                from: fromHeader,
                to: toList,
                cc: ccList,
                bcc: bccList,
                subject: params.subject,
                html: bodyHtml,
                attachments: [{ filename: attachmentName, content: pdfBuffer, contentType: 'application/pdf' }],
            });
            await (0, database_1.query)(`UPDATE email_delivery_logs SET status = 'SENT', delivered_at = NOW(), sent_at = NOW(), error_message = NULL WHERE id = ?`, [logId]);
            // Enable & schedule 2-day automatic payment reminder if issued and balance remains
            const shouldEnableReminder = params.enableReminders !== false &&
                invoice.status === 'ISSUED' &&
                Number(invoice.balance_due) > 0;
            const nextReminderAt = shouldEnableReminder ? new Date(Date.now() + 2 * 86400000) : null;
            await (0, database_1.query)(`INSERT INTO invoice_reminder_schedules
         (organization_id, invoice_id, is_enabled, recipient_emails_json, cc_emails_json, bcc_emails_json, last_sent_at, next_reminder_at)
         VALUES (?, ?, ?, ?, ?, ?, NOW(), ?)
         ON DUPLICATE KEY UPDATE
           recipient_emails_json = VALUES(recipient_emails_json),
           cc_emails_json = VALUES(cc_emails_json),
           bcc_emails_json = VALUES(bcc_emails_json),
           is_enabled = IF(? = 1, TRUE, is_enabled),
           last_sent_at = NOW(),
           next_reminder_at = VALUES(next_reminder_at),
           last_error = NULL`, [
                params.organizationId,
                invoice.id,
                shouldEnableReminder ? 1 : 0,
                JSON.stringify(toList),
                ccList.length ? JSON.stringify(ccList) : null,
                bccList.length ? JSON.stringify(bccList) : null,
                nextReminderAt,
                shouldEnableReminder ? 1 : 0,
            ]);
            return {
                logId,
                status: 'SENT',
                nextReminderAt,
            };
        }
        catch (err) {
            const errMsg = err?.message || 'SMTP delivery failed.';
            await (0, database_1.query)(`UPDATE email_delivery_logs SET status = 'FAILED', error_message = ? WHERE id = ?`, [errMsg, logId]);
            throw {
                statusCode: err?.statusCode || 502,
                isOperational: true,
                message: errMsg,
                logId,
            };
        }
    }
    /**
     * Sends thank-you email after a committed payment transaction.
     * Never throws or rolls back the committed payment.
     */
    static async sendPaymentThankYouEmail(params) {
        const { payment, organizationId, userId } = params;
        const invoice = await invoice_service_1.InvoiceService.getById(payment.invoice_id, organizationId);
        const company = await company_service_1.CompanyService.getProfile(organizationId);
        const org = await organization_service_1.OrganizationService.getById(organizationId);
        const rawRecipients = params.recipientEmails && params.recipientEmails.length > 0
            ? params.recipientEmails
            : invoice.customer_email
                ? [invoice.customer_email]
                : [];
        let toList = [];
        try {
            toList = parseAndValidateEmails(rawRecipients);
        }
        catch {
            toList = [];
        }
        if (toList.length === 0) {
            return { sent: false, logId: 0, error: 'No valid customer recipient email available.' };
        }
        const senderName = company.display_name || company.legal_name || org.name || environment_1.config.smtp.fromName;
        const senderEmail = environment_1.config.smtp.fromEmail || environment_1.config.smtp.user || company.email;
        const fromHeader = `${senderName} <${senderEmail}>`;
        const remainingBalance = Number(invoice.balance_due || 0);
        const isFull = remainingBalance <= 0;
        const statusLine = isFull
            ? 'Payment has been received in full. Remaining balance is ₹0.00.'
            : `Partial payment received. Remaining outstanding balance: ₹${formatInr(remainingBalance)}.`;
        const subject = `Payment Received - Invoice ${invoice.invoice_number}`;
        const bodyText = `Dear ${invoice.customer_name},

Thank you for your payment.
We have successfully received your payment against invoice ${invoice.invoice_number}.

Payment Details:
Invoice Number: ${invoice.invoice_number}
Payment Number: ${payment.payment_number}
Payment Date: ${formatDateDisplay(payment.payment_date)}
Amount Received: ₹${formatInr(payment.amount)}
Remaining Balance: ₹${formatInr(remainingBalance)}
${statusLine}

Thank you for choosing ${senderName}.

Regards,
${senderName}`;
        const bodyHtml = `<div style="font-family: Arial, sans-serif; font-size: 14px; line-height: 1.6; color: #1e293b;">${escapeHtml(bodyText).replace(/\n/g, '<br/>')}</div>`;
        const receiptPdf = await pdf_service_1.PdfService.generatePaymentReceiptPdf(payment.id, organizationId);
        const invoicePdf = await pdf_service_1.PdfService.generateInvoicePdf(invoice.id, organizationId);
        const receiptName = `Receipt-${String(payment.payment_number).replace(/[\/\\|]/g, '_')}.pdf`;
        const invoiceName = `Invoice-${String(invoice.invoice_number).replace(/[\/\\|]/g, '_')}.pdf`;
        const insertRes = await (0, database_1.query)(`INSERT INTO email_delivery_logs
       (organization_id, entity_type, entity_id, email_type, trigger_type, recipient_email, subject, body_html, attachments_json, status, last_attempted_at, sent_by_id)
       VALUES (?, 'INVOICE', ?, 'PAYMENT_CONFIRMATION', 'AUTOMATIC', ?, ?, ?, ?, 'PENDING', NOW(), ?)`, [
            organizationId,
            invoice.id,
            toList.join(', '),
            subject,
            bodyHtml,
            JSON.stringify([receiptName, invoiceName]),
            userId,
        ]);
        const logId = insertRes.insertId;
        try {
            await this.deliverViaSmtp({
                from: fromHeader,
                to: toList,
                subject,
                html: bodyHtml,
                attachments: [
                    { filename: receiptName, content: receiptPdf.buffer, contentType: 'application/pdf' },
                    { filename: invoiceName, content: invoicePdf, contentType: 'application/pdf' },
                ],
            });
            await (0, database_1.query)(`UPDATE email_delivery_logs SET status = 'SENT', delivered_at = NOW(), sent_at = NOW(), error_message = NULL WHERE id = ?`, [logId]);
            if (isFull) {
                await (0, database_1.query)('UPDATE invoice_reminder_schedules SET is_enabled = FALSE, next_reminder_at = NULL WHERE invoice_id = ? AND organization_id = ?', [invoice.id, organizationId]);
            }
            else {
                // Reschedule next reminder 2 days after successful payment confirmation
                await (0, database_1.query)(`UPDATE invoice_reminder_schedules
           SET last_sent_at = NOW(), next_reminder_at = DATE_ADD(NOW(), INTERVAL 2 DAY), last_error = NULL
           WHERE invoice_id = ? AND organization_id = ? AND is_enabled = TRUE`, [invoice.id, organizationId]);
            }
            return { sent: true, logId };
        }
        catch (err) {
            const errMsg = err?.message || 'SMTP delivery failed.';
            await (0, database_1.query)(`UPDATE email_delivery_logs SET status = 'FAILED', error_message = ? WHERE id = ?`, [errMsg, logId]);
            return { sent: false, logId, error: errMsg };
        }
    }
    static async retryFailedEmail(logId, userId, organizationId = 1) {
        const rows = await (0, database_1.query)('SELECT * FROM email_delivery_logs WHERE id = ? AND organization_id = ? LIMIT 1', [logId, organizationId]);
        if (rows.length === 0) {
            throw { statusCode: 404, isOperational: true, message: 'Email log not found.' };
        }
        const log = rows[0];
        if (log.status === 'SENT') {
            throw { statusCode: 400, isOperational: true, message: 'Email has already been sent.' };
        }
        const invoice = await invoice_service_1.InvoiceService.getById(log.entity_id, organizationId);
        const company = await company_service_1.CompanyService.getProfile(organizationId);
        const org = await organization_service_1.OrganizationService.getById(organizationId);
        const senderName = company.display_name || company.legal_name || org.name || environment_1.config.smtp.fromName;
        const senderEmail = environment_1.config.smtp.fromEmail || environment_1.config.smtp.user || company.email;
        const fromHeader = `${senderName} <${senderEmail}>`;
        const toList = parseAndValidateEmails(log.recipient_email);
        const ccList = parseAndValidateEmails(log.cc_emails);
        const bccList = parseAndValidateEmails(log.bcc_emails);
        const safeFileNum = String(invoice.invoice_number).replace(/[\/\\|]/g, '_');
        const pdfBuffer = await pdf_service_1.PdfService.generateInvoicePdf(invoice.id, organizationId);
        await (0, database_1.query)('UPDATE email_delivery_logs SET retry_count = retry_count + 1, last_attempted_at = NOW() WHERE id = ?', [logId]);
        try {
            await this.deliverViaSmtp({
                from: fromHeader,
                to: toList,
                cc: ccList,
                bcc: bccList,
                subject: log.subject,
                html: log.body_html || '',
                attachments: [{ filename: `${safeFileNum}.pdf`, content: pdfBuffer, contentType: 'application/pdf' }],
            });
            await (0, database_1.query)(`UPDATE email_delivery_logs SET status = 'SENT', delivered_at = NOW(), sent_at = NOW(), error_message = NULL, sent_by_id = ? WHERE id = ?`, [userId, logId]);
            return { id: logId, status: 'SENT' };
        }
        catch (err) {
            const errMsg = err?.message || 'Retry failed.';
            await (0, database_1.query)('UPDATE email_delivery_logs SET status = \'FAILED\', error_message = ? WHERE id = ?', [errMsg, logId]);
            throw { statusCode: 502, isOperational: true, message: errMsg };
        }
    }
    /**
     * Database-backed 2-day automatic payment reminder processor.
     * Uses atomic row locking so server restarts or multiple instances never send duplicates.
     */
    static async processDueReminders(nowOverride) {
        const now = nowOverride || new Date();
        const workerId = `${os_1.default.hostname()}-${process.pid}-${Date.now()}`;
        const staleLockCutoff = new Date(now.getTime() - 10 * 60 * 1000);
        // Atomically claim due reminders
        await (0, database_1.query)(`UPDATE invoice_reminder_schedules
       SET locked_at = ?, locked_by = ?
       WHERE is_enabled = TRUE
         AND next_reminder_at IS NOT NULL
         AND next_reminder_at <= ?
         AND (locked_at IS NULL OR locked_at < ?)
       LIMIT 20`, [now, workerId, now, staleLockCutoff]);
        const claimed = await (0, database_1.query)('SELECT * FROM invoice_reminder_schedules WHERE locked_by = ?', [workerId]);
        let sent = 0;
        let failed = 0;
        for (const sched of claimed) {
            try {
                const invoice = await invoice_service_1.InvoiceService.getById(sched.invoice_id, sched.organization_id);
                // Stop if not ISSUED or already paid or cancelled
                if (invoice.status !== 'ISSUED' || Number(invoice.balance_due) <= 0) {
                    await (0, database_1.query)(`UPDATE invoice_reminder_schedules
             SET is_enabled = FALSE, next_reminder_at = NULL, locked_at = NULL, locked_by = NULL
             WHERE id = ?`, [sched.id]);
                    continue;
                }
                // Prevent sending before 2-day interval from last_sent_at
                if (sched.last_sent_at) {
                    const minNext = new Date(new Date(sched.last_sent_at).getTime() + 2 * 86400000 - 1000);
                    if (now < minNext) {
                        await (0, database_1.query)('UPDATE invoice_reminder_schedules SET locked_at = NULL, locked_by = NULL WHERE id = ?', [sched.id]);
                        continue;
                    }
                }
                let recipients = [];
                try {
                    const parsed = typeof sched.recipient_emails_json === 'string'
                        ? JSON.parse(sched.recipient_emails_json)
                        : sched.recipient_emails_json;
                    if (Array.isArray(parsed) && parsed.length > 0)
                        recipients = parsed;
                }
                catch {
                    recipients = [];
                }
                if (recipients.length === 0 && invoice.customer_email) {
                    recipients = [invoice.customer_email];
                }
                const toList = parseAndValidateEmails(recipients);
                if (toList.length === 0) {
                    await (0, database_1.query)('UPDATE invoice_reminder_schedules SET locked_at = NULL, locked_by = NULL, last_error = ? WHERE id = ?', ['No valid recipient email.', sched.id]);
                    failed++;
                    continue;
                }
                const company = await company_service_1.CompanyService.getProfile(sched.organization_id);
                const org = await organization_service_1.OrganizationService.getById(sched.organization_id);
                const senderName = company.display_name || company.legal_name || org.name || environment_1.config.smtp.fromName;
                const senderEmail = environment_1.config.smtp.fromEmail || environment_1.config.smtp.user || company.email;
                const fromHeader = `${senderName} <${senderEmail}>`;
                const dueDateObj = invoice.due_date ? new Date(invoice.due_date) : null;
                const overdueDays = dueDateObj
                    ? Math.floor((now.getTime() - dueDateObj.getTime()) / 86400000)
                    : 0;
                const introLine = overdueDays > 0
                    ? `You might have missed the payment date and the invoice is now overdue by ${overdueDays} day${overdueDays === 1 ? '' : 's'}.`
                    : `This is a friendly reminder regarding the outstanding payment for the following invoice.`;
                const subject = `Payment Reminder - Invoice ${invoice.invoice_number} - Outstanding Payment`;
                const bodyText = `Dear ${invoice.customer_name},

${introLine}

----------------------------------------------------------------------------------------
Invoice# : ${invoice.invoice_number}
Dated : ${formatDateDisplay(invoice.issue_date)}
----------------------------------------------------------------------------------------
 Due Date         :   ${formatDateDisplay(invoice.due_date || invoice.issue_date)}
 Amount           :   ₹${formatInr(invoice.balance_due > 0 ? invoice.balance_due : invoice.grand_total)}
----------------------------------------------------------------------------------------

Not to worry at all ! View your invoice and take the easy way out by making an online payment.

If you have already paid, please accept our apologies and kindly ignore this payment reminder.


Regards,

Hardik Nadiyana
${senderName}`;
                const bodyHtml = `<div style="font-family: Arial, sans-serif; font-size: 14px; line-height: 1.6; color: #1e293b;">${escapeHtml(bodyText).replace(/\n/g, '<br/>')}</div>`;
                const safeFileNum = String(invoice.invoice_number).replace(/[\/\\|]/g, '_');
                const pdfBuffer = await pdf_service_1.PdfService.generateInvoicePdf(invoice.id, sched.organization_id);
                const logRes = await (0, database_1.query)(`INSERT INTO email_delivery_logs
           (organization_id, entity_type, entity_id, email_type, trigger_type, recipient_email, subject, body_html, attachments_json, status, last_attempted_at)
           VALUES (?, 'INVOICE', ?, 'PAYMENT_REMINDER', 'AUTOMATIC', ?, ?, ?, ?, 'PENDING', ?)`, [
                    sched.organization_id,
                    invoice.id,
                    toList.join(', '),
                    subject,
                    bodyHtml,
                    JSON.stringify([`${safeFileNum}.pdf`]),
                    now,
                ]);
                const logId = logRes.insertId;
                try {
                    await this.deliverViaSmtp({
                        from: fromHeader,
                        to: toList,
                        subject,
                        html: bodyHtml,
                        attachments: [{ filename: `${safeFileNum}.pdf`, content: pdfBuffer, contentType: 'application/pdf' }],
                    });
                    await (0, database_1.query)(`UPDATE email_delivery_logs SET status = 'SENT', delivered_at = ?, sent_at = ?, error_message = NULL WHERE id = ?`, [now, now, logId]);
                    const nextReminderAt = new Date(now.getTime() + 2 * 86400000);
                    await (0, database_1.query)(`UPDATE invoice_reminder_schedules
             SET last_sent_at = ?, next_reminder_at = ?, reminders_sent_count = reminders_sent_count + 1,
                 locked_at = NULL, locked_by = NULL, last_error = NULL
             WHERE id = ?`, [now, nextReminderAt, sched.id]);
                    sent++;
                }
                catch (sendErr) {
                    const errMsg = sendErr?.message || 'Reminder SMTP delivery failed.';
                    await (0, database_1.query)(`UPDATE email_delivery_logs SET status = 'FAILED', error_message = ? WHERE id = ?`, [errMsg, logId]);
                    await (0, database_1.query)(`UPDATE invoice_reminder_schedules SET locked_at = NULL, locked_by = NULL, last_error = ? WHERE id = ?`, [errMsg, sched.id]);
                    failed++;
                }
            }
            catch (outerErr) {
                logger_1.logger.error(`Reminder worker error for schedule ${sched.id}:`, outerErr);
                await (0, database_1.query)('UPDATE invoice_reminder_schedules SET locked_at = NULL, locked_by = NULL, last_error = ? WHERE id = ?', [outerErr?.message || 'Worker error', sched.id]);
                failed++;
            }
        }
        return { processed: claimed.length, sent, failed };
    }
}
exports.EmailService = EmailService;
