/** 原生 tabBar 下多数场景恒显示；保留 store 供后续 hideTabBar 扩展 */
class RootTabStore {
  isShowed = true

  hideTabs() {
    this.isShowed = false
    try {
      wx.hideTabBar({ animation: false })
    } catch {
      /* ignore */
    }
  }

  showTabs() {
    this.isShowed = true
    try {
      wx.showTabBar({ animation: false })
    } catch {
      /* ignore */
    }
  }
}

export const rootTabStore = new RootTabStore()
