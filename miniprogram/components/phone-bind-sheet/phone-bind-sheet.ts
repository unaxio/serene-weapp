import { wxBindPhone } from '../../api/auth'
import { userInfoStore } from '../../stores/userinfo'
import { printError } from '../../utils/common'
import { clearSereneOffline } from '../../utils/storage'
import { hasPendingPhoneGuard, resolvePhoneGuard } from '../../utils/phone-guard'

Component({
  properties: {
    visible: { type: Boolean, value: false },
    title: { type: String, value: '需要绑定手机号' },
    subtitle: {
      type: String,
      value: '为便于服务与账号安全，使用该功能前需绑定微信手机号',
    },
  },

  data: {
    binding: false,
  },

  methods: {
    noop() {},

    onCancel() {
      if (this.data.binding) return
      if (hasPendingPhoneGuard()) {
        resolvePhoneGuard(false)
      }
      this.triggerEvent('close')
    },

    async onGetPhoneNumber(e: WechatMiniprogram.CustomEvent) {
      if (this.data.binding) return
      const d = e.detail as { errMsg?: string; code?: string }
      const okMsg = typeof d.errMsg === 'string' && d.errMsg.indexOf('getPhoneNumber:ok') >= 0
      const code = typeof d.code === 'string' ? d.code : ''
      if (!okMsg || !code) {
        if (typeof d.errMsg === 'string' && d.errMsg.indexOf('deny') >= 0) {
          wx.showToast({ title: '已取消授权', icon: 'none' })
        } else if (!code) {
          wx.showToast({ title: '未获取手机号授权', icon: 'none' })
        }
        if (hasPendingPhoneGuard()) resolvePhoneGuard(false)
        this.triggerEvent('close')
        return
      }

      this.setData({ binding: true })
      try {
        await wxBindPhone(code)
        await userInfoStore.checkAuthStatus()
        clearSereneOffline()
        wx.showToast({ title: '绑定成功', icon: 'success' })
        this.triggerEvent('bound', {})
        if (hasPendingPhoneGuard()) {
          resolvePhoneGuard(true)
        } else {
          this.triggerEvent('close')
        }
      } catch (err: unknown) {
        printError('[phone-bind-sheet]', err)
        const msg = err instanceof Error ? err.message : '绑定失败'
        wx.showToast({ title: msg.length > 20 ? '绑定失败' : msg, icon: 'none' })
        if (hasPendingPhoneGuard()) resolvePhoneGuard(false)
        this.triggerEvent('close')
      } finally {
        this.setData({ binding: false })
      }
    },
  },
})
