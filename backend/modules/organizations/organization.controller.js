"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.organizationRouter = void 0;
const express_1 = require("express");
const organization_service_1 = require("./organization.service");
const company_service_1 = require("../company/company.service");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.authenticate);
// GET /api/v1/organizations - List authorized organizations for current user
router.get('/', async (req, res, next) => {
    try {
        const organizations = await organization_service_1.OrganizationService.listForUser(req.user.id);
        res.json({
            success: true,
            data: organizations,
            activeOrganizationId: req.organization.id,
        });
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/organizations/current - Current active organization & company profile
router.get('/current', async (req, res, next) => {
    try {
        const org = await organization_service_1.OrganizationService.getAuthorizedOrg(req.user.id, req.organization.id);
        const profile = await company_service_1.CompanyService.getProfile(org.id);
        res.json({
            success: true,
            data: {
                organization: org,
                profile,
            },
        });
    }
    catch (err) {
        next(err);
    }
});
// POST /api/v1/organizations/switch - Switch active organization and issue scoped JWT
router.post('/switch', async (req, res, next) => {
    try {
        const targetOrgId = Number(req.body.organizationId || req.body.organization_id);
        if (!Number.isInteger(targetOrgId) || targetOrgId <= 0) {
            res.status(400).json({ success: false, error: 'Valid organizationId is required.' });
            return;
        }
        const result = await organization_service_1.OrganizationService.switchOrganization(req.user, targetOrgId);
        res.json({ success: true, data: result });
    }
    catch (err) {
        next(err);
    }
});
exports.organizationRouter = router;
