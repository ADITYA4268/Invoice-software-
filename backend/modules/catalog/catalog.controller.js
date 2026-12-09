"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.catalogRouter = void 0;
const express_1 = require("express");
const catalog_service_1 = require("./catalog.service");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.authenticate);
// PRODUCTS
router.get('/products', async (req, res, next) => {
    try {
        const products = await catalog_service_1.CatalogService.listProducts({
            search: req.query.search,
            category: req.query.category,
            activeOnly: req.query.activeOnly !== 'false',
        }, req.organization.id);
        res.json({ success: true, data: products });
    }
    catch (err) {
        next(err);
    }
});
router.get('/products/:id', async (req, res, next) => {
    try {
        const product = await catalog_service_1.CatalogService.getProductById(Number(req.params.id), req.organization.id);
        res.json({ success: true, data: product });
    }
    catch (err) {
        next(err);
    }
});
router.post('/products', (0, auth_middleware_1.requireRole)(['ADMIN']), async (req, res, next) => {
    try {
        const created = await catalog_service_1.CatalogService.createProduct(req.body, req.organization.id);
        res.status(201).json({ success: true, data: created });
    }
    catch (err) {
        next(err);
    }
});
router.put('/products/:id', (0, auth_middleware_1.requireRole)(['ADMIN']), async (req, res, next) => {
    try {
        const updated = await catalog_service_1.CatalogService.updateProduct(Number(req.params.id), req.body, req.organization.id);
        res.json({ success: true, data: updated });
    }
    catch (err) {
        next(err);
    }
});
// PACKAGES
router.get('/packages', async (req, res, next) => {
    try {
        const packages = await catalog_service_1.CatalogService.listPackages({
            search: req.query.search,
            activeOnly: req.query.activeOnly !== 'false',
        }, req.organization.id);
        res.json({ success: true, data: packages });
    }
    catch (err) {
        next(err);
    }
});
router.get('/packages/:id', async (req, res, next) => {
    try {
        const pkg = await catalog_service_1.CatalogService.getPackageById(Number(req.params.id), req.organization.id);
        res.json({ success: true, data: pkg });
    }
    catch (err) {
        next(err);
    }
});
router.post('/packages', (0, auth_middleware_1.requireRole)(['ADMIN', 'SALES']), async (req, res, next) => {
    try {
        const created = await catalog_service_1.CatalogService.createPackage(req.body, req.organization.id);
        res.status(201).json({ success: true, data: created });
    }
    catch (err) {
        next(err);
    }
});
router.put('/packages/:id', (0, auth_middleware_1.requireRole)(['ADMIN', 'SALES']), async (req, res, next) => {
    try {
        const updated = await catalog_service_1.CatalogService.updatePackage(Number(req.params.id), req.body, req.organization.id);
        res.json({ success: true, data: updated });
    }
    catch (err) {
        next(err);
    }
});
router.delete('/packages/:id', (0, auth_middleware_1.requireRole)(['ADMIN']), async (req, res, next) => {
    try {
        const result = await catalog_service_1.CatalogService.deletePackage(Number(req.params.id), req.organization.id);
        res.json({ success: true, data: result });
    }
    catch (err) {
        next(err);
    }
});
exports.catalogRouter = router;
