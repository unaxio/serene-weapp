"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const userinfo_1 = require("../../stores/userinfo");
const auth_1 = require("../../api/auth");
const common_1 = require("../../utils/common");
Component({
    properties: {
        visible: { type: Boolean, value: false },
    },
    data: {
        username: '',
        password: '',
        inviteCode: '',
        errorMessage: '',
        isRegisterMode: false,
        localLoading: false,
        canSubmit: false,
        loading: false,
    },
    observers: {
        visible(v) {
            if (v) {
                this.setData({
                    username: '',
                    password: '',
                    inviteCode: '',
                    errorMessage: '',
                    isRegisterMode: false,
                });
                this.updateCanSubmit();
            }
        },
    },
    lifetimes: {
        attached() {
            ;
            this._loginUnsub = userinfo_1.userInfoStore.subscribe(() => this.syncLoading());
            this.syncLoading();
        },
        detached() {
            var _a, _b;
            ;
            (_b = (_a = this)._loginUnsub) === null || _b === void 0 ? void 0 : _b.call(_a);
        },
    },
    methods: {
        syncLoading() {
            const loading = userinfo_1.userInfoStore.isLoading || this.data.localLoading;
            this.setData({ loading });
            this.updateCanSubmit();
        },
        updateCanSubmit() {
            const { loading, username, password, isRegisterMode, inviteCode } = this.data;
            let ok = !loading && !!username && !!password;
            if (isRegisterMode)
                ok = ok && !!inviteCode;
            this.setData({ canSubmit: ok });
        },
        onUsernameInput(e) {
            this.setData({ username: e.detail.value });
            this.updateCanSubmit();
        },
        onPasswordInput(e) {
            this.setData({ password: e.detail.value });
            this.updateCanSubmit();
        },
        onInviteInput(e) {
            this.setData({ inviteCode: e.detail.value });
            this.updateCanSubmit();
        },
        toggleMode() {
            this.setData({ errorMessage: '', isRegisterMode: !this.data.isRegisterMode });
            this.updateCanSubmit();
        },
        async handleSubmit() {
            if (this.data.isRegisterMode) {
                await this.handleRegister();
            }
            else {
                await this.handleLogin();
            }
        },
        async handleLogin() {
            const { username, password } = this.data;
            if (!username || !password) {
                this.setData({ errorMessage: '请输入用户名和密码' });
                return;
            }
            this.setData({ errorMessage: '' });
            try {
                await userinfo_1.userInfoStore.doLogin(username, password);
                this.triggerEvent('success');
                this.triggerEvent('update:visible', { value: false });
            }
            catch (error) {
                (0, common_1.printError)('[LoginModal] 登录失败:', error);
                const msg = error instanceof Error ? error.message : '登录失败，请稍后重试';
                this.setData({ errorMessage: msg });
            }
        },
        async handleRegister() {
            const { username, password, inviteCode } = this.data;
            if (!username || !password || !inviteCode) {
                this.setData({ errorMessage: '请输入用户名、密码和邀请码' });
                return;
            }
            this.setData({ errorMessage: '', localLoading: true });
            this.syncLoading();
            try {
                const response = await (0, auth_1.register)({ username, password, inviteCode });
                if (!response || response.statusCode !== 200) {
                    throw new Error((response === null || response === void 0 ? void 0 : response.message) || '注册失败，请稍后重试');
                }
                await userinfo_1.userInfoStore.doLogin(username, password);
                this.triggerEvent('success');
                this.triggerEvent('update:visible', { value: false });
            }
            catch (error) {
                (0, common_1.printError)('[LoginModal] 注册失败:', error);
                const msg = error instanceof Error ? error.message : '注册失败，请稍后重试';
                this.setData({ errorMessage: msg });
            }
            finally {
                this.setData({ localLoading: false });
                this.syncLoading();
            }
        },
    },
});
