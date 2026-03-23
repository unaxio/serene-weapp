import { userInfoStore } from '../../stores/userinfo'
import { ensureSessionOnShow } from '../../utils/auth-guard'

Page({
  onShow() {
    void ensureSessionOnShow()
  },

  goReports() {
    wx.navigateTo({ url: '/pages/report-list/report-list' })
  },

  logout() {
    userInfoStore.logout()
    wx.reLaunch({ url: '/pages/launcher/launcher' })
  },
})
