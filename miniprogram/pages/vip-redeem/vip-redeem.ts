import { redeemVipCode } from '../../api/auth'
import { userInfoStore } from '../../stores/userinfo'
import { ensureSessionOnShow } from '../../utils/auth-guard'
import { printError } from '../../utils/common'
import { formatVipStatusForDisplay } from '../../utils/vip'
import { defaultShareAppMessage } from '../../utils/default-share-app-message'

function syncVipStatusText(): string {
  return formatVipStatusForDisplay(userInfoStore.userInfo?.vipExpiresAt)
}

Page({
  data: {
    vipStatusText: '',
    redeemCode: '',
    redeeming: false,
  },

  onShareAppMessage() {
    return defaultShareAppMessage()
  },

  onShow() {
    this.setData({ vipStatusText: syncVipStatusText() })
    void ensureSessionOnShow().then((ok) => {
      if (!ok) return
      void userInfoStore.checkAuthStatus().then(() => {
        this.setData({ vipStatusText: syncVipStatusText() })
      })
    })
  },

  onRedeemInput(e: WechatMiniprogram.Input) {
    this.setData({ redeemCode: e.detail.value || '' })
  },

  async onRedeemTap() {
    if (this.data.redeeming) return
    const code = (this.data.redeemCode || '').trim()
    if (!code) {
      wx.showToast({ title: '请输入兑换码', icon: 'none' })
      return
    }
    this.setData({ redeeming: true })
    try {
      await redeemVipCode(code)
      await userInfoStore.checkAuthStatus()
      this.setData({
        redeeming: false,
        redeemCode: '',
        vipStatusText: syncVipStatusText(),
      })
      wx.showToast({ title: '兑换成功', icon: 'success' })
    } catch (e) {
      printError('[vip-redeem]', e)
      this.setData({ redeeming: false })
      const msg = e instanceof Error ? e.message : '兑换失败'
      wx.showToast({ title: msg.length > 20 ? '兑换失败' : msg, icon: 'none' })
    }
  },
})
