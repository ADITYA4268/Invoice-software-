"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.expenseRouter = void 0;
const express_1 = require("express");
const expense_service_1 = require("./expense.service");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.authenticate);
router.get('/', async (req, res, next) => {
    try {
        const result = await expense_service_1.ExpenseService.list({
            page: req.query.page ? parseInt(req.query.page, 10) : 1,
            limit: req.query.limit ? parseInt(req.query.limit, 10) : 50,
            search: req.query.search,
            category: req.query.category,
            startDate: req.query.startDate,
            endDate: req.query.endDate,
        }, req.organization.id);
        res.json({ success: true, ...result });
    }
    catch (err) {
        next(err);
    }
});
router.get('/:id', async (req, res, next) => {
    try {
        const expense = await expense_service_1.ExpenseService.getById(Number(req.params.id), req.organization.id);
        res.json({ success: true, data: expense });
    }
    catch (err) {
        next(err);
    }
});
router.post('/', (0, auth_middleware_1.requireRole)(['ADMIN', 'ACCOUNTS']), async (req, res, next) => {
    try {
        const created = await expense_service_1.ExpenseService.create(req.body, req.user.id, req.organization.id);
        res.status(201).json({ success: true, data: created });
    }
    catch (err) {
        next(err);
    }
});
router.put('/:id', (0, auth_middleware_1.requireRole)(['ADMIN', 'ACCOUNTS']), async (req, res, next) => {
    try {
        const updated = await expense_service_1.ExpenseService.update(Number(req.params.id), req.body, req.user.id, req.organization.id);
        res.json({ success: true, data: updated });
    }
    catch (err) {
        next(err);
    }
});
router.delete('/:id', (0, auth_middleware_1.requireRole)(['ADMIN', 'ACCOUNTS']), async (req, res, next) => {
    try {
        const result = await expense_service_1.ExpenseService.delete(Number(req.params.id), req.user.id, req.organization.id);
        res.json({ success: true, data: result });
    }
    catch (err) {
        next(err);
    }
});
exports.expenseRouter = router;
