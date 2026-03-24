"use strict";
/** 保存图片到相册前的写相册权限（wx.getSetting / authorize / openSetting） */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ensureWritePhotosAlbum = void 0;
function ensureWritePhotosAlbum() {
    return new Promise((resolve) => {
        wx.getSetting({
            success(res) {
                const v = res.authSetting['scope.writePhotosAlbum'];
                if (v === true) {
                    resolve(true);
                    return;
                }
                if (v === false) {
                    wx.showModal({
                        title: '需要相册权限',
                        content: '保存报告图片需要允许写入相册，请在设置中开启。',
                        confirmText: '去设置',
                        cancelText: '取消',
                        success(r) {
                            if (!r.confirm) {
                                resolve(false);
                                return;
                            }
                            wx.openSetting({
                                success(s) {
                                    resolve(s.authSetting['scope.writePhotosAlbum'] === true);
                                },
                                fail: () => resolve(false),
                            });
                        },
                    });
                    return;
                }
                wx.authorize({
                    scope: 'scope.writePhotosAlbum',
                    success: () => resolve(true),
                    fail: () => {
                        wx.showModal({
                            title: '需要相册权限',
                            content: '保存报告图片需要允许写入相册。',
                            confirmText: '去设置',
                            cancelText: '取消',
                            success(r) {
                                if (!r.confirm) {
                                    resolve(false);
                                    return;
                                }
                                wx.openSetting({
                                    success(s) {
                                        resolve(s.authSetting['scope.writePhotosAlbum'] === true);
                                    },
                                    fail: () => resolve(false),
                                });
                            },
                        });
                    },
                });
            },
            fail: () => resolve(false),
        });
    });
}
exports.ensureWritePhotosAlbum = ensureWritePhotosAlbum;
