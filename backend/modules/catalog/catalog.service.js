"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CatalogService = void 0;
const database_1 = require("../../config/database");
class CatalogService {
    // PRODUCTS & SERVICES (Itemized)
    static async listProducts(params, organizationId = 1) {
        const conditions = ['organization_id = ?'];
        const values = [organizationId];
        if (params.search) {
            conditions.push('(name LIKE ? OR code LIKE ? OR description LIKE ?)');
            const pattern = `%${params.search}%`;
            values.push(pattern, pattern, pattern);
        }
        if (params.category) {
            conditions.push('category = ?');
            values.push(params.category);
        }
        if (params.activeOnly !== false) {
            conditions.push('is_active = TRUE');
        }
        const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
        return (0, database_1.query)(`SELECT * FROM products_services ${where} ORDER BY name ASC`, values);
    }
    static async getProductById(id, organizationId = 1) {
        const rows = await (0, database_1.query)('SELECT * FROM products_services WHERE id = ? AND organization_id = ?', [id, organizationId]);
        if (rows.length === 0) {
            throw { statusCode: 404, isOperational: true, message: 'Product/service not found.' };
        }
        return rows[0];
    }
    static async createProduct(data, organizationId = 1) {
        let code = data.code?.trim();
        if (!code) {
            const maxId = await (0, database_1.query)('SELECT MAX(id) as maxId FROM products_services');
            code = `PRD-${String((maxId[0]?.maxId || 0) + 1).padStart(3, '0')}`;
        }
        const res = await (0, database_1.query)(`INSERT INTO products_services (
        organization_id, code, name, description, category, unit, hsn_sac, default_price,
        default_discount_type, default_discount_value, tax_rate, is_tax_inclusive, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
            organizationId,
            code,
            data.name.trim(),
            data.description || null,
            data.category || 'Digital Services',
            data.unit || 'Nos',
            data.hsn_sac || '998313',
            data.default_price || 0.0,
            data.default_discount_type || 'PERCENTAGE',
            data.default_discount_value || 0.0,
            data.tax_rate !== undefined ? data.tax_rate : 18.0,
            data.is_tax_inclusive || false,
            data.is_active !== undefined ? data.is_active : true,
        ]);
        return this.getProductById(res.insertId, organizationId);
    }
    static async updateProduct(id, data, organizationId = 1) {
        await this.getProductById(id, organizationId);
        const fields = [
            'code',
            'name',
            'description',
            'category',
            'unit',
            'hsn_sac',
            'default_price',
            'default_discount_type',
            'default_discount_value',
            'tax_rate',
            'is_tax_inclusive',
            'is_active',
        ];
        const updates = [];
        const values = [];
        for (const f of fields) {
            if (data[f] !== undefined) {
                updates.push(`${f} = ?`);
                values.push(data[f]);
            }
        }
        if (updates.length > 0) {
            values.push(id, organizationId);
            await (0, database_1.query)(`UPDATE products_services SET ${updates.join(', ')} WHERE id = ? AND organization_id = ?`, values);
        }
        return this.getProductById(id, organizationId);
    }
    // SERVICE PACKAGES (Package mode)
    static async listPackages(params, organizationId = 1) {
        const conditions = ['organization_id = ?'];
        const values = [organizationId];
        if (params.search) {
            conditions.push('(title LIKE ? OR code LIKE ? OR description LIKE ?)');
            const pattern = `%${params.search}%`;
            values.push(pattern, pattern, pattern);
        }
        if (params.activeOnly !== false) {
            conditions.push('is_active = TRUE');
        }
        const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
        const packages = await (0, database_1.query)(`SELECT * FROM service_packages ${where} ORDER BY sort_order ASC, id ASC`, values);
        // Fetch deliverables for each package
        for (const pkg of packages) {
            pkg.deliverables = await (0, database_1.query)('SELECT id, deliverable_text, sort_order FROM package_deliverables WHERE package_id = ? ORDER BY sort_order ASC, id ASC', [pkg.id]);
        }
        return packages;
    }
    static async getPackageById(id, organizationId = 1) {
        const rows = await (0, database_1.query)('SELECT * FROM service_packages WHERE id = ? AND organization_id = ?', [id, organizationId]);
        if (rows.length === 0) {
            throw { statusCode: 404, isOperational: true, message: 'Package not found.' };
        }
        const pkg = rows[0];
        pkg.deliverables = await (0, database_1.query)('SELECT id, deliverable_text, sort_order FROM package_deliverables WHERE package_id = ? ORDER BY sort_order ASC, id ASC', [id]);
        return pkg;
    }
    static async createPackage(data, organizationId = 1) {
        let code = data.code?.trim();
        if (!code) {
            const maxId = await (0, database_1.query)('SELECT MAX(id) as maxId FROM service_packages');
            code = `PKG-${String((maxId[0]?.maxId || 0) + 1).padStart(3, '0')}`;
        }
        return (0, database_1.withTransaction)(async (conn) => {
            const [res] = await conn.execute(`INSERT INTO service_packages (
          organization_id, code, title, description, duration, duration_unit, price, price_basis,
          note, tax_treatment, sort_order, is_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
                organizationId,
                code,
                data.title.trim(),
                data.description || null,
                data.duration || '1 Year',
                data.duration_unit || 'Year',
                data.price || 0.0,
                data.price_basis || 'per year',
                data.note || null,
                data.tax_treatment || 'GST extra if applicable',
                data.sort_order || 0,
                data.is_active !== undefined ? data.is_active : true,
            ]);
            const pkgId = res.insertId;
            if (Array.isArray(data.deliverables)) {
                for (let i = 0; i < data.deliverables.length; i++) {
                    const itemText = typeof data.deliverables[i] === 'string'
                        ? data.deliverables[i]
                        : data.deliverables[i].deliverable_text;
                    if (itemText && itemText.trim()) {
                        await conn.execute('INSERT INTO package_deliverables (package_id, deliverable_text, sort_order) VALUES (?, ?, ?)', [pkgId, itemText.trim(), i + 1]);
                    }
                }
            }
            return pkgId;
        }).then((id) => this.getPackageById(id, organizationId));
    }
    static async updatePackage(id, data, organizationId = 1) {
        await this.getPackageById(id, organizationId);
        return (0, database_1.withTransaction)(async (conn) => {
            const fields = [
                'code',
                'title',
                'description',
                'duration',
                'duration_unit',
                'price',
                'price_basis',
                'note',
                'tax_treatment',
                'sort_order',
                'is_active',
            ];
            const updates = [];
            const values = [];
            for (const f of fields) {
                if (data[f] !== undefined) {
                    updates.push(`${f} = ?`);
                    values.push(data[f]);
                }
            }
            if (updates.length > 0) {
                values.push(id, organizationId);
                await conn.execute(`UPDATE service_packages SET ${updates.join(', ')} WHERE id = ? AND organization_id = ?`, values);
            }
            if (Array.isArray(data.deliverables)) {
                await conn.execute('DELETE FROM package_deliverables WHERE package_id = ?', [id]);
                for (let i = 0; i < data.deliverables.length; i++) {
                    const itemText = typeof data.deliverables[i] === 'string'
                        ? data.deliverables[i]
                        : data.deliverables[i].deliverable_text;
                    if (itemText && itemText.trim()) {
                        await conn.execute('INSERT INTO package_deliverables (package_id, deliverable_text, sort_order) VALUES (?, ?, ?)', [id, itemText.trim(), i + 1]);
                    }
                }
            }
        }).then(() => this.getPackageById(id, organizationId));
    }
    static async deletePackage(id, organizationId = 1) {
        await this.getPackageById(id, organizationId);
        await (0, database_1.query)('DELETE FROM service_packages WHERE id = ? AND organization_id = ?', [
            id,
            organizationId,
        ]);
        return { success: true, id };
    }
}
exports.CatalogService = CatalogService;
