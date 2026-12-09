"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dashboardRouter = void 0;
const express_1 = require("express");
const dashboard_service_1 = require("./dashboard.service");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.authenticate);
// GET /api/v1/dashboard/metrics
router.get('/metrics', async (req, res, next) => {
    try {
        const { period, startDate, endDate, salesPeriod } = req.query;
        const metrics = await dashboard_service_1.DashboardService.getMetrics(period, startDate, endDate, req.organization.id, salesPeriod || 'this_fy');
        res.json({ success: true, data: metrics });
    }
    catch (err) {
        next(err);
    }
});
exports.dashboardRouter = router;
