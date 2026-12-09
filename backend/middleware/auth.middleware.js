"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authenticate = authenticate;
exports.requireRole = requireRole;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const environment_1 = require("../config/environment");
const organization_service_1 = require("../modules/organizations/organization.service");
async function authenticate(req, res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ success: false, error: 'Authentication token missing or invalid.' });
        return;
    }
    const token = authHeader.split(' ')[1];
    try {
        const decoded = jsonwebtoken_1.default.verify(token, environment_1.config.jwtSecret);
        // Resolve organization from verified header (if provided) or JWT, and validate DB membership
        const headerOrgRaw = req.headers['x-organization-id'];
        let targetOrgId = decoded.organizationId;
        if (headerOrgRaw !== undefined && headerOrgRaw !== '') {
            const parsed = Number(headerOrgRaw);
            if (!Number.isInteger(parsed) || parsed <= 0) {
                res.status(400).json({ success: false, error: 'Invalid organization header.' });
                return;
            }
            targetOrgId = parsed;
        }
        const org = targetOrgId
            ? await organization_service_1.OrganizationService.getAuthorizedOrg(decoded.id, targetOrgId)
            : await organization_service_1.OrganizationService.getDefaultOrgForUser(decoded.id);
        req.user = {
            ...decoded,
            organizationId: org.id,
            role: org.role || decoded.role,
        };
        req.organization = org;
        next();
    }
    catch (err) {
        if (err?.statusCode === 403) {
            res.status(403).json({ success: false, error: err.message || 'Forbidden.' });
            return;
        }
        res.status(401).json({ success: false, error: 'Session expired or invalid token.' });
    }
}
function requireRole(allowedRoles) {
    return (req, res, next) => {
        if (!req.user) {
            res.status(401).json({ success: false, error: 'Unauthorized.' });
            return;
        }
        if (!allowedRoles.includes(req.user.role)) {
            res.status(403).json({
                success: false,
                error: `Forbidden: role '${req.user.role}' lacks permission for this action.`,
            });
            return;
        }
        next();
    };
}
