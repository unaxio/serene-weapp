"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const auth_1 = require("../../api/auth");
const userinfo_1 = require("../../stores/userinfo");
const common_1 = require("../../utils/common");
const storage_1 = require("../../utils/storage");
const phone_guard_1 = require("../../utils/phone-guard");
Component({
    properties: {
        visible: { type: Boolean, value: false },
        /** true：仅清本地 offline，不触发 getPhoneNumber */
        restoreOfflineOnly: { type: Boolean, value: false },
        title: { type: String, value: '需要绑定手机号' },
        subtitle: {
            type: String,
            value: '验证手机号后可使用完整功能',
        },
    },
    data: {
        binding: false,
        restoreTitle: '手机号快捷登录',
        restoreSubtitle: '登录后可使用完整功能',
    },
    methods: {
        noop() { },
        onCancel() {
            if (this.data.binding)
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
        async onGetPhoneNumber(e) {
            if (this.data.binding)
                return;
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
