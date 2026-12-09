"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrganizationService = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const database_1 = require("../../config/database");
const environment_1 = require("../../config/environment");
class OrganizationService {
    static async listForUser(userId) {
        const rows = await (0, database_1.query)(`SELECT o.*, uo.role as member_role, uo.is_default
       FROM organizations o
       JOIN user_organizations uo ON uo.organization_id = o.id
       WHERE uo.user_id = ? AND o.is_active = TRUE
       ORDER BY o.id ASC`, [userId]);
        return rows.map((r) => ({
            ...r,
            is_gst_registered: Boolean(r.is_gst_registered),
            is_default: Boolean(r.is_default),
            role: r.member_role,
        }));
    }
    static async getById(orgId) {
        const rows = await (0, database_1.query)('SELECT * FROM organizations WHERE id = ? AND is_active = TRUE LIMIT 1', [orgId]);
        if (rows.length === 0) {
            throw { statusCode: 404, isOperational: true, message: 'Organization not found.' };
        }
        return {
            ...rows[0],
            is_gst_registered: Boolean(rows[0].is_gst_registered),
        };
    }
    static async getAuthorizedOrg(userId, orgId) {
        const rows = await (0, database_1.query)(`SELECT o.*, uo.role as member_role, uo.is_default
       FROM organizations o
       JOIN user_organizations uo ON uo.organization_id = o.id
       WHERE uo.user_id = ? AND o.id = ? AND o.is_active = TRUE
       LIMIT 1`, [userId, orgId]);
        if (rows.length === 0) {
            throw {
                statusCode: 403,
                isOperational: true,
                message: 'Forbidden: you do not have access to this organization.',
            };
        }
        return {
            ...rows[0],
            is_gst_registered: Boolean(rows[0].is_gst_registered),
            is_default: Boolean(rows[0].is_default),
            role: rows[0].member_role,
        };
    }
    static async getDefaultOrgForUser(userId) {
        const orgs = await this.listForUser(userId);
        if (orgs.length === 0) {
            throw {
                statusCode: 403,
                isOperational: true,
                message: 'No active organization assigned to this user.',
            };
        }
        return orgs.find((o) => o.is_default) || orgs[0];
    }
    static async switchOrganization(user, targetOrgId) {
        const org = await this.getAuthorizedOrg(user.id, targetOrgId);
        const payload = {
            id: user.id,
            email: user.email,
            name: user.name,
            role: org.role || user.role,
            organizationId: org.id,
        };
        const token = jsonwebtoken_1.default.sign(payload, environment_1.config.jwtSecret, {
            expiresIn: environment_1.config.jwtExpiresIn,
        });
        const profileRows = await (0, database_1.query)('SELECT * FROM company_profiles WHERE organization_id = ? ORDER BY id ASC LIMIT 1', [org.id]);
        return {
            token,
            organization: org,
            profile: profileRows[0] || null,
        };
    }
}
exports.OrganizationService = OrganizationService;
