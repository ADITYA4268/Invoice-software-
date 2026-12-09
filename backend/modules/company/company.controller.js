"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.companyRouter = void 0;
const express_1 = require("express");
const multer_1 = __importDefault(require("multer"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const company_service_1 = require("./company.service");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const environment_1 = require("../../config/environment");
const router = (0, express_1.Router)();
// Ensure upload directory exists
if (!fs_1.default.existsSync(environment_1.config.uploadDir)) {
    fs_1.default.mkdirSync(environment_1.config.uploadDir, { recursive: true });
}
const storage = multer_1.default.diskStorage({
    destination: (req, file, cb) => {
        cb(null, environment_1.config.uploadDir);
    },
    filename: (req, file, cb) => {
        const ext = path_1.default.extname(file.originalname);
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
        cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
    },
});
const upload = (0, multer_1.default)({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max
    fileFilter: (req, file, cb) => {
        const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'];
        if (allowed.includes(file.mimetype)) {
            cb(null, true);
        }
        else {
            cb(new Error('Only JPEG, PNG, WEBP, and SVG images are allowed.'));
        }
    },
});
// GET /api/v1/company - Authenticated (or default org 1 if unauthenticated)
router.get('/', async (req, res, next) => {
    try {
        // If Authorization header is present, resolve the user's active org; otherwise return org 1 for login branding
        if (req.headers.authorization?.startsWith('Bearer ')) {
            return (0, auth_middleware_1.authenticate)(req, res, async () => {
                try {
                    const profile = await company_service_1.CompanyService.getProfile(req.organization.id);
                    res.json({ success: true, data: profile });
                }
                catch (e) {
                    next(e);
                }
            });
        }
        const profile = await company_service_1.CompanyService.getProfile(1);
        res.json({ success: true, data: profile });
    }
    catch (err) {
        next(err);
    }
});
// PUT /api/v1/company - Admin only update
router.put('/', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRole)(['ADMIN']), async (req, res, next) => {
    try {
        const updated = await company_service_1.CompanyService.updateProfile(req.body, req.organization.id);
        res.json({ success: true, data: updated });
    }
    catch (err) {
        next(err);
    }
});
// POST /api/v1/company/logo
router.post('/logo', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRole)(['ADMIN']), upload.single('logo'), async (req, res, next) => {
    try {
        if (!req.file) {
            res.status(400).json({ success: false, error: 'No logo file uploaded.' });
            return;
        }
        const logoUrl = `/uploads/${req.file.filename}`;
        const result = await company_service_1.CompanyService.updateLogo(logoUrl, req.organization.id);
        res.json({ success: true, data: result });
    }
    catch (err) {
        next(err);
    }
});
// POST /api/v1/company/signature
router.post('/signature', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRole)(['ADMIN']), upload.single('signature'), async (req, res, next) => {
    try {
        if (!req.file) {
            res.status(400).json({ success: false, error: 'No signature file uploaded.' });
            return;
        }
        const sigUrl = `/uploads/${req.file.filename}`;
        const result = await company_service_1.CompanyService.updateSignature(sigUrl, req.organization.id);
        res.json({ success: true, data: result });
    }
    catch (err) {
        next(err);
    }
});
exports.companyRouter = router;
