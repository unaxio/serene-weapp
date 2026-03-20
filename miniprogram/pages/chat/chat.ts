import { ChatEngine } from '../../services/chat-engine'
import { userInfoStore } from '../../stores/userinfo'
import { personaStore } from '../../stores/persona'
import { rootTabStore } from '../../stores/rootTab'
import { ensureSessionOnShow } from '../../utils/auth-guard'
import { getDigitalPersonaList, getAgentPersonaList, getAgentPersonaById } from '../../api/persona'
import { onceAssessReport } from '../../api/chat'
import { reportCheckinEvent } from '../../api/task'
import { debugPrint, printError } from '../../utils/common'
import type { DigitalPersona, AgentPersona } from '../../types/persona'
import type { OnceAssessReportResponse } from '../../types/report'
import type { ChatMessageView } from '../../services/chat-engine'

const MODE = 'Chat'

type ChatPageThis = WechatMiniprogram.Page.Instance<
  WechatMiniprogram.IAnyObject,
  WechatMiniprogram.IAnyObject
> & {
  engine: ChatEngine
  durationTimer: ReturnType<typeof setInterval> | null
  timerStartMs: number
  hasReportedChatDuration: boolean
}

Page({
  data: {
    /** 与 vue3-src/views/ChatPage.vue defaultWelcomeWords 一致，idle 态固定展示 */
    defaultWelcomeMessage:
      '在这里，你的每一份心事都将被温柔倾听，每一份困扰都能被悉心疏解。点击「聊愈」，选择你的专属 AI 伙伴吧~',
    chatMode: 'idle' as 'idle' | 'text',
    messages: [] as ChatMessageView[],
    inputValue: '',
    userId: '',
    showDigitalModal: false,
    showAgentModal: false,
    digitalList: [] as DigitalPersona[],
    agentList: [] as AgentPersona[],
    digitalSelected: '',
    digitalPickName: '',
    digitalPickPhoto: '',
    agentSelected: '',
    isGeneratingReport: false,
    showReportModal: false,
    reportPayload: null as OnceAssessReportResponse | null,
    canGenerateReport: false,
    scrollIntoView: '',
  },

  onLoad() {
    personaStore.initializeMode(MODE)
    ;(this as unknown as ChatPageThis).engine = new ChatEngine(() => this.flushMessages())
    ;(this as unknown as ChatPageThis).durationTimer = null
    ;(this as unknown as ChatPageThis).timerStartMs = 0
    ;(this as unknown as ChatPageThis).hasReportedChatDuration = false
  },

  onShow() {
    ensureSessionOnShow().then((ok) => {
      if (!ok) return
      const uid = userInfoStore.userInfo?.id || ''
      this.setData({ userId: uid })
      const hasDigital = !!personaStore.getSelectionByMode(MODE).digitalPersonaId
      this.setData({ showDigitalModal: !hasDigital })
      if (!hasDigital) {
        this.loadDigitalList()
      }
    })
  },

  onUnload() {
    ;(this as unknown as ChatPageThis).engine?.cleanup()
    this.clearDurationTimer()
  },

  flushMessages() {
    const eng = (this as unknown as ChatPageThis).engine
    if (!eng) return
    const messages = eng.getMessagesForView()
    const canGenerateReport = this.computeCanGenerateReport(messages)
    const scrollIntoView = messages.length ? `m${messages.length - 1}` : ''
    this.setData({ messages, canGenerateReport, scrollIntoView })
  },

  computeCanGenerateReport(messages: { isPending?: boolean }[]) {
    const valid = messages.filter((m) => !m.isPending)
    return valid.length >= 2
  },

  async loadDigitalList() {
    try {
      const res = await getDigitalPersonaList()
      const list = (res && (res as { data?: DigitalPersona[] }).data) || []
      this.setData({ digitalList: list })
    } catch (e) {
      printError('[chat] digital list', e)
      wx.showToast({ title: '加载形象失败', icon: 'none' })
    }
  },

  async loadAgentList() {
    try {
      const res = await getAgentPersonaList('Chat')
      const list = (res && (res as { data?: AgentPersona[] }).data) || []
      this.setData({ agentList: list })
    } catch (e) {
      printError('[chat] agent list', e)
      wx.showToast({ title: '加载风格失败', icon: 'none' })
    }
  },

  onPickDigital(e: WechatMiniprogram.TouchEvent) {
    const d = e.currentTarget.dataset as { id?: string; name?: string; photo?: string }
    this.setData({
      digitalSelected: d.id || '',
      digitalPickName: d.name || '',
      digitalPickPhoto: d.photo || '',
    })
  },

  onConfirmDigital() {
    const { digitalSelected, digitalPickName, digitalPickPhoto } = this.data
    if (!digitalSelected) return
    personaStore.setDigitalPersona(MODE, digitalSelected, digitalPickName || null, digitalPickPhoto || null)
    this.setData({ showDigitalModal: false })
  },

  onPickAgent(e: WechatMiniprogram.TouchEvent) {
    const d = e.currentTarget.dataset as { id?: string }
    this.setData({ agentSelected: d.id || '' })
  },

  onAgentBack() {
    this.setData({ showAgentModal: false })
  },

  async onConfirmAgent() {
    const { agentSelected } = this.data
    if (!agentSelected) return
    personaStore.setAgentPersonaId(MODE, agentSelected)
    this.setData({ showAgentModal: false })
    await this.enterChatText()
  },

  async onStartChat() {
    if (!personaStore.getSelectionByMode(MODE).digitalPersonaId) {
      wx.showToast({ title: '请先选择数字人形象', icon: 'none' })
      this.setData({ showDigitalModal: true })
      await this.loadDigitalList()
      return
    }
    const agentId = personaStore.getAgentPersonaId(MODE)
    if (agentId) {
      await this.enterChatText()
      return
    }
    this.setData({ showAgentModal: true, agentSelected: '' })
    await this.loadAgentList()
  },

  async enterChatText() {
    rootTabStore.hideTabs()
    this.setData({ chatMode: 'text' })
    const uid = userInfoStore.userInfo?.id || ''
    this.setData({ userId: uid })
    const self = this as unknown as ChatPageThis
    self.hasReportedChatDuration = false
    self.timerStartMs = Date.now()
    this.clearDurationTimer()
    self.durationTimer = setInterval(() => {
      const ms = Date.now() - self.timerStartMs
      if (!self.hasReportedChatDuration && ms > 5 * 60 * 1000) {
        self.hasReportedChatDuration = true
        reportCheckinEvent({ type: 'chat' }).catch(() => {})
      }
    }, 3000)
    self.engine?.resetConversation()
    await this.addWelcomeMessage()
  },

  clearDurationTimer() {
    const self = this as unknown as ChatPageThis
    if (self.durationTimer) {
      clearInterval(self.durationTimer)
      self.durationTimer = null
    }
  },

  async addWelcomeMessage() {
    const eng = (this as unknown as ChatPageThis).engine
    if (!eng) return
    try {
      const agentPersonaId = personaStore.getAgentPersonaId(MODE)
      if (!agentPersonaId) return
      const agentPersona = await getAgentPersonaById(agentPersonaId)
      const welcomeTemplate = agentPersona.welcomeMessage
      if (!welcomeTemplate) return
      const nameEn = personaStore.getDigitalPersonaNameEn(MODE) || ''
      if (!nameEn) return
      const welcomeMessage = welcomeTemplate.replace(/{NAME}/g, nameEn)
      eng.addAiMessage(welcomeMessage)
      this.flushMessages()
    } catch (e) {
      debugPrint('[chat] welcome', e)
    }
  },

  onInput(e: WechatMiniprogram.Input) {
    this.setData({ inputValue: e.detail.value })
  },

  async onSend() {
    await this.sendText(this.data.inputValue)
  },

  async onSendTap() {
    await this.sendText(this.data.inputValue)
  },

  async sendText(text: string) {
    const t = (text || '').trim()
    const eng = (this as unknown as ChatPageThis).engine
    if (!t || !eng) return
    const uid = this.data.userId
    if (!uid) {
      wx.showToast({ title: '用户未登录', icon: 'none' })
      return
    }
    this.setData({ inputValue: '' })
    eng.addUserMessage(t)
    this.flushMessages()
    const agentPersonaId = personaStore.getAgentPersonaId(MODE) || undefined
    try {
      await eng.callChatReply(t, uid, agentPersonaId, MODE)
    } catch (e) {
      printError('[chat] send', e)
      wx.showToast({ title: '发送失败', icon: 'none' })
    }
    this.flushMessages()
  },

  onBack() {
    if (!this.data.canGenerateReport) {
      this.resetIdle()
      return
    }
    wx.showModal({
      title: '结束对话？',
      content: '确认后将结束会话并生成情绪洞察报告。',
      confirmText: '确认',
      cancelText: '取消',
      success: (res) => {
        if (res.confirm) void this.generateReport()
      },
    })
  },

  async generateReport() {
    const eng = (this as unknown as ChatPageThis).engine
    if (!eng) return
    const chatList = eng.convertMessagesToChatList()
    if (chatList.length < 2) {
      wx.showToast({ title: '对话过短，无法生成报告', icon: 'none' })
      return
    }
    const uid = this.data.userId
    if (!uid) return
    this.setData({ isGeneratingReport: true })
    try {
      const self = this as unknown as ChatPageThis
      const agentPersonaId = personaStore.getAgentPersonaId(MODE) || undefined
      const durationInSeconds = Math.max(1, Math.round((Date.now() - self.timerStartMs) / 1000))
      const raw = await onceAssessReport({
        userId: uid,
        conversationId: eng.conversationId || '',
        withinConversation: true,
        chatList,
        durationInSeconds,
        agentPersonaId,
      })
      const reportResponse =
        (raw as { data?: OnceAssessReportResponse }).data ??
        (raw as unknown as OnceAssessReportResponse)
      eng.cleanup()
      this.setData({
        isGeneratingReport: false,
        reportPayload: reportResponse,
        showReportModal: true,
      })
    } catch (e) {
      printError('[chat] report', e)
      this.setData({ isGeneratingReport: false })
      wx.showToast({ title: '生成报告失败', icon: 'none' })
    }
  },

  onReportConfirm() {
    ;(this as unknown as ChatPageThis).engine?.resetConversation()
    this.clearDurationTimer()
    rootTabStore.showTabs()
    this.setData({
      showReportModal: false,
      reportPayload: null,
      chatMode: 'idle',
      messages: [],
      canGenerateReport: false,
    })
  },

  resetIdle() {
    const eng = (this as unknown as ChatPageThis).engine
    eng?.cleanup()
    this.clearDurationTimer()
    rootTabStore.showTabs()
    eng?.resetConversation()
    this.setData({
      chatMode: 'idle',
      messages: [],
      canGenerateReport: false,
    })
  },
})
