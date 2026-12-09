"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.publicShareRouter = void 0;
const express_1 = require("express");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const environment_1 = require("../../config/environment");
const share_link_service_1 = require("./share-link.service");
const router = (0, express_1.Router)();
function extractOptionalOrgId(req) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer '))
        return undefined;
    try {
        const decoded = jsonwebtoken_1.default.verify(authHeader.split(' ')[1], environment_1.config.jwtSecret);
        return decoded?.organizationId ? Number(decoded.organizationId) : undefined;
    }
    catch {
        return undefined;
    }
}
router.get('/:token', async (req, res, next) => {
    try {
        const orgId = extractOptionalOrgId(req);
        const data = await share_link_service_1.ShareLinkService.resolveToken(String(req.params.token), orgId);
        res.json({
            success: true,
            data: {
                invoice: data.invoice,
                company: data.company,
                link: {
                    visibility: data.link.visibility,
                    expires_at: data.link.expires_at,
                },
            },
        });
    }
    catch (err) {
        next(err);
    }
});
router.get('/:token/preview-html', async (req, res, next) => {
    try {
        const orgId = extractOptionalOrgId(req);
        const html = await share_link_service_1.ShareLinkService.getPublicHtml(String(req.params.token), orgId);
        res.setHeader('Content-Type', 'text/html');
        res.send(html);
    }
    catch (err) {
        next(err);
    }
});
router.get('/:token/pdf', async (req, res, next) => {
    try {
        const orgId = extractOptionalOrgId(req);
        const { buffer, invoiceNumber } = await share_link_service_1.ShareLinkService.getPublicPdf(String(req.params.token), orgId);
        const safeName = String(invoiceNumber).replace(/[\/\\|]/g, '_');
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${safeName}.pdf"`);
        res.send(buffer);
    }
    catch (err) {
        next(err);
    }
});
exports.publicShareRouter = router;
