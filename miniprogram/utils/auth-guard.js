"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ensureSessionOnShow = exports.runInitialAuth = void 0;
const userinfo_1 = require("../stores/userinfo");
const common_1 = require("./common");
const storage_1 = require("./storage");
/** 启动/登录页完整鉴权 */
async function runInitialAuth() {
    (0, common_1.authLog)('runInitialAuth 开始');
    userinfo_1.userInfoStore.restoreUserInfo('runInitialAuth');
    try {
        const ok = await userinfo_1.userInfoStore.checkAuthStatus();
        (0, common_1.authLog)('runInitialAuth 结束', ok ? '已登录（跳过 wx 登录）' : '未登录，将走 doWxLogin');
        return ok;
    }
    catch (_a) {
        (0, common_1.authLog)('runInitialAuth 异常 → 视为未登录');
        return false;
    }
}
exports.runInitialAuth = runInitialAuth;
/**
 * Tab 页 onShow：防虚假登录，无 token 回登录页
 */
async function ensureSessionOnShow() {
    (0, common_1.authLog)('ensureSessionOnShow（Tab onShow）');
    userinfo_1.userInfoStore.restoreUserInfo('ensureSessionOnShow');
    const token = (0, storage_1.getToken)();
    if (!token) {
        (0, common_1.authLog)('ensureSessionOnShow 无 token → reLaunch launcher');
        wx.reLaunch({ url: '/pages/launcher/launcher' });
        return false;
    }
    try {
        await userinfo_1.userInfoStore.checkAuthStatus();
        const ok = userinfo_1.userInfoStore.loggedIn;
        (0, common_1.authLog)('ensureSessionOnShow 结束', ok ? 'session 有效' : 'session 无效');
        return ok;
    }
    catch (_a) {
        (0, common_1.authLog)('ensureSessionOnShow 异常 → reLaunch launcher');
        wx.reLaunch({ url: '/pages/launcher/launcher' });
        return false;
    }
}
exports.ensureSessionOnShow = ensureSessionOnShow;
