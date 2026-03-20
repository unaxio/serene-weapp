"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getMediaUrl = exports.getImageUrl = void 0;
const env_1 = require("../config/env");
/** 与 Vue 默认 VITE_STATIC_PATH 对齐：cdn 下的静态资源前缀 */
const STATIC_PREFIX = `${env_1.CDN_BASE.replace(/\/$/, '')}/dev`;
function getImageUrl(photo) {
    if (!photo)
        return '';
    if (photo.startsWith('http://') || photo.startsWith('https://'))
        return photo;
    return `${STATIC_PREFIX}/${photo.replace(/^\//, '')}`;
}
exports.getImageUrl = getImageUrl;
function getMediaUrl(mediaPath) {
    if (!mediaPath)
        return '';
    if (mediaPath.startsWith('http://') || mediaPath.startsWith('https://'))
        return mediaPath;
    return `${STATIC_PREFIX}/${mediaPath.replace(/^\//, '')}`;
}
exports.getMediaUrl = getMediaUrl;
