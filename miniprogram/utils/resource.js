"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getMediaUrl = exports.getImageUrl = void 0;
const env_1 = require("../config/env");
/** 与当前环境一致的 CDN 静态前缀（devtools → /dev，否则 /prod） */
const STATIC_PREFIX = env_1.CDN_STATIC_PREFIX.replace(/\/$/, '');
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
