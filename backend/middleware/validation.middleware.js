"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateBody = validateBody;
const zod_1 = require("zod");
function validateBody(schema) {
    return (req, res, next) => {
        try {
            req.body = schema.parse(req.body);
            next();
        }
        catch (error) {
            if (error instanceof zod_1.ZodError) {
                const issuesSummary = error.issues
                    .map((i) => `${i.path.join('.') || 'field'}: ${i.message}`)
                    .join('; ');
                res.status(400).json({
                    success: false,
                    error: `Validation failed: ${issuesSummary}`,
                    details: error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
                });
                return;
            }
            next(error);
        }
    };
}
