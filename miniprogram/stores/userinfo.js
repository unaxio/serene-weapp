"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.userInfoStore = void 0;
const auth_1 = require("../api/auth");
const common_1 = require("../utils/common");
const storage_1 = require("../utils/storage");
class UserInfoStore {
    constructor() {
        this.userInfo = null;
        this.updateAt = new Date(0);
        this.isAuthenticated = false;
        this.isLoading = false;
        this.authError = null;
        this.authCheckPromise = null;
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
    async doLogin(username, password) {
        var _a;
        this.isLoading = true;
        this.notify();
        try {
            const response = await (0, auth_1.login)(username, password);
            if (response.statusCode === 200 && ((_a = response.data) === null || _a === void 0 ? void 0 : _a.access_token)) {
                (0, storage_1.setToken)(response.data.access_token);
                (0, storage_1.setUserId)(response.data.id);
                await this.checkAuthStatus();
            }
            else {
                throw new Error(response.message || 'Login failed');
            }
        }
        finally {
            this.isLoading = false;
            this.notify();
        }
    }
    async checkAuthStatus() {
        if (this.authCheckPromise) {
            (0, common_1.debugPrint)('[userinfoStore] 等待进行中的 checkAuthStatus');
            return this.authCheckPromise;
        }
        this.authCheckPromise = (async () => {
            this.isLoading = true;
            this.notify();
            try {
                const token = (0, storage_1.getToken)();
                if (!token) {
                    this.setUserInfo(null);
                    return false;
                }
                try {
                    const response = await (0, auth_1.checkAuthStatus)();
                    if (response.statusCode === 200 && response.data) {
                        const userInfo = {
                            restored: false,
                            id: response.data.id,
                            points: response.data.points || 0,
                            username: response.data.username,
                            role: response.data.role,
                            accessToken: token,
                            nickName: response.data.nickName || '',
                            gender: response.data.gender || 'secret',
                            birthday: response.data.birthday || '',
                            questionnaireResult: response.data.questionnaireResult,
                        };
                        this.setUserInfo(userInfo);
                        return true;
                    }
                    this.setUserInfo(null);
                    return false;
                }
                catch (_a) {
                    this.setUserInfo(null);
                    return false;
                }
            }
            catch (error) {
                (0, common_1.printError)('[userinfoStore] 认证失败:', error);
                this.setUserInfo(null);
                const err = error;
                this.authError = (err === null || err === void 0 ? void 0 : err.message) || 'Authentication failed';
                throw error;
            }
            finally {
                this.isLoading = false;
                this.authCheckPromise = null;
                this.notify();
            }
        })();
        return this.authCheckPromise;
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
