"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const userinfo_1 = require("../../stores/userinfo");
const auth_guard_1 = require("../../utils/auth-guard");
Page({
    onShow() {
        void (0, auth_guard_1.ensureSessionOnShow)();
    },
    goReports() {
        wx.navigateTo({ url: '/pages/report-list/report-list' });
    },
    logout() {
        userinfo_1.userInfoStore.logout();
        wx.reLaunch({ url: '/pages/launcher/launcher' });
    },
});
