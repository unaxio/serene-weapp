"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const userinfo_1 = require("../../stores/userinfo");
const rootTab_1 = require("../../stores/rootTab");
const auth_guard_1 = require("../../utils/auth-guard");
const mood_1 = require("../../api/mood");
const auth_1 = require("../../api/auth");
function badgeForPoints(points) {
    if (points < 1000)
        return 'Lv.1 初探者';
    if (points < 5000)
        return 'Lv.2 静心者';
    if (points < 20000)
        return 'Lv.3 觉察者';
    if (points < 70000)
        return 'Lv.4 疗愈者';
    return 'Lv.5 觉醒者';
}
Page({
    data: {
        nickName: '',
        points: 0,
        badgeText: 'Lv.1 初探者',
        moodScore: null,
        moodDesc: '',
        showSettings: false,
        showPwd: false,
        pwd0: '',
        pwd1: '',
        pwd2: '',
        pwdError: '',
        pwdLoading: false,
    },
    onShow() {
        rootTab_1.rootTabStore.showTabs();
        (0, auth_guard_1.ensureSessionOnShow)().then((ok) => {
            var _a, _b;
            if (!ok)
                return;
            const u = userinfo_1.userInfoStore.userInfo;
            this.setData({
                nickName: (u === null || u === void 0 ? void 0 : u.nickName) || (u === null || u === void 0 ? void 0 : u.username) || '用户',
                points: (_a = u === null || u === void 0 ? void 0 : u.points) !== null && _a !== void 0 ? _a : 0,
                badgeText: badgeForPoints((_b = u === null || u === void 0 ? void 0 : u.points) !== null && _b !== void 0 ? _b : 0),
            });
            this.loadMood();
        });
    },
    async loadMood() {
        var _a, _b;
        const res = await (0, mood_1.getMoodAll)();
        if (!res.success || !((_b = (_a = res.data) === null || _a === void 0 ? void 0 : _a.items) === null || _b === void 0 ? void 0 : _b.length)) {
            this.setData({ moodScore: null, moodDesc: '' });
            return;
        }
        const sorted = [...res.data.items].sort((a, b) => b.dateKey.localeCompare(a.dateKey));
        const m = sorted[0];
        const score = m.emotionScore;
        const desc = (m.summary || m.diary || '').trim() || '暂无描述';
        this.setData({
            moodScore: score != null ? Number(score) : null,
            moodDesc: desc,
        });
    },
    goPoints() {
        wx.navigateTo({ url: '/pages/point-records/point-records' });
    },
    openSettings() {
        this.setData({ showSettings: true });
    },
    closeSettings() {
        this.setData({ showSettings: false });
    },
    noop() { },
    goReports() {
        this.setData({ showSettings: false });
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
        this.setData({ showSettings: false });
        wx.reLaunch({ url: '/pages/launcher/launcher' });
    },
});
