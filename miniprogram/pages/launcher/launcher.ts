import { userInfoStore } from '../../stores/userinfo'
import { runInitialAuth } from '../../utils/auth-guard'
import { submitQuestionnaire } from '../../api/auth'
import { authLog, printError } from '../../utils/common'
import { defaultShareAppMessage } from '../../utils/default-share-app-message'

Page({
  data: {
    bootLoading: true,
    showQuestionnaire: false,
  },

  onShareAppMessage() {
    return defaultShareAppMessage()
  },

  async onLoad() {
    authLog('launcher Page.onLoad 开始')
    try {
      const ok = await runInitialAuth()
      if (ok) {
        authLog('launcher 分支：runInitialAuth=true → afterAuth（不发 wx_login）')
        this.afterAuth()
        return
      }
      authLog('launcher 分支：runInitialAuth=false → doWxLogin')
      await userInfoStore.doWxLogin()
      authLog('launcher doWxLogin 成功 → afterAuth')
      this.afterAuth()
    } catch {
      authLog('launcher onLoad 失败（toast）', userInfoStore.authError || '')
      this.setData({ bootLoading: false })
      const msg = userInfoStore.authError || '登录失败'
      wx.showToast({ title: msg.length > 20 ? '登录失败' : msg, icon: 'none' })
    }
  },

  afterAuth() {
    const needQ = userInfoStore.loggedIn && !userInfoStore.hasQuestionnaireResult
    authLog('launcher afterAuth', needQ ? '需要问卷' : '进 chat Tab')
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
