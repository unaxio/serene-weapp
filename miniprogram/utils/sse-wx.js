"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createSSEConnection = void 0;
/**
 * 微信小程序 SSE：wx.request + enableChunked + onChunkReceived
 * 解析逻辑对齐 vue3-src/composables/useSSE.ts（按 \n\n 分块，取 data: 行 JSON）
 */
const env_1 = require("../config/env");
const storage_1 = require("./storage");
const common_1 = require("./common");
function joinUrl(path) {
    const base = env_1.API_BASE_URL.replace(/\/$/, '');
    const p = path.startsWith('/') ? path : `/${path}`;
    return `${base}${p}`;
}
function decodeChunk(data) {
    try {
        const decoder = new TextDecoder('utf-8');
        return decoder.decode(new Uint8Array(data));
    }
    catch (_a) {
        let s = '';
        const u = new Uint8Array(data);
        for (let i = 0; i < u.length; i++)
            s += String.fromCharCode(u[i]);
        try {
            return decodeURIComponent(escape(s));
        }
        catch (_b) {
            return s;
        }
    }
}
/**
 * POST SSE，立即返回 abort 函数
 */
function createSSEConnection(path, body, onEvent, onError, onDone) {
    const token = (0, storage_1.getToken)();
    const header = {
        'Content-Type': 'application/json',
    };
    if (token)
        header.Authorization = `Bearer ${token}`;
    let aborted = false;
    let buffer = '';
    const task = wx.request({
        url: joinUrl(path),
        method: 'POST',
        header,
        data: body,
        enableChunked: true,
        timeout: 120000,
        // 基础库 2.20.1+ 支持 enableChunked；旧版 typings 可能未声明
        success(res) {
            if (aborted)
                return;
            if (res.statusCode >= 200 && res.statusCode < 300) {
                onDone === null || onDone === void 0 ? void 0 : onDone();
            }
            else {
                onError === null || onError === void 0 ? void 0 : onError(new Error(`HTTP ${res.statusCode}`));
            }
        },
        fail(err) {
            if (!aborted)
                onError === null || onError === void 0 ? void 0 : onError(new Error(err.errMsg || 'SSE failed'));
        },
    });
    const rt = task;
    if (typeof rt.onChunkReceived === 'function') {
        rt.onChunkReceived((res) => {
            if (aborted || !res.data)
                return;
            buffer += decodeChunk(res.data);
            while (buffer.includes('\n\n')) {
                const eventEnd = buffer.indexOf('\n\n');
                const eventBlock = buffer.slice(0, eventEnd);
                buffer = buffer.slice(eventEnd + 2);
                let eventData = null;
                const lines = eventBlock.split('\n');
                for (const line of lines) {
                    if (line.startsWith('data:')) {
                        eventData = line.slice(5).trim();
                        break;
                    }
                }
                if (eventData && eventData.length > 0) {
                    if (eventData === '[DONE]') {
                        onDone === null || onDone === void 0 ? void 0 : onDone();
                        return;
                    }
                    try {
                        const jsonData = JSON.parse(eventData);
                        onEvent(jsonData);
                    }
                    catch (e) {
                        (0, common_1.printError)('[sse-wx] parse', e);
                    }
                }
            }
        });
    }
    else {
        onError === null || onError === void 0 ? void 0 : onError(new Error('onChunkReceived not supported'));
    }
    return () => {
        aborted = true;
        try {
            rt.abort();
        }
        catch (_a) {
            /* ignore */
        }
    };
}
exports.createSSEConnection = createSSEConnection;
