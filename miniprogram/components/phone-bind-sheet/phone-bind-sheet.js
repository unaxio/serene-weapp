"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const auth_1 = require("../../api/auth");
const userinfo_1 = require("../../stores/userinfo");
const common_1 = require("../../utils/common");
const storage_1 = require("../../utils/storage");
const phone_guard_1 = require("../../utils/phone-guard");
const user_profile_1 = require("../../utils/user-profile");
const DEFAULT_AVATAR = '/assets/images/default_avatar.png';
Component({
    properties: {
        visible: { type: Boolean, value: false },
        /** true：仅清本地 offline，不触发 getPhoneNumber */
        restoreOfflineOnly: { type: Boolean, value: false },
        title: { type: String, value: '需要绑定手机号' },
        subtitle: {
            type: String,
            value: '申请获取并验证你的手机号用于登录',
        },
    },
    data: {
        binding: false,
        restoreTitle: '手机号快捷登录',
        restoreSubtitle: '登录后可使用完整功能',
        needProfileFields: false,
        phoneReady: true,
        profileAvatarDisplay: DEFAULT_AVATAR,
        nicknameDraft: '',
        profileBusy: false,
    },
    observers: {
        'visible, restoreOfflineOnly'(visible, restoreOnly) {
            if (visible && !restoreOnly) {
                this.refreshProfileUi();
            }
            if (!visible || restoreOnly) {
                this.setData({ needProfileFields: false, phoneReady: true });
            }
        },
    },
    methods: {
        noop() { },
        refreshProfileUi() {
            const u = userinfo_1.userInfoStore.userInfo;
            const complete = (0, user_profile_1.isUserProfileComplete)();
            const avatar = ((u === null || u === void 0 ? void 0 : u.avatarUrl) || '').trim() || DEFAULT_AVATAR;
            this.setData({
                needProfileFields: !complete,
                phoneReady: complete,
                profileAvatarDisplay: avatar,
                nicknameDraft: ((u === null || u === void 0 ? void 0 : u.nickName) || '').trim(),
            });
        },
        onCancel() {
            if (this.data.binding || this.data.profileBusy)
                return;
            if ((0, phone_guard_1.hasPendingPhoneGuard)()) {
                (0, phone_guard_1.resolvePhoneGuard)(false);
            }
            this.triggerEvent('close');
        },
        onRestoreOfflineConfirm() {
            if (this.data.binding)
                return;
            this.setData({ binding: true });
            try {
                (0, storage_1.clearSereneOffline)();
                wx.showToast({ title: '完成', icon: 'success' });
                this.triggerEvent('bound', {});
                if ((0, phone_guard_1.hasPendingPhoneGuard)()) {
                    (0, phone_guard_1.resolvePhoneGuard)(true);
                }
                else {
                    this.triggerEvent('close');
                }
            }
            finally {
                this.setData({ binding: false });
            }
        },
        async onChooseAvatar(e) {
            if (this.data.profileBusy)
                return;
            const d = e.detail;
            const temp = d.avatarUrl;
            if (!temp)
                return;
            this.setData({ profileAvatarDisplay: temp, profileBusy: true });
            try {
                await (0, user_profile_1.syncAvatarFromWxTempFile)(temp);
                wx.showToast({ title: '头像已保存', icon: 'success' });
                this.refreshProfileUi();
            }
            catch (err) {
                (0, common_1.printError)('[phone-bind-sheet] avatar', err);
                wx.showToast({ title: '头像保存失败', icon: 'none' });
                this.refreshProfileUi();
            }
            finally {
                this.setData({ profileBusy: false });
            }
        },
        onNicknameInput(e) {
            this.setData({ nicknameDraft: e.detail.value || '' });
        },
        async onNicknameBlur(e) {
            var _a;
            if (this.data.profileBusy)
                return;
            const v = (e.detail.value || '').trim();
            const prev = (((_a = userinfo_1.userInfoStore.userInfo) === null || _a === void 0 ? void 0 : _a.nickName) || '').trim();
            if (!v || v === prev)
                return;
            this.setData({ profileBusy: true });
            try {
                await (0, user_profile_1.syncNickName)(v);
                wx.showToast({ title: '昵称已更新', icon: 'success' });
                this.refreshProfileUi();
            }
            catch (err) {
                (0, common_1.printError)('[phone-bind-sheet] nickname', err);
                wx.showToast({ title: '昵称保存失败', icon: 'none' });
                this.setData({ nicknameDraft: prev });
            }
            finally {
                this.setData({ profileBusy: false });
            }
        },
        async onGetPhoneNumber(e) {
            if (this.data.binding || this.data.profileBusy)
                return;
            if (!(0, user_profile_1.isUserProfileComplete)()) {
                wx.showToast({ title: '请先设置头像和昵称', icon: 'none' });
                return;
            }
            const d = e.detail;
            const okMsg = typeof d.errMsg === 'string' && d.errMsg.indexOf('getPhoneNumber:ok') >= 0;
            const code = typeof d.code === 'string' ? d.code : '';
            if (!okMsg || !code) {
                if (typeof d.errMsg === 'string' && d.errMsg.indexOf('deny') >= 0) {
                    wx.showToast({ title: '已取消授权', icon: 'none' });
                }
                else if (!code) {
                    wx.showToast({ title: '未获取手机号授权', icon: 'none' });
                }
                if ((0, phone_guard_1.hasPendingPhoneGuard)())
                    (0, phone_guard_1.resolvePhoneGuard)(false);
                this.triggerEvent('close');
                return;
            }
            this.setData({ binding: true });
            try {
                await (0, auth_1.wxBindPhone)(code);
                await userinfo_1.userInfoStore.checkAuthStatus();
                (0, storage_1.clearSereneOffline)();
                wx.showToast({ title: '完成', icon: 'success' });
                this.triggerEvent('bound', {});
                if ((0, phone_guard_1.hasPendingPhoneGuard)()) {
                    (0, phone_guard_1.resolvePhoneGuard)(true);
                }
                else {
                    this.triggerEvent('close');
                }
            }
            catch (err) {
                (0, common_1.printError)('[phone-bind-sheet]', err);
                const msg = err instanceof Error ? err.message : '绑定失败';
                wx.showToast({ title: msg.length > 20 ? '绑定失败' : msg, icon: 'none' });
                if ((0, phone_guard_1.hasPendingPhoneGuard)())
                    (0, phone_guard_1.resolvePhoneGuard)(false);
                this.triggerEvent('close');
            }
            finally {
                this.setData({ binding: false });
            }
        },
    },
});
