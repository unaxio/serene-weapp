import { userInfoStore } from '../../stores/userinfo'
import { runInitialAuth } from '../../utils/auth-guard'
import { submitQuestionnaire } from '../../api/auth'
import { printError } from '../../utils/common'

Page({
  data: {
    bootLoading: true,
    showLogin: false,
    showQuestionnaire: false,
  },

  async onLoad() {
    userInfoStore.restoreUserInfo()
    try {
      const ok = await runInitialAuth()
      if (!ok) {
        this.setData({ showLogin: true, bootLoading: false })
        return
      }
      this.afterAuth()
    } catch {
      this.setData({ showLogin: true, bootLoading: false })
    }
  },

  afterAuth() {
    const needQ = userInfoStore.loggedIn && !userInfoStore.hasQuestionnaireResult
    this.setData({
      bootLoading: false,
      showLogin: false,
      showQuestionnaire: needQ,
    })
    if (!needQ) {
      wx.switchTab({ url: '/pages/chat/chat' })
    }
  },

  onLoginSuccess() {
    this.afterAuth()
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
