"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const userinfo_1 = require("../../stores/userinfo");
const auth_guard_1 = require("../../utils/auth-guard");
const auth_1 = require("../../api/auth");
const common_1 = require("../../utils/common");
Page({
    data: {
        bootLoading: true,
        showLogin: false,
        showQuestionnaire: false,
    },
    async onLoad() {
        userinfo_1.userInfoStore.restoreUserInfo();
        try {
            const ok = await (0, auth_guard_1.runInitialAuth)();
            if (!ok) {
                this.setData({ showLogin: true, bootLoading: false });
                return;
            }
            this.afterAuth();
        }
        catch (_a) {
            this.setData({ showLogin: true, bootLoading: false });
        }
    },
    afterAuth() {
        const needQ = userinfo_1.userInfoStore.loggedIn && !userinfo_1.userInfoStore.hasQuestionnaireResult;
        this.setData({
            bootLoading: false,
            showLogin: false,
            showQuestionnaire: needQ,
        });
        if (!needQ) {
            wx.switchTab({ url: '/pages/chat/chat' });
        }
    },
    onLoginSuccess() {
        this.afterAuth();
    },
    async onQuestionnaireComplete(e) {
        var _a;
        const answers = ((_a = e.detail) === null || _a === void 0 ? void 0 : _a.answers) || {};
        try {
            await (0, auth_1.submitQuestionnaire)(answers);
            userinfo_1.userInfoStore.setQuestionnaireResult(answers);
            this.setData({ showQuestionnaire: false });
            wx.switchTab({ url: '/pages/chat/chat' });
        }
        catch (err) {
            (0, common_1.printError)('[launcher] 问卷提交失败', err);
            wx.showToast({ title: '提交失败，请重试', icon: 'none' });
        }
    },
});
