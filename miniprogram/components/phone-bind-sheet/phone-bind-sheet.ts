import { wxBindPhone } from '../../api/auth'
import { userInfoStore } from '../../stores/userinfo'
import { printError } from '../../utils/common'
import { clearSereneOffline } from '../../utils/storage'
import { hasPendingPhoneGuard, resolvePhoneGuard } from '../../utils/phone-guard'
import { isUserProfileComplete, syncAvatarFromWxTempFile, syncNickName } from '../../utils/user-profile'

const DEFAULT_AVATAR = '/assets/images/default_avatar.png'

Component({
  properties: {
    visible: { type: Boolean, value: false },
    /** true：仅清本地 offline，不触发 getPhoneNumber */
    restoreOfflineOnly: { type: Boolean, value: false },
    title: { type: String, value: '需要绑定手机号' },
    subtitle: {
      type: String,
      value: '申请获取并验证你的手机号用于登录',
    },
  },

  data: {
    binding: false,
    restoreTitle: '手机号快捷登录',
    restoreSubtitle: '登录后可使用完整功能',
    needProfileFields: false,
    phoneReady: true,
    profileAvatarDisplay: DEFAULT_AVATAR,
    nicknameDraft: '',
    profileBusy: false,
  },

  observers: {
    'visible, restoreOfflineOnly'(visible: boolean, restoreOnly: boolean) {
      if (visible && !restoreOnly) {
        this.refreshProfileUi()
      }
      if (!visible || restoreOnly) {
        this.setData({ needProfileFields: false, phoneReady: true })
      }
    },
  },

  methods: {
    noop() {},

    refreshProfileUi() {
      const u = userInfoStore.userInfo
      const complete = isUserProfileComplete()
      const avatar = (u?.avatarUrl || '').trim() || DEFAULT_AVATAR
      this.setData({
        needProfileFields: !complete,
        phoneReady: complete,
        profileAvatarDisplay: avatar,
        nicknameDraft: (u?.nickName || '').trim(),
      })
    },

    onCancel() {
      if (this.data.binding || this.data.profileBusy) return
      if (hasPendingPhoneGuard()) {
        resolvePhoneGuard(false)
      }
      this.triggerEvent('close')
    },

    onRestoreOfflineConfirm() {
      if (this.data.binding) return
      this.setData({ binding: true })
      try {
        clearSereneOffline()
        wx.showToast({ title: '完成', icon: 'success' })
        this.triggerEvent('bound', {})
        if (hasPendingPhoneGuard()) {
          resolvePhoneGuard(true)
        } else {
          this.triggerEvent('close')
        }
      } finally {
        this.setData({ binding: false })
      }
    },

    async onChooseAvatar(e: WechatMiniprogram.CustomEvent) {
      if (this.data.profileBusy) return
      const d = e.detail as { avatarUrl?: string }
      const temp = d.avatarUrl
      if (!temp) return
      this.setData({ profileAvatarDisplay: temp, profileBusy: true })
      try {
        await syncAvatarFromWxTempFile(temp)
        wx.showToast({ title: '头像已保存', icon: 'success' })
        this.refreshProfileUi()
      } catch (err: unknown) {
        printError('[phone-bind-sheet] avatar', err)
        wx.showToast({ title: '头像保存失败', icon: 'none' })
        this.refreshProfileUi()
      } finally {
        this.setData({ profileBusy: false })
      }
    },

    onNicknameInput(e: WechatMiniprogram.Input) {
      this.setData({ nicknameDraft: e.detail.value || '' })
    },

    async onNicknameBlur(e: WechatMiniprogram.InputBlur) {
      if (this.data.profileBusy) return
      const v = (e.detail.value || '').trim()
      const prev = (userInfoStore.userInfo?.nickName || '').trim()
      if (!v || v === prev) return
      this.setData({ profileBusy: true })
      try {
        await syncNickName(v)
        wx.showToast({ title: '昵称已更新', icon: 'success' })
        this.refreshProfileUi()
      } catch (err: unknown) {
        printError('[phone-bind-sheet] nickname', err)
        wx.showToast({ title: '昵称保存失败', icon: 'none' })
        this.setData({ nicknameDraft: prev })
      } finally {
        this.setData({ profileBusy: false })
      }
    },

    async onGetPhoneNumber(e: WechatMiniprogram.CustomEvent) {
      if (this.data.binding || this.data.profileBusy) return
      if (!isUserProfileComplete()) {
        wx.showToast({ title: '请先设置头像和昵称', icon: 'none' })
        return
      }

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
        wx.showToast({ title: '完成', icon: 'success' })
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
