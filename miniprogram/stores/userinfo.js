"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.userInfoStore = void 0;
const auth_1 = require("../api/auth");
const common_1 = require("../utils/common");
const storage_1 = require("../utils/storage");
function pickAccessToken(body) {
    if (!body || typeof body !== 'object')
        return null;
    const o = body;
    if (typeof o.access_token === 'string')
        return o.access_token;
    const d = o.data;
    if (d && typeof d === 'object' && typeof d.access_token === 'string') {
        return String(d.access_token);
    }
    return null;
}
function pickUserId(obj) {
    var _a;
    const id = (_a = obj.id) !== null && _a !== void 0 ? _a : obj._id;
    if (typeof id === 'string' && id.length > 0)
        return id;
    if (typeof id === 'number' && Number.isFinite(id))
        return String(id);
    return null;
}
/** 兼容 Nest 直接返回用户对象或 { statusCode, data }；id 可能是 _id 或非 string */
function parseUserFromStatus(raw) {
    if (!raw || typeof raw !== 'object')
        return null;
    const o = raw;
    const topId = pickUserId(o);
    if (topId)
        return { ...o, id: topId };
    if (o.data && typeof o.data === 'object') {
        const d = o.data;
        const nestedId = pickUserId(d);
        if (nestedId)
            return { ...d, id: nestedId };
    }
    return null;
}
class UserInfoStore {
    constructor() {
        this.userInfo = null;
        this.updateAt = new Date(0);
        this.isAuthenticated = false;
        this.isLoading = false;
        this.authError = null;
        /** 仅「进行中」的请求；完成后必须置 null，不能把已 fulfilled 的 Promise 留在字段里（否则第二次会直接复用旧结果、不发请求） */
        this.authCheckInFlight = null;
        this.listeners = new Set();
    }
    subscribe(fn) {
        this.listeners.add(fn);
        return () => this.listeners.delete(fn);
    }
    notify() {
        this.listeners.forEach((f) => {
            try {
                f();
            }
            catch (e) {
                (0, common_1.printError)('[userinfo] listener', e);
            }
        });
    }
    get userId() {
        var _a;
        return ((_a = this.userInfo) === null || _a === void 0 ? void 0 : _a.id) || null;
    }
    get username() {
        var _a;
        return ((_a = this.userInfo) === null || _a === void 0 ? void 0 : _a.username) || null;
    }
    get loggedIn() {
        return this.isAuthenticated && !!this.userInfo && !this.userInfo.restored;
    }
    get hasQuestionnaireResult() {
        var _a;
        return ((_a = this.userInfo) === null || _a === void 0 ? void 0 : _a.questionnaireResult) != null;
    }
    setUserInfo(userInfo) {
        this.updateAt = new Date();
        this.userInfo = userInfo;
        this.isAuthenticated = !!userInfo;
        if (userInfo) {
            this.authError = null;
            (0, storage_1.setToken)(userInfo.accessToken);
            (0, storage_1.setUserId)(userInfo.id);
        }
        else {
            (0, storage_1.clearAuthStorage)();
        }
        this.notify();
    }
    restoreUserInfo() {
        const token = (0, storage_1.getToken)();
        const userId = (0, storage_1.getUserId)();
        if (token && userId) {
            this.userInfo = {
                restored: true,
                id: userId,
                username: '',
                points: 0,
                role: '',
                accessToken: token,
            };
            this.isAuthenticated = true;
        }
        else {
            this.userInfo = null;
            this.isAuthenticated = false;
        }
        this.notify();
    }
    /**
     * wx.login → GET /auth/wx_login?code= → 存 token → GET /auth/status 拉用户信息
     */
    async doWxLogin() {
        this.isLoading = true;
        this.authError = null;
        this.notify();
        try {
            const loginRes = await new Promise((resolve, reject) => {
                wx.login({
                    success: resolve,
                    fail: (e) => reject(new Error(e.errMsg || 'wx.login 失败')),
                });
            });
            if (!loginRes.code)
                throw new Error('未获取到登录 code');
            (0, common_1.debugPrint)('[auth] wx.login 成功，请求 /auth/wx_login');
            const rawWx = await (0, auth_1.wxAuthCodeLogin)(loginRes.code);
            const token = pickAccessToken(rawWx);
            if (!token)
                throw new Error('服务端未返回 access_token');
            (0, storage_1.setToken)(token);
            (0, common_1.debugPrint)('[auth] 已写入 token，接着 checkAuthStatus（应发 /auth/status）');
            const ok = await this.checkAuthStatus();
            if (!ok)
                throw new Error(this.authError || '获取用户信息失败');
        }
        catch (e) {
            const msg = e instanceof Error ? e.message : '登录失败';
            this.authError = msg;
            this.setUserInfo(null);
            throw e;
        }
        finally {
            this.isLoading = false;
            this.notify();
        }
    }
    async checkAuthStatus() {
        if (this.authCheckInFlight) {
            (0, common_1.debugPrint)('[auth] checkAuthStatus: 合并到进行中的同一次请求');
            return this.authCheckInFlight;
        }
        const work = async () => {
            var _a;
            this.isLoading = true;
            this.notify();
            try {
                const token = (0, storage_1.getToken)();
                (0, common_1.debugPrint)('[auth] checkAuthStatus 执行', token ? `有 token（长度 ${token.length}）` : '无 token，不发 /auth/status');
                if (!token) {
                    this.setUserInfo(null);
                    return false;
                }
                try {
                    (0, common_1.debugPrint)('[auth] 请求 GET /auth/status');
                    const raw = await (0, auth_1.checkAuthStatus)();
                    const userData = parseUserFromStatus(raw);
                    if (userData) {
                        (0, common_1.debugPrint)('[auth] /auth/status 解析用户成功', userData.id);
                        const userInfo = {
                            restored: false,
                            id: userData.id,
                            points: (_a = userData.points) !== null && _a !== void 0 ? _a : 0,
                            username: userData.username || '',
                            role: userData.role || '',
                            accessToken: token,
                            nickName: userData.nickName || '',
                            gender: userData.gender || 'secret',
                            birthday: userData.birthday || '',
                            questionnaireResult: userData.questionnaireResult,
                        };
                        this.setUserInfo(userInfo);
                        return true;
                    }
                    (0, common_1.debugPrint)('[auth] /auth/status 响应无法解析为用户（检查 id/_id 字段）', raw);
                    this.setUserInfo(null);
                    return false;
                }
                catch (error) {
                    (0, common_1.printError)('[userinfoStore] /auth/status 失败:', error);
                    this.setUserInfo(null);
                    const err = error;
                    this.authError = (err === null || err === void 0 ? void 0 : err.message) || '获取用户信息失败';
                    return false;
                }
            }
            finally {
                this.isLoading = false;
                this.notify();
            }
        };
        const p = work();
        this.authCheckInFlight = p;
        try {
            return await p;
        }
        finally {
            if (this.authCheckInFlight === p) {
                this.authCheckInFlight = null;
                (0, common_1.debugPrint)('[auth] checkAuthStatus inFlight 已清除，下次会重新请求');
            }
        }
    }
    clearAuthError() {
        this.authError = null;
        this.notify();
    }
    setQuestionnaireResult(result) {
        if (this.userInfo) {
            this.userInfo.questionnaireResult = result;
            this.notify();
        }
    }
    logout() {
        this.setUserInfo(null);
    }
}
exports.userInfoStore = new UserInfoStore();
