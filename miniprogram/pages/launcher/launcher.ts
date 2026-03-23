import { userInfoStore } from '../../stores/userinfo'
import { runInitialAuth } from '../../utils/auth-guard'
import { submitQuestionnaire } from '../../api/auth'
import { printError } from '../../utils/common'

Page({
  data: {
    bootLoading: true,
    showQuestionnaire: false,
  },

  async onLoad() {
    // runInitialAuth 内已 restoreUserInfo，避免与旧逻辑一样连续 restore + 重复校验
    try {
      const ok = await runInitialAuth()
      if (ok) {
        this.afterAuth()
        return
      }
      await userInfoStore.doWxLogin()
      this.afterAuth()
    } catch {
      this.setData({ bootLoading: false })
      const msg = userInfoStore.authError || '登录失败'
      wx.showToast({ title: msg.length > 20 ? '登录失败' : msg, icon: 'none' })
    }
  },

  afterAuth() {
    const needQ = userInfoStore.loggedIn && !userInfoStore.hasQuestionnaireResult
    this.setData({
      bootLoading: false,
      showQuestionnaire: needQ,
    })
    if (!needQ) {
      wx.switchTab({ url: '/pages/chat/chat' })
    }
  },

  async onQuestionnaireComplete(
    e: WechatMiniprogram.CustomEvent<{ answers: Record<string, string[]> }>
  ) {
    const answers = e.detail?.answers || {}
    try {
      await submitQuestionnaire(answers as unknown as Record<string, unknown>)
      userInfoStore.setQuestionnaireResult(answers)
      this.setData({ showQuestionnaire: false })
      wx.switchTab({ url: '/pages/chat/chat' })
    } catch (err) {
      printError('[launcher] 问卷提交失败', err)
      wx.showToast({ title: '提交失败，请重试', icon: 'none' })
    }
  },
})
