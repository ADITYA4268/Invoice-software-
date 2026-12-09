"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.customerRouter = void 0;
const express_1 = require("express");
const customer_service_1 = require("./customer.service");
const customer_lookup_1 = require("./customer.lookup");
const customer_schemas_1 = require("./customer.schemas");
const validation_middleware_1 = require("../../middleware/validation.middleware");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.authenticate);
// GET /api/v1/customers - List with pagination, search, filters
router.get('/', async (req, res, next) => {
    try {
        const result = await customer_service_1.CustomerService.list({
            page: req.query.page ? parseInt(req.query.page, 10) : 1,
            limit: req.query.limit ? parseInt(req.query.limit, 10) : 20,
            search: req.query.search,
            status: req.query.status,
            sortBy: req.query.sortBy,
            sortOrder: req.query.sortOrder || 'DESC',
        }, req.organization.id);
        res.json({ success: true, ...result });
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/customers/check-duplicates
router.get('/check-duplicates', async (req, res, next) => {
    try {
        const { name, phone, email } = req.query;
        if (!name || !phone) {
            res.json({ success: true, duplicates: [] });
            return;
        }
        const duplicates = await customer_service_1.CustomerService.checkDuplicates(name, phone, email, req.organization.id);
        res.json({ success: true, duplicates });
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/customers/lookup/pincode/:pincode
router.get('/lookup/pincode/:pincode', async (req, res, next) => {
    try {
        const data = await customer_lookup_1.CustomerLookupService.lookupPincode(String(req.params.pincode || ''));
        res.json({ success: true, data });
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/customers/lookup/gstin/:gstin
router.get('/lookup/gstin/:gstin', async (req, res, next) => {
    try {
        const data = await customer_lookup_1.CustomerLookupService.lookupGstin(String(req.params.gstin || ''));
        res.json({ success: true, data });
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/customers/:id/profile - Complete Customer 360° profile
router.get('/:id/profile', async (req, res, next) => {
    try {
        const profile = await customer_service_1.CustomerService.getProfile(Number(req.params.id), req.organization.id, req.organization.role || req.user.role, {
            qPage: req.query.qPage ? parseInt(req.query.qPage, 10) : 1,
            qLimit: req.query.qLimit ? parseInt(req.query.qLimit, 10) : 20,
            iPage: req.query.iPage ? parseInt(req.query.iPage, 10) : 1,
            iLimit: req.query.iLimit ? parseInt(req.query.iLimit, 10) : 20,
            pPage: req.query.pPage ? parseInt(req.query.pPage, 10) : 1,
            pLimit: req.query.pLimit ? parseInt(req.query.pLimit, 10) : 20,
        });
        res.json({ success: true, data: profile });
    }
    catch (err) {
        next(err);
    }
});
// GET /api/v1/customers/:id
router.get('/:id', async (req, res, next) => {
    try {
        const customer = await customer_service_1.CustomerService.getById(Number(req.params.id), req.organization.id);
        res.json({ success: true, data: customer });
    }
    catch (err) {
        next(err);
    }
});
// POST /api/v1/customers/:id/emails - Save additional customer email
router.post('/:id/emails', async (req, res, next) => {
    try {
        const email = String(req.body.email || '').trim();
        if (!email) {
            res.status(400).json({ success: false, error: 'Email is required.' });
            return;
        }
        const emails = await customer_service_1.CustomerService.addEmail(Number(req.params.id), email, req.body.label || null, req.organization.id);
        res.status(201).json({ success: true, data: emails });
    }
    catch (err) {
        next(err);
    }
});
const normalizeCustomerBody = (req, _res, next) => {
    if (req.body) {
        if (!req.body.name && req.body.customer_name)
            req.body.name = req.body.customer_name;
        if (!req.body.phone && req.body.mobile)
            req.body.phone = req.body.mobile;
    }
    next();
};
// POST /api/v1/customers
router.post('/', normalizeCustomerBody, (0, validation_middleware_1.validateBody)(customer_schemas_1.customerSchema), async (req, res, next) => {
    try {
        const created = await customer_service_1.CustomerService.create(req.body, req.organization.id);
        res.status(201).json({ success: true, data: created });
    }
    catch (err) {
        next(err);
    }
});
// PUT /api/v1/customers/:id
router.put('/:id', normalizeCustomerBody, (0, validation_middleware_1.validateBody)(customer_schemas_1.customerSchema.partial()), async (req, res, next) => {
    try {
        const updated = await customer_service_1.CustomerService.update(Number(req.params.id), req.body, req.organization.id);
        res.json({ success: true, data: updated });
    }
    catch (err) {
        next(err);
    }
});
// PATCH /api/v1/customers/:id/status
router.patch('/:id/status', async (req, res, next) => {
    try {
        const { is_active } = req.body;
        const result = await customer_service_1.CustomerService.toggleStatus(Number(req.params.id), Boolean(is_active), req.organization.id);
        res.json({ success: true, data: result });
    }
    catch (err) {
        next(err);
    }
});
exports.customerRouter = router;
