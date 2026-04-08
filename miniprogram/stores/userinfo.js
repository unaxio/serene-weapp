"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.userInfoStore = void 0;
const auth_1 = require("../api/auth");
const common_1 = require("../utils/common");
const storage_1 = require("../utils/storage");
const vip_1 = require("../utils/vip");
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
    /** 已绑定手机号（与 hasBoundPhone() 工具一致；serene_offline 时为 false） */
    get hasBoundPhone() {
        var _a;
        if ((0, storage_1.isSereneOffline)())
            return false;
        const p = (_a = this.userInfo) === null || _a === void 0 ? void 0 : _a.phone;
        return typeof p === 'string' && p.trim().length > 0;
    }
    /** 当前登录用户是否为有效会员（由 vipExpiresAt 判断） */
    get isVipMember() {
        var _a;
        return (0, vip_1.isVipMemberByExpiresAt)((_a = this.userInfo) === null || _a === void 0 ? void 0 : _a.vipExpiresAt);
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
    /** @param from 日志标记调用方，便于对照 [auth#xx] 顺序 */
    restoreUserInfo(from = 'unknown') {
        const token = (0, storage_1.getToken)();
        const userId = (0, storage_1.getUserId)();
        const hasPair = !!(token && userId);
        (0, common_1.authLog)('restoreUserInfo', from, hasPair ? `有本地 token+userId（token 长 ${token.length}）` : '无完整本地凭据');
        if (hasPair) {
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
        (0, common_1.authLog)('doWxLogin 开始');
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
            (0, common_1.authLog)('wx.login 成功 → 即将请求 GET /auth/wx_login');
            const rawWx = await (0, auth_1.wxAuthCodeLogin)(loginRes.code);
            const token = pickAccessToken(rawWx);
            if (!token)
                throw new Error('服务端未返回 access_token');
            (0, storage_1.setToken)(token);
            (0, common_1.authLog)('/auth/wx_login 已返回 token → 已 setToken → 即将 checkAuthStatus（应出现 GET /auth/status）');
            const ok = await this.checkAuthStatus();
            if (!ok)
                throw new Error(this.authError || '获取用户信息失败');
            (0, common_1.authLog)('doWxLogin 成功（status 已解析用户）');
        }
        catch (e) {
            const msg = e instanceof Error ? e.message : '登录失败';
            (0, common_1.authLog)('doWxLogin 失败', msg);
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
            (0, common_1.authLog)('checkAuthStatus 合并到 inFlight（同一次网络请求，本条后应紧跟上一次请求的后续日志）');
            return this.authCheckInFlight;
        }
        (0, common_1.authLog)('checkAuthStatus 新起一轮（将分配 inFlight）');
        const work = async () => {
            var _a, _b;
            this.isLoading = true;
            this.notify();
            try {
                const token = (0, storage_1.getToken)();
                (0, common_1.authLog)('checkAuthStatus 体内：读 storage', token ? `有 token，长度 ${token.length}，将请求 /auth/status` : '无 token，不请求 /auth/status，直接 false');
                if (!token) {
                    this.setUserInfo(null);
                    return false;
                }
                try {
                    (0, common_1.authLog)('→ 发起 GET /auth/status（Network 应对齐本条）');
                    const raw = await (0, auth_1.checkAuthStatus)();
                    (0, common_1.authLog)('← /auth/status 响应已到达，开始解析');
                    const userData = parseUserFromStatus(raw);
                    if (userData) {
                        (0, common_1.authLog)('解析用户成功，userId=', userData.id);
                        const avatarRaw = (_a = userData.avatarUrl) !== null && _a !== void 0 ? _a : userData.avatar_url;
                        const vipRaw = userData.vipExpiresAt;
                        const userInfo = {
                            restored: false,
                            id: userData.id,
                            points: (_b = userData.points) !== null && _b !== void 0 ? _b : 0,
                            username: userData.username || '',
                            role: userData.role || '',
                            accessToken: token,
                            nickName: userData.nickName || '',
                            gender: userData.gender || 'secret',
                            birthday: userData.birthday || '',
                            questionnaireResult: userData.questionnaireResult,
                            phone: typeof userData.phone === 'string' ? userData.phone : undefined,
                            avatarUrl: typeof avatarRaw === 'string' && avatarRaw.trim() ? avatarRaw.trim() : undefined,
                            vipExpiresAt: typeof vipRaw === 'string' && vipRaw.trim() ? vipRaw.trim() : undefined,
                        };
                        this.setUserInfo(userInfo);
                        return true;
                    }
                    (0, common_1.authLog)('解析用户失败（无可用 id/_id），原始片段见下一行');
                    console.log(raw);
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
                (0, common_1.authLog)('checkAuthStatus inFlight 已清除（下一轮会重新打 /auth/status）');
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
    mergeUserPatch(patch) {
        if (!this.userInfo)
            return;
        if (patch.nickName !== undefined)
            this.userInfo.nickName = patch.nickName;
        if (patch.avatarUrl !== undefined)
            this.userInfo.avatarUrl = patch.avatarUrl;
        this.notify();
    }
    logout() {
        this.setUserInfo(null);
    }
}
exports.userInfoStore = new UserInfoStore();
