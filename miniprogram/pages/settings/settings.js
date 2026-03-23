"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const auth_guard_1 = require("../../utils/auth-guard");
const storage_1 = require("../../utils/storage");
Page({
    onShow() {
        void (0, auth_guard_1.ensureSessionOnShow)();
    },
    goReports() {
        wx.navigateTo({ url: '/pages/report-list/report-list' });
    },
    logout() {
        (0, storage_1.setSereneOffline)(true);
        wx.reLaunch({ url: '/pages/launcher/launcher' });
    },
});
