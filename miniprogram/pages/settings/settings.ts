import { ensureSessionOnShow } from '../../utils/auth-guard'
import {
  isLockScreenContinuePlayEnabled,
  setLockScreenContinuePlayEnabled,
  setSereneOffline,
} from '../../utils/storage'
import { defaultShareAppMessage } from '../../utils/default-share-app-message'

Page({
  data: {
    lockScreenContinuePlay: true,
  },

  onShareAppMessage() {
    return defaultShareAppMessage()
  },

  onShow() {
    void ensureSessionOnShow()
    this.setData({
      lockScreenContinuePlay: isLockScreenContinuePlayEnabled(),
    })
  },

  goReports() {
    wx.navigateTo({ url: '/pages/report-list/report-list' })
  },

  goVipRedeem() {
    wx.navigateTo({ url: '/pages/vip-redeem/vip-redeem' })
  },

  onLockScreenContinuePlayChange(e: WechatMiniprogram.SwitchChange) {
    const on = !!e.detail.value
    setLockScreenContinuePlayEnabled(on)
    this.setData({ lockScreenContinuePlay: on })
  },

  logout() {
    setSereneOffline(true)
    wx.reLaunch({ url: '/pages/launcher/launcher' })
  },
})
