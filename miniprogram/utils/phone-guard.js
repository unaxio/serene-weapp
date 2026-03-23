"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isRestoreOfflineLoginOnly = exports.hasPendingPhoneGuard = exports.resolvePhoneGuard = exports.openPhoneGuardPromise = exports.hasBoundPhone = void 0;
const userinfo_1 = require("../stores/userinfo");
const storage_1 = require("./storage");
let pending = null;
/** 是否已绑定手机号（以服务端 /auth/status 的 user.phone 为准；serene_offline 时视为未绑） */
function hasBoundPhone() {
    var _a;
    if ((0, storage_1.isSereneOffline)())
        return false;
    const p = (_a = userinfo_1.userInfoStore.userInfo) === null || _a === void 0 ? void 0 : _a.phone;
    return typeof p === 'string' && p.trim().length > 0;
}
exports.hasBoundPhone = hasBoundPhone;
/**
 * 未绑定时打开弹层（openSheet），并返回 Promise：
 * - true：已绑定或用户完成绑定
 * - false：用户关闭弹层或绑定失败
 */
function openPhoneGuardPromise(openSheet, onClose) {
    if (hasBoundPhone())
        return Promise.resolve(true);
    if (pending) {
        const old = pending;
        pending = null;
        old.onClose();
        old.resolve(false);
    }
    return new Promise((resolve) => {
        pending = { resolve, onClose };
        openSheet();
    });
}
exports.openPhoneGuardPromise = openPhoneGuardPromise;
/** 由 phone-bind-sheet 在绑定成功或离线恢复成功后调用 */
function resolvePhoneGuard(ok) {
    const p = pending;
    pending = null;
    if (p) {
        p.onClose();
        p.resolve(ok);
    }
}
exports.resolvePhoneGuard = resolvePhoneGuard;
function hasPendingPhoneGuard() {
    return pending != null;
}
exports.hasPendingPhoneGuard = hasPendingPhoneGuard;
/** serene_offline 且 userInfo 已有 phone：只需清除本地 offline，勿调微信 getPhoneNumber */
function isRestoreOfflineLoginOnly() {
    var _a;
    if (!(0, storage_1.isSereneOffline)())
        return false;
    const p = (_a = userinfo_1.userInfoStore.userInfo) === null || _a === void 0 ? void 0 : _a.phone;
    return typeof p === 'string' && p.trim().length > 0;
}
exports.isRestoreOfflineLoginOnly = isRestoreOfflineLoginOnly;
