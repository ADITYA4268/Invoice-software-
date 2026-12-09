"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CustomerLookupService = void 0;
exports.getStateCodeFromName = getStateCodeFromName;
exports.isValidGstinChecksum = isValidGstinChecksum;
const GST_STATE_CODE_MAP = {
    '01': 'Jammu and Kashmir',
    '02': 'Himachal Pradesh',
    '03': 'Punjab',
    '04': 'Chandigarh',
    '05': 'Uttarakhand',
    '06': 'Haryana',
    '07': 'Delhi',
    '08': 'Rajasthan',
    '09': 'Uttar Pradesh',
    '10': 'Bihar',
    '11': 'Sikkim',
    '12': 'Arunachal Pradesh',
    '13': 'Nagaland',
    '14': 'Manipur',
    '15': 'Mizoram',
    '16': 'Tripura',
    '17': 'Meghalaya',
    '18': 'Assam',
    '19': 'West Bengal',
    '20': 'Jharkhand',
    '21': 'Odisha',
    '22': 'Chhattisgarh',
    '23': 'Madhya Pradesh',
    '24': 'Gujarat',
    '25': 'Daman and Diu',
    '26': 'Dadra and Nagar Haveli and Daman and Diu',
    '27': 'Maharashtra',
    '28': 'Andhra Pradesh (Old)',
    '29': 'Karnataka',
    '30': 'Goa',
    '31': 'Lakshadweep',
    '32': 'Kerala',
    '33': 'Tamil Nadu',
    '34': 'Puducherry',
    '35': 'Andaman and Nicobar Islands',
    '36': 'Telangana',
    '37': 'Andhra Pradesh',
    '38': 'Ladakh',
    '97': 'Other Territory',
    '99': 'Centre Jurisdiction',
};
const STATE_NAME_TO_CODE = Object.entries(GST_STATE_CODE_MAP).reduce((acc, [code, name]) => {
    acc[name.toLowerCase()] = code;
    return acc;
}, {
    'jammu & kashmir': '01',
    'andaman & nicobar islands': '35',
    'dadra & nagar haveli': '26',
    'daman & diu': '26',
    'nct of delhi': '07',
    orissa: '21',
    uttaranchal: '05',
});
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PINCODE_REGEX = /^[1-9][0-9]{5}$/;
const GSTIN_CHARSET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const CACHE_TTL_MS = 15 * 60 * 1000;
const pincodeCache = new Map();
const gstinCache = new Map();
function getStateCodeFromName(stateName) {
    const key = (stateName || '').trim().toLowerCase();
    return STATE_NAME_TO_CODE[key] || '';
}
function isValidGstinChecksum(gstin) {
    if (!GSTIN_REGEX.test(gstin))
        return false;
    let factor = 2;
    let sum = 0;
    const mod = GSTIN_CHARSET.length; // 36
    for (let i = gstin.length - 2; i >= 0; i--) {
        const codePoint = GSTIN_CHARSET.indexOf(gstin[i]);
        if (codePoint < 0)
            return false;
        let addend = factor * codePoint;
        factor = factor === 2 ? 1 : 2;
        addend = Math.floor(addend / mod) + (addend % mod);
        sum += addend;
    }
    const remainder = sum % mod;
    const checkCodePoint = (mod - remainder) % mod;
    return GSTIN_CHARSET[checkCodePoint] === gstin[14];
}
function cleanText(val) {
    return typeof val === 'string' ? val.trim() : '';
}
function composeAddress(addr, fallbackAdr) {
    if (fallbackAdr && cleanText(fallbackAdr)) {
        return cleanText(fallbackAdr);
    }
    if (!addr || typeof addr !== 'object')
        return '';
    const parts = [addr.flno, addr.bno, addr.bnm, addr.st, addr.loc]
        .map(cleanText)
        .filter(Boolean);
    return parts.join(', ');
}
async function normalizeRegistryData(d, base, pincodeResolver) {
    const addr = d['pradr']?.addr || {};
    const pncd = cleanText(addr.pncd);
    let city = cleanText(addr.dst) || cleanText(addr.loc);
    let resolvedState = cleanText(addr.stcd) || base.state;
    if (pncd && (!city || !resolvedState)) {
        try {
            const pinInfo = await pincodeResolver(pncd);
            if (!city)
                city = pinInfo.city;
            if (!resolvedState)
                resolvedState = pinInfo.state;
        }
        catch {
            // Non-fatal fallback
        }
    }
    return {
        ...base,
        state: resolvedState,
        customer_name: cleanText(d['tradeNam']) || cleanText(d['lgnm']),
        trade_name: cleanText(d['tradeNam']),
        billing_address: composeAddress(addr, d['pradr']?.adr),
        city,
        pincode: pncd,
        gst_status: cleanText(d['sts']),
        registry_lookup: true,
        source: 'GST_REGISTRY',
    };
}
class CustomerLookupService {
    static async lookupPincode(rawPincode) {
        const pincode = cleanText(rawPincode);
        if (!PINCODE_REGEX.test(pincode)) {
            throw {
                statusCode: 400,
                isOperational: true,
                message: 'PIN code must be a valid 6-digit Indian postal code.',
            };
        }
        const cached = pincodeCache.get(pincode);
        if (cached && cached.expiresAt > Date.now()) {
            return cached.data;
        }
        let response;
        try {
            response = await fetch(`https://api.postalpincode.in/pincode/${pincode}`, {
                signal: AbortSignal.timeout(6000),
            });
        }
        catch {
            throw {
                statusCode: 502,
                isOperational: true,
                message: 'Unable to reach Postal PIN service right now.',
            };
        }
        if (!response.ok) {
            throw {
                statusCode: 502,
                isOperational: true,
                message: 'Postal PIN service returned an error.',
            };
        }
        const json = (await response.json());
        const first = Array.isArray(json) ? json[0] : null;
        const postOffices = Array.isArray(first?.PostOffice) ? first.PostOffice : [];
        if (!first || first.Status !== 'Success' || postOffices.length === 0) {
            throw {
                statusCode: 404,
                isOperational: true,
                message: `No location found for PIN code ${pincode}.`,
            };
        }
        const primary = postOffices.find((p) => p?.DeliveryStatus === 'Delivery') || postOffices[0];
        const state = cleanText(primary.State);
        const district = cleanText(primary.District);
        const block = cleanText(primary.Block);
        const area = cleanText(primary.Name);
        const city = district || (block && block.toUpperCase() !== 'NA' ? block : '') || area;
        const result = {
            pincode,
            city,
            district,
            block,
            area,
            state,
            state_code: getStateCodeFromName(state),
            country: cleanText(primary.Country) || 'India',
            source: 'INDIA_POST',
        };
        pincodeCache.set(pincode, { expiresAt: Date.now() + CACHE_TTL_MS, data: result });
        return result;
    }
    static async lookupGstin(rawGstin) {
        const gstin = cleanText(rawGstin).toUpperCase();
        if (!GSTIN_REGEX.test(gstin)) {
            throw {
                statusCode: 400,
                isOperational: true,
                message: 'GSTIN must be a valid 15-character alphanumeric identifier.',
            };
        }
        const cached = gstinCache.get(gstin);
        if (cached && cached.expiresAt > Date.now()) {
            return cached.data;
        }
        const stateCode = gstin.slice(0, 2);
        const pan = gstin.slice(2, 12);
        const state = GST_STATE_CODE_MAP[stateCode] || '';
        const checksumValid = isValidGstinChecksum(gstin);
        const base = {
            gstin,
            valid: true,
            checksum_valid: checksumValid,
            state,
            state_code: stateCode,
            pan,
            customer_type: 'BUSINESS',
            registry_lookup: false,
            source: 'GSTIN_DERIVED',
        };
        const gstinCheckKey = cleanText(process.env.GSTIN_CHECK_API_KEY);
        const appyflowKey = cleanText(process.env.APPYFLOW_KEY_SECRET);
        if (gstinCheckKey) {
            try {
                const resp = await fetch(`https://sheet.gstincheck.co.in/check/${encodeURIComponent(gstinCheckKey)}/${gstin}`, { signal: AbortSignal.timeout(6500) });
                if (resp.ok) {
                    const payload = (await resp.json());
                    if (payload?.flag && payload?.data) {
                        const enriched = await normalizeRegistryData(payload.data, base, this.lookupPincode.bind(this));
                        gstinCache.set(gstin, { expiresAt: Date.now() + CACHE_TTL_MS, data: enriched });
                        return enriched;
                    }
                }
            }
            catch {
                // Fall through cleanly to GSTIN-derived info
            }
        }
        else if (appyflowKey) {
            try {
                const resp = await fetch(`https://appyflow.in/api/verifyGST?gstNo=${gstin}&key_secret=${encodeURIComponent(appyflowKey)}`, { signal: AbortSignal.timeout(6500) });
                if (resp.ok) {
                    const payload = (await resp.json());
                    const d = payload?.taxpayerInfo;
                    if (!payload?.error && d) {
                        const enriched = await normalizeRegistryData(d, base, this.lookupPincode.bind(this));
                        gstinCache.set(gstin, { expiresAt: Date.now() + CACHE_TTL_MS, data: enriched });
                        return enriched;
                    }
                }
            }
            catch {
                // Fall through cleanly to GSTIN-derived info
            }
        }
        const derivedOnly = {
            ...base,
            message: state
                ? `GSTIN valid · State auto-filled (${stateCode} - ${state}).`
                : 'GSTIN format recognized.',
        };
        return derivedOnly;
    }
}
exports.CustomerLookupService = CustomerLookupService;
