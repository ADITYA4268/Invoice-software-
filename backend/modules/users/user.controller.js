"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.userRouter = void 0;
const express_1 = require("express");
const user_service_1 = require("./user.service");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.authenticate, (0, auth_middleware_1.requireRole)(['ADMIN']));
router.get('/', async (req, res, next) => {
    try {
        const users = await user_service_1.UserService.list();
        res.json({ success: true, data: users });
    }
    catch (err) {
        next(err);
    }
});
router.post('/', async (req, res, next) => {
    try {
        const created = await user_service_1.UserService.create(req.body);
        res.status(201).json({ success: true, data: created });
    }
    catch (err) {
        next(err);
    }
});
router.put('/:id', async (req, res, next) => {
    try {
        const updated = await user_service_1.UserService.update(Number(req.params.id), req.body);
        res.json({ success: true, data: updated });
    }
    catch (err) {
        next(err);
    }
});
exports.userRouter = router;
