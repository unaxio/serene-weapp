"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const userinfo_1 = require("../../stores/userinfo");
const auth_guard_1 = require("../../utils/auth-guard");
const auth_1 = require("../../api/auth");
const common_1 = require("../../utils/common");
const default_share_app_message_1 = require("../../utils/default-share-app-message");
Page({
    data: {
        bootLoading: true,
        showQuestionnaire: false,
    },
    onShareAppMessage() {
        return (0, default_share_app_message_1.defaultShareAppMessage)();
    },
    async onLoad() {
        (0, common_1.authLog)('launcher Page.onLoad 开始');
        try {
            const ok = await (0, auth_guard_1.runInitialAuth)();
            if (ok) {
                (0, common_1.authLog)('launcher 分支：runInitialAuth=true → afterAuth（不发 wx_login）');
                this.afterAuth();
                return;
            }
            (0, common_1.authLog)('launcher 分支：runInitialAuth=false → doWxLogin');
            await userinfo_1.userInfoStore.doWxLogin();
            (0, common_1.authLog)('launcher doWxLogin 成功 → afterAuth');
            this.afterAuth();
        }
        catch (_a) {
            (0, common_1.authLog)('launcher onLoad 失败（toast）', userinfo_1.userInfoStore.authError || '');
            this.setData({ bootLoading: false });
            const msg = userinfo_1.userInfoStore.authError || '登录失败';
            wx.showToast({ title: msg.length > 20 ? '登录失败' : msg, icon: 'none' });
        }
    },
    afterAuth() {
        const needQ = userinfo_1.userInfoStore.loggedIn && !userinfo_1.userInfoStore.hasQuestionnaireResult;
        (0, common_1.authLog)('launcher afterAuth', needQ ? '需要问卷' : '进 chat Tab');
        this.setData({
            bootLoading: false,
            showQuestionnaire: needQ,
        });
        if (!needQ) {
            wx.switchTab({ url: '/pages/chat/chat' });
        }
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
