"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ensureSessionOnShow = exports.runInitialAuth = void 0;
const userinfo_1 = require("../stores/userinfo");
const storage_1 = require("./storage");
/** 启动/登录页完整鉴权 */
async function runInitialAuth() {
    userinfo_1.userInfoStore.restoreUserInfo();
    try {
        return await userinfo_1.userInfoStore.checkAuthStatus();
    }
    catch (_a) {
        return false;
    }
}
exports.runInitialAuth = runInitialAuth;
/**
 * Tab 页 onShow：防虚假登录，无 token 回登录页
 */
async function ensureSessionOnShow() {
    userinfo_1.userInfoStore.restoreUserInfo();
    const token = (0, storage_1.getToken)();
    if (!token) {
        wx.reLaunch({ url: '/pages/launcher/launcher' });
        return false;
    }
    try {
        await userinfo_1.userInfoStore.checkAuthStatus();
        return userinfo_1.userInfoStore.loggedIn;
    }
    catch (_a) {
        wx.reLaunch({ url: '/pages/launcher/launcher' });
        return false;
    }
}
exports.ensureSessionOnShow = ensureSessionOnShow;
