"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const auth_1 = require("../../api/auth");
const userinfo_1 = require("../../stores/userinfo");
const auth_guard_1 = require("../../utils/auth-guard");
const common_1 = require("../../utils/common");
const vip_1 = require("../../utils/vip");
const default_share_app_message_1 = require("../../utils/default-share-app-message");
function syncVipStatusText() {
    var _a;
    return (0, vip_1.formatVipStatusForDisplay)((_a = userinfo_1.userInfoStore.userInfo) === null || _a === void 0 ? void 0 : _a.vipExpiresAt);
}
Page({
    data: {
        vipStatusText: '',
        redeemCode: '',
        redeeming: false,
    },
    onShareAppMessage() {
        return (0, default_share_app_message_1.defaultShareAppMessage)();
    },
    onShow() {
        this.setData({ vipStatusText: syncVipStatusText() });
        void (0, auth_guard_1.ensureSessionOnShow)().then((ok) => {
            if (!ok)
                return;
            void userinfo_1.userInfoStore.checkAuthStatus().then(() => {
                this.setData({ vipStatusText: syncVipStatusText() });
            });
        });
    },
    onRedeemInput(e) {
        this.setData({ redeemCode: e.detail.value || '' });
    },
    async onRedeemTap() {
        if (this.data.redeeming)
            return;
        const code = (this.data.redeemCode || '').trim();
        if (!code) {
            wx.showToast({ title: '请输入兑换码', icon: 'none' });
            return;
        }
        this.setData({ redeeming: true });
        try {
            await (0, auth_1.redeemVipCode)(code);
            await userinfo_1.userInfoStore.checkAuthStatus();
            this.setData({
                redeeming: false,
                redeemCode: '',
                vipStatusText: syncVipStatusText(),
            });
            wx.showToast({ title: '兑换成功', icon: 'success' });
        }
        catch (e) {
            (0, common_1.printError)('[vip-redeem]', e);
            this.setData({ redeeming: false });
            const msg = e instanceof Error ? e.message : '兑换失败';
            wx.showToast({ title: msg.length > 20 ? '兑换失败' : msg, icon: 'none' });
        }
    },
});
