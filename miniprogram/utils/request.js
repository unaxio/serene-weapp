"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.request = void 0;
const env_1 = require("../config/env");
const storage_1 = require("./storage");
const common_1 = require("./common");
function buildQuery(params) {
    if (!params)
        return '';
    const parts = [];
    for (const k of Object.keys(params)) {
        const v = params[k];
        if (v === undefined)
            continue;
        parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
    }
    return parts.length ? `?${parts.join('&')}` : '';
}
function joinUrl(path, query) {
    if (path.startsWith('http://') || path.startsWith('https://'))
        return path;
    const base = env_1.API_BASE_URL.replace(/\/$/, '');
    const p = path.startsWith('/') ? path : `/${path}`;
    return `${base}${p}${query || ''}`;
}
function unwrapBusiness(res) {
    const body = res;
    if (body && typeof body === 'object') {
        if (body.statusCode !== undefined && body.statusCode !== 200) {
            throw new Error(String(body.message || 'Request failed'));
        }
        if (body.code !== undefined && body.code !== 200) {
            throw new Error(String(body.message || 'Request failed'));
        }
    }
    return res;
}
function request(options) {
    const token = (0, storage_1.getToken)();
    const header = {
        'Content-Type': 'application/json;charset=UTF-8',
        ...(options.header || {}),
    };
    if (token) {
        header.Authorization = `Bearer ${token}`;
    }
    const query = options.method === 'GET' ? buildQuery(options.params) : '';
    return new Promise((resolve, reject) => {
        var _a;
        wx.request({
            url: joinUrl(options.url, query),
            method: options.method || 'GET',
            data: options.data,
            header,
            timeout: (_a = options.timeout) !== null && _a !== void 0 ? _a : 10000,
            success(res) {
                if (res.statusCode >= 200 && res.statusCode < 300) {
                    try {
                        resolve(unwrapBusiness(res.data));
                    }
                    catch (e) {
                        reject(e);
                    }
                }
                else {
                    const data = res.data;
                    const msg = data && typeof data === 'object' && data.message
                        ? String(data.message)
                        : `HTTP ${res.statusCode}`;
                    reject(new Error(msg));
                }
            },
            fail(err) {
                (0, common_1.printError)('[request]', err);
                reject(new Error(err.errMsg || 'network error'));
            },
        });
    });
}
exports.request = request;
exports.default = {
    get(url, extra) {
        return request({ url, method: 'GET', ...extra });
    },
    post(url, data, extra) {
        return request({ url, method: 'POST', data: data, ...extra });
    },
    put(url, data, extra) {
        return request({ url, method: 'PUT', data: data, ...extra });
    },
    delete(url, extra) {
        return request({ url, method: 'DELETE', ...extra });
    },
};
