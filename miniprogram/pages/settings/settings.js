"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const userinfo_1 = require("../../stores/userinfo");
const auth_1 = require("../../api/auth");
const auth_guard_1 = require("../../utils/auth-guard");
Page({
    data: {
        showPwd: false,
        pwd0: '',
        pwd1: '',
        pwd2: '',
        pwdError: '',
        pwdLoading: false,
    },
    onShow() {
        void (0, auth_guard_1.ensureSessionOnShow)();
    },
    noop() { },
    goReports() {
        wx.navigateTo({ url: '/pages/report-list/report-list' });
    },
    openPwd() {
        this.setData({ showPwd: true, pwd0: '', pwd1: '', pwd2: '', pwdError: '' });
    },
    closePwd() {
        this.setData({ showPwd: false });
    },
    onPwd0(e) {
        this.setData({ pwd0: e.detail.value });
    },
    onPwd1(e) {
        this.setData({ pwd1: e.detail.value });
    },
    onPwd2(e) {
        this.setData({ pwd2: e.detail.value });
    },
    async submitPwd() {
        if (this.data.pwdLoading)
            return;
        const { pwd0, pwd1, pwd2 } = this.data;
        if (!pwd0 || !pwd1 || !pwd2) {
            this.setData({ pwdError: '请填写全部字段' });
            return;
        }
        if (pwd1 !== pwd2) {
            this.setData({ pwdError: '两次新密码不一致' });
            return;
        }
        this.setData({ pwdLoading: true, pwdError: '' });
        try {
            await (0, auth_1.changePassword)({ password: pwd0, newPassword: pwd1, confirmPassword: pwd2 });
            wx.showToast({ title: '修改成功' });
            this.setData({ showPwd: false });
        }
        catch (e) {
            this.setData({
                pwdError: e instanceof Error ? e.message : '修改失败',
            });
        }
        finally {
            this.setData({ pwdLoading: false });
        }
    },
    logout() {
        userinfo_1.userInfoStore.logout();
        wx.reLaunch({ url: '/pages/launcher/launcher' });
    },
});
