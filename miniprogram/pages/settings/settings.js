"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const auth_guard_1 = require("../../utils/auth-guard");
const storage_1 = require("../../utils/storage");
const default_share_app_message_1 = require("../../utils/default-share-app-message");
Page({
    onShareAppMessage() {
        return (0, default_share_app_message_1.defaultShareAppMessage)();
    },
    onShow() {
        void (0, auth_guard_1.ensureSessionOnShow)();
    },
    goReports() {
        wx.navigateTo({ url: '/pages/report-list/report-list' });
    },
    goVipRedeem() {
        wx.navigateTo({ url: '/pages/vip-redeem/vip-redeem' });
    },
    logout() {
        (0, storage_1.setSereneOffline)(true);
        wx.reLaunch({ url: '/pages/launcher/launcher' });
    },
});
