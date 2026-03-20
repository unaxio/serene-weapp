"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CDN_BASE = exports.API_BASE_URL = exports.USE_DEV_API = void 0;
/** 开发时改为 true：指向本地 API（开发者工具可勾选不校验合法域名） */
exports.USE_DEV_API = true;
exports.API_BASE_URL = exports.USE_DEV_API
    ? 'http://localhost:8080/api'
    : 'https://serene.org.cn/api';
/** Relax 等媒体资源 CDN 根（与业务返回的完整 URL 可并存） */
exports.CDN_BASE = 'https://cdn.serene.org.cn';
