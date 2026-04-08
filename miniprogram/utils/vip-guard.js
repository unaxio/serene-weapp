"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.openVipGuardPromise = exports.isCurrentUserVip = void 0;
const userinfo_1 = require("../stores/userinfo");
const vip_1 = require("./vip");
/** 当前是否有效会员（与 userInfoStore.isVipMember 一致，便于按需单独 import） */
function isCurrentUserVip() {
    var _a;
    return (0, vip_1.isVipMemberByExpiresAt)((_a = userinfo_1.userInfoStore.userInfo) === null || _a === void 0 ? void 0 : _a.vipExpiresAt);
}
exports.isCurrentUserVip = isCurrentUserVip;
/**
 * 非会员时弹出提示，可选「去兑换」跳转兑换页。
 * @returns 已是会员为 true；本单操作因未开通被拦截为 false（含用户点「去兑换」）。
 */
function openVipGuardPromise(options) {
    if (isCurrentUserVip())
        return Promise.resolve(true);
    return new Promise((resolve) => {
        var _a;
        wx.showModal({
            title: '需要会员',
            content: (_a = options === null || options === void 0 ? void 0 : options.content) !== null && _a !== void 0 ? _a : '请先兑换会员码后再使用。',
            confirmText: '去兑换',
            cancelText: '取消',
            success: (res) => {
                if (res.confirm) {
                    wx.navigateTo({ url: '/pages/vip-redeem/vip-redeem' });
                }
                resolve(false);
            },
            fail: () => resolve(false),
        });
    });
}
exports.openVipGuardPromise = openVipGuardPromise;
