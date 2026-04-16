"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.setLockScreenContinuePlayEnabled = exports.isLockScreenContinuePlayEnabled = exports.clearSereneOffline = exports.setSereneOffline = exports.isSereneOffline = exports.clearAuthStorage = exports.removeUserId = exports.setUserId = exports.getUserId = exports.removeToken = exports.setToken = exports.getToken = void 0;
const storage_keys_1 = require("../constants/storage-keys");
function getToken() {
    try {
        const v = wx.getStorageSync(storage_keys_1.STORAGE_TOKEN);
        return typeof v === 'string' ? v : '';
    }
    catch (_a) {
        return '';
    }
}
exports.getToken = getToken;
function setToken(token) {
    wx.setStorageSync(storage_keys_1.STORAGE_TOKEN, token);
}
exports.setToken = setToken;
function removeToken() {
    try {
        wx.removeStorageSync(storage_keys_1.STORAGE_TOKEN);
    }
    catch (_a) {
        /* ignore */
    }
}
exports.removeToken = removeToken;
function getUserId() {
    try {
        const v = wx.getStorageSync(storage_keys_1.STORAGE_USER_ID);
        return typeof v === 'string' ? v : '';
    }
    catch (_a) {
        return '';
    }
}
exports.getUserId = getUserId;
function setUserId(id) {
    wx.setStorageSync(storage_keys_1.STORAGE_USER_ID, id);
}
exports.setUserId = setUserId;
function removeUserId() {
    try {
        wx.removeStorageSync(storage_keys_1.STORAGE_USER_ID);
    }
    catch (_a) {
        /* ignore */
    }
}
exports.removeUserId = removeUserId;
function clearAuthStorage() {
    removeToken();
    removeUserId();
}
exports.clearAuthStorage = clearAuthStorage;
/** 设置页退出后：有 token 但 UI/拦截按「未绑手机」处理 */
function isSereneOffline() {
    try {
        const v = wx.getStorageSync(storage_keys_1.STORAGE_SERENE_OFFLINE);
        return v === true || v === 1 || v === '1';
    }
    catch (_a) {
        return false;
    }
}
exports.isSereneOffline = isSereneOffline;
function setSereneOffline(on) {
    if (on) {
        wx.setStorageSync(storage_keys_1.STORAGE_SERENE_OFFLINE, '1');
    }
    else {
        try {
            wx.removeStorageSync(storage_keys_1.STORAGE_SERENE_OFFLINE);
        }
        catch (_a) {
            /* ignore */
        }
    }
}
exports.setSereneOffline = setSereneOffline;
function clearSereneOffline() {
    setSereneOffline(false);
}
exports.clearSereneOffline = clearSereneOffline;
/** 「锁屏继续播放」默认开启：仅当明确写入 false 时关闭 */
function isLockScreenContinuePlayEnabled() {
    try {
        const v = wx.getStorageSync(storage_keys_1.STORAGE_LOCK_SCREEN_CONTINUE_PLAY);
        if (v === false || v === 0 || v === '0')
            return false;
        return true;
    }
    catch (_a) {
        return true;
    }
}
exports.isLockScreenContinuePlayEnabled = isLockScreenContinuePlayEnabled;
function setLockScreenContinuePlayEnabled(on) {
    wx.setStorageSync(storage_keys_1.STORAGE_LOCK_SCREEN_CONTINUE_PLAY, on ? '1' : '0');
}
exports.setLockScreenContinuePlayEnabled = setLockScreenContinuePlayEnabled;
