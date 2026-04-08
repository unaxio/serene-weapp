"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const userinfo_1 = require("../../stores/userinfo");
const common_1 = require("../../utils/common");
const user_profile_1 = require("../../utils/user-profile");
const rootTab_1 = require("../../stores/rootTab");
const auth_guard_1 = require("../../utils/auth-guard");
const storage_1 = require("../../utils/storage");
const phone_guard_1 = require("../../utils/phone-guard");
const mood_1 = require("../../api/mood");
const mood_2 = require("../../utils/mood");
const default_share_app_message_1 = require("../../utils/default-share-app-message");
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
function pad2(n) {
    return n < 10 ? `0${n}` : String(n);
}
function dateKeyFromDate(d) {
    return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`;
}
function todayDateKey() {
    return dateKeyFromDate(new Date());
}
function formatDateKeyLabel(dateKey) {
    if (dateKey.length !== 8)
        return dateKey;
    const y = dateKey.slice(0, 4);
    const m = Number(dateKey.slice(4, 6));
    const d = Number(dateKey.slice(6, 8));
    return `${y}年${m}月${d}日`;
}
function buildMoodMap(items) {
    const map = {};
    for (const it of items) {
        if (it.dateKey)
            map[it.dateKey] = it;
    }
    return map;
}
const DEFAULT_AVATAR = '/assets/images/default_avatar.png';
/** 无服务端昵称时，用真实 value 展示提示（避免 placeholder 导致宽度只按空串算） */
const PROFILE_NICK_DEFAULT = '点击输入昵称';
/** 昵称展示区宽度（rpx）：与 .nick-input font-size 36rpx 对齐，最多按 6 个汉字宽封顶 */
const NICK_INPUT_FONT_RPX = 36;
const NICK_INPUT_MAX_UNITS = 6;
function resolveProfileNickDisplay(storeNickName) {
    const t = storeNickName.trim();
    return t || PROFILE_NICK_DEFAULT;
}
function nickVisualUnits(text) {
    let units = 0;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        units += /[\u4e00-\u9fa5\uff00-\uffef\u3000-\u303f]/.test(ch) ? 1 : 0.5;
    }
    return units;
}
function nickInputWrapWidthRpx(nickName) {
    const trimmed = nickName.trim();
    if (!trimmed)
        return 3 * NICK_INPUT_FONT_RPX;
    const u = nickVisualUnits(trimmed);
    const slots = Math.min(NICK_INPUT_MAX_UNITS, Math.max(1, Math.ceil(u)));
    return slots * NICK_INPUT_FONT_RPX;
}
function buildCalendarDays(viewYear, viewMonth1, moodMap, todayKey) {
    const first = new Date(viewYear, viewMonth1 - 1, 1);
    const last = new Date(viewYear, viewMonth1, 0);
    const firstWeekday = first.getDay();
    const start = new Date(first.getTime());
    start.setDate(start.getDate() - firstWeekday);
    const lastWeekday = last.getDay();
    const end = new Date(last.getTime());
    end.setDate(end.getDate() + (6 - lastWeekday));
    const days = [];
    const endTime = end.getTime();
    for (let cur = new Date(start.getTime()); cur.getTime() <= endTime; cur.setDate(cur.getDate() + 1)) {
        const y = cur.getFullYear();
        const m = cur.getMonth() + 1;
        const day = cur.getDate();
        const dateKey = `${y}${pad2(m)}${pad2(day)}`;
        const isCurrentMonth = cur.getMonth() === viewMonth1 - 1 && cur.getFullYear() === viewYear;
        const mood = moodMap[dateKey];
        const hasScore = mood != null && typeof mood.emotionScore === 'number';
        const score = hasScore ? Number(mood.emotionScore) : 50;
        const showMoodIcon = isCurrentMonth && !!mood && hasScore;
        const editable = isCurrentMonth && dateKey <= todayKey;
        days.push({
            day,
            isCurrentMonth,
            dateKey,
            moodIconPath: (0, mood_2.getMoodOptionByScore)(score).src,
            showMoodIcon,
            editable,
        });
    }
    return days;
}
Page({
    data: {
        hasBoundPhone: false,
        showPhoneBindSheet: false,
        displayAvatarUrl: DEFAULT_AVATAR,
        profileAvatarBusy: false,
        profileNickBusy: false,
        nickName: PROFILE_NICK_DEFAULT,
        nickInputWrapWidthRpx: nickInputWrapWidthRpx(PROFILE_NICK_DEFAULT),
        points: 0,
        badgeText: 'Lv.1 初探者',
        moodScore: null,
        moodDesc: '',
        hasMoodOverview: false,
        moodIconOverview: '',
        moodItems: [],
        moodMapForCalendar: {},
        todayDateKeyStr: '',
        calendarYear: 2025,
        calendarMonth: 1,
        calendarMonthYear: '',
        calendarDays: [],
        weekdayLabels: ['日', '一', '二', '三', '四', '五', '六'],
        moodOptions: [...mood_2.MOOD_OPTIONS],
        showMoodModal: false,
        moodModalDateKey: '',
        moodModalTitle: '',
        moodDraftScore: 50,
        moodHighlightScore: 50,
        moodDraftDiary: '',
        moodSubmitting: false,
    },
    onShareAppMessage() {
        return (0, default_share_app_message_1.defaultShareAppMessage)();
    },
    onShow() {
        rootTab_1.rootTabStore.showTabs();
        const t = todayDateKey();
        this.setData({ todayDateKeyStr: t });
        this.initCalendarNavFromToday();
        (0, auth_guard_1.ensureSessionOnShow)().then((ok) => {
            if (!ok)
                return;
            this.syncProfileHeader();
            void this.loadMood();
        });
    },
    syncProfileHeader() {
        var _a, _b;
        const u = userinfo_1.userInfoStore.userInfo;
        const phone = u === null || u === void 0 ? void 0 : u.phone;
        const hasPhone = typeof phone === 'string' && phone.trim().length > 0;
        const hasBoundPhone = hasPhone && !(0, storage_1.isSereneOffline)();
        const av = ((u === null || u === void 0 ? void 0 : u.avatarUrl) || '').trim();
        const storeNick = ((u === null || u === void 0 ? void 0 : u.nickName) || '').trim();
        const displayNick = resolveProfileNickDisplay(storeNick);
        this.setData({
            hasBoundPhone,
            displayAvatarUrl: av || DEFAULT_AVATAR,
            nickName: displayNick,
            nickInputWrapWidthRpx: nickInputWrapWidthRpx(displayNick),
            points: (_a = u === null || u === void 0 ? void 0 : u.points) !== null && _a !== void 0 ? _a : 0,
            badgeText: badgeForPoints((_b = u === null || u === void 0 ? void 0 : u.points) !== null && _b !== void 0 ? _b : 0),
        });
    },
    async onProfileChooseAvatar(e) {
        if (this.data.profileAvatarBusy)
            return;
        const d = e.detail;
        const temp = d.avatarUrl;
        if (!temp)
            return;
        this.setData({ profileAvatarBusy: true, displayAvatarUrl: temp });
        try {
            await (0, user_profile_1.syncAvatarFromWxTempFile)(temp);
            wx.showToast({ title: '头像已更新', icon: 'success' });
            this.syncProfileHeader();
        }
        catch (err) {
            (0, common_1.printError)('[profile] avatar', err);
            wx.showToast({ title: '头像更新失败', icon: 'none' });
            this.syncProfileHeader();
        }
        finally {
            this.setData({ profileAvatarBusy: false });
        }
    },
    onProfileNickFocus() {
        if (this.data.nickName === PROFILE_NICK_DEFAULT) {
            this.setData({
                nickName: '',
                nickInputWrapWidthRpx: nickInputWrapWidthRpx(''),
            });
        }
    },
    onProfileNickInput(e) {
        const v = e.detail.value || '';
        this.setData({
            nickName: v,
            nickInputWrapWidthRpx: nickInputWrapWidthRpx(v),
        });
    },
    async onProfileNickBlur(e) {
        var _a;
        if (this.data.profileNickBusy)
            return;
        const v = (e.detail.value || '').trim();
        const storeNick = (((_a = userinfo_1.userInfoStore.userInfo) === null || _a === void 0 ? void 0 : _a.nickName) || '').trim();
        const display = resolveProfileNickDisplay(storeNick);
        if (!v || v === PROFILE_NICK_DEFAULT) {
            this.setData({
                nickName: display,
                nickInputWrapWidthRpx: nickInputWrapWidthRpx(display),
            });
            return;
        }
        if (v === storeNick) {
            this.setData({
                nickName: display,
                nickInputWrapWidthRpx: nickInputWrapWidthRpx(display),
            });
            return;
        }
        this.setData({ profileNickBusy: true });
        try {
            await (0, user_profile_1.syncNickName)(v);
            wx.showToast({ title: '昵称已更新', icon: 'success' });
            this.syncProfileHeader();
        }
        catch (err) {
            (0, common_1.printError)('[profile] nick', err);
            wx.showToast({ title: '昵称更新失败', icon: 'none' });
            this.setData({
                nickName: display,
                nickInputWrapWidthRpx: nickInputWrapWidthRpx(display),
            });
        }
        finally {
            this.setData({ profileNickBusy: false });
        }
    },
    onOpenPhoneBindSheet() {
        this.setData({
            showPhoneBindSheet: true,
            phoneBindRestoreOfflineOnly: (0, phone_guard_1.isRestoreOfflineLoginOnly)(),
        });
    },
    onPhoneBindSheetClose() {
        this.setData({ showPhoneBindSheet: false, phoneBindRestoreOfflineOnly: false });
    },
    onPhoneBindSheetBound() {
        this.setData({ showPhoneBindSheet: false, phoneBindRestoreOfflineOnly: false });
        this.syncProfileHeader();
    },
    initCalendarNavFromToday() {
        const now = new Date();
        this.setData({
            calendarYear: now.getFullYear(),
            calendarMonth: now.getMonth() + 1,
        });
        this.refreshCalendarMonthYear();
    },
    refreshCalendarMonthYear() {
        const { calendarYear, calendarMonth } = this.data;
        this.setData({
            calendarMonthYear: `${calendarYear}年${calendarMonth}月`,
        });
        this.rebuildCalendar();
    },
    rebuildCalendar() {
        const { calendarYear, calendarMonth, moodMapForCalendar, todayDateKeyStr } = this.data;
        const days = buildCalendarDays(calendarYear, calendarMonth, moodMapForCalendar, todayDateKeyStr);
        this.setData({ calendarDays: days });
    },
    prevCalendarMonth() {
        let y = this.data.calendarYear;
        let m = this.data.calendarMonth - 1;
        if (m < 1) {
            m = 12;
            y -= 1;
        }
        this.setData({ calendarYear: y, calendarMonth: m });
        this.refreshCalendarMonthYear();
    },
    nextCalendarMonth() {
        let y = this.data.calendarYear;
        let m = this.data.calendarMonth + 1;
        if (m > 12) {
            m = 1;
            y += 1;
        }
        this.setData({ calendarYear: y, calendarMonth: m });
        this.refreshCalendarMonthYear();
    },
    async loadMood() {
        var _a, _b;
        const res = await (0, mood_1.getMoodAll)();
        const items = res.success && ((_b = (_a = res.data) === null || _a === void 0 ? void 0 : _a.items) === null || _b === void 0 ? void 0 : _b.length)
            ? [...res.data.items].sort((a, b) => b.dateKey.localeCompare(a.dateKey))
            : [];
        const moodMap = buildMoodMap(items);
        const m = items[0];
        const score = (m === null || m === void 0 ? void 0 : m.emotionScore) != null ? Number(m.emotionScore) : null;
        const descRaw = ((m === null || m === void 0 ? void 0 : m.summary) || (m === null || m === void 0 ? void 0 : m.diary) || '').trim();
        const hasOverview = !!m;
        const overviewDesc = hasOverview ? descRaw || '暂无描述' : '';
        this.setData({
            moodItems: items,
            moodMapForCalendar: moodMap,
            moodScore: score != null && Number.isFinite(score) ? score : null,
            moodDesc: overviewDesc,
            hasMoodOverview: hasOverview,
            moodIconOverview: score != null && Number.isFinite(score) ? (0, mood_2.getMoodOptionByScore)(score).src : '',
        });
        this.rebuildCalendar();
    },
    onCalendarCellTap(e) {
        const ds = e.currentTarget.dataset;
        const datekey = ds.datekey;
        const editable = ds.editable === true || ds.editable === 'true' || ds.editable === '1';
        if (!datekey || !editable)
            return;
        this.openMoodModal(datekey);
    },
    openMoodModal(dateKey) {
        const mood = this.data.moodMapForCalendar[dateKey];
        const rawScore = (mood === null || mood === void 0 ? void 0 : mood.emotionScore) != null ? Math.round(Number(mood.emotionScore)) : 50;
        const score = Math.max(0, Math.min(100, rawScore));
        const opt = (0, mood_2.getMoodOptionByScore)(score);
        this.setData({
            showMoodModal: true,
            moodModalDateKey: dateKey,
            moodModalTitle: `记录心情 · ${formatDateKeyLabel(dateKey)}`,
            moodDraftScore: score,
            moodHighlightScore: opt.score,
            moodDraftDiary: ((mood === null || mood === void 0 ? void 0 : mood.diary) || '').trim(),
            moodSubmitting: false,
        });
    },
    closeMoodModal() {
        this.setData({ showMoodModal: false });
    },
    noop() { },
    onPickMoodPreset(e) {
        const score = Number(e.currentTarget.dataset.score);
        if (!Number.isFinite(score))
            return;
        const opt = (0, mood_2.getMoodOptionByScore)(score);
        this.setData({ moodDraftScore: score, moodHighlightScore: opt.score });
    },
    onMoodSliderChange(e) {
        const v = Math.round(Number(e.detail.value));
        const opt = (0, mood_2.getMoodOptionByScore)(v);
        this.setData({ moodDraftScore: v, moodHighlightScore: opt.score });
    },
    onMoodDiaryInput(e) {
        this.setData({ moodDraftDiary: e.detail.value });
    },
    async submitMoodModal() {
        if (this.data.moodSubmitting)
            return;
        const { moodModalDateKey, moodDraftScore, moodDraftDiary } = this.data;
        if (!moodModalDateKey)
            return;
        this.setData({ moodSubmitting: true });
        try {
            const res = await (0, mood_1.recordMoodApi)({
                dateKey: moodModalDateKey,
                emotionScore: Math.max(0, Math.min(100, Math.round(moodDraftScore))),
                diary: (moodDraftDiary || '').trim(),
            });
            if (res.success) {
                wx.showToast({ title: '已保存', icon: 'success' });
                this.setData({ showMoodModal: false });
                await this.loadMood();
            }
            else {
                wx.showToast({ title: '保存失败', icon: 'none' });
            }
        }
        catch (_a) {
            wx.showToast({ title: '保存失败', icon: 'none' });
        }
        finally {
            this.setData({ moodSubmitting: false });
        }
    },
    goPoints() {
        wx.navigateTo({ url: '/pages/point-records/point-records' });
    },
    openSettings() {
        wx.navigateTo({ url: '/pages/settings/settings' });
    },
});
