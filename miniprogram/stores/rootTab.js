"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rootTabStore = void 0;
/** 原生 tabBar 下多数场景恒显示；保留 store 供后续 hideTabBar 扩展 */
class RootTabStore {
    constructor() {
        this.isShowed = true;
    }
    hideTabs() {
        this.isShowed = false;
        try {
            wx.hideTabBar({ animation: false });
        }
        catch (_a) {
            /* ignore */
        }
    }
    showTabs() {
        this.isShowed = true;
        try {
            wx.showTabBar({ animation: false });
        }
        catch (_a) {
            /* ignore */
        }
    }
}
exports.rootTabStore = new RootTabStore();
