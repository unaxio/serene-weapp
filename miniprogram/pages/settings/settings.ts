import { ensureSessionOnShow } from '../../utils/auth-guard'
import { setSereneOffline } from '../../utils/storage'
import { defaultShareAppMessage } from '../../utils/default-share-app-message'

Page({
  onShareAppMessage() {
    return defaultShareAppMessage()
  },

  onShow() {
    void ensureSessionOnShow()
  },

  goReports() {
    wx.navigateTo({ url: '/pages/report-list/report-list' })
  },

  goVipRedeem() {
    wx.navigateTo({ url: '/pages/vip-redeem/vip-redeem' })
  },

  logout() {
    setSereneOffline(true)
    wx.reLaunch({ url: '/pages/launcher/launcher' })
  },
})
