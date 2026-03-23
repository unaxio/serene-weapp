import { ChatEngine } from '../../services/chat-engine'
import { userInfoStore } from '../../stores/userinfo'
import { personaStore } from '../../stores/persona'
import { rootTabStore } from '../../stores/rootTab'
import { ensureSessionOnShow } from '../../utils/auth-guard'
import { getAgentPersonaList, getAgentPersonaById } from '../../api/persona'
import { getImageUrl } from '../../utils/resource'
import { applyDefaultDigitalPersonaForChat } from '../../constants/default-digital-persona'
import { onceAssessReport } from '../../api/chat'
import { reportCheckinEvent } from '../../api/task'
import { debugPrint, printError } from '../../utils/common'
import { isRestoreOfflineLoginOnly, openPhoneGuardPromise } from '../../utils/phone-guard'
import type { AgentPersona } from '../../types/persona'

type AgentPersonaRow = AgentPersona & { _iconUrl?: string }
import type { OnceAssessReportResponse } from '../../types/report'
import { writeReportDetailPayload, REPORT_FLOW_DONE_KEY } from '../../utils/report-storage'
import type { ChatMessageView } from '../../services/chat-engine'

const MODE = 'Chat'

/** 与 vue3-src/views/ChatPage.vue dialogHeight 计算一致 */
const DIALOG_DIGITAL_RESERVE_PX = 294
const DIALOG_BOTTOM_SPACING_PX = 20
const DIALOG_EXTRA_SPACING_PX = 40
/** 与 ChatDialog.vue .expanded-content 默认 280px 一致，避免消息少时框体缩成一条气泡高 */
const DIALOG_MIN_PX = 280

function computeDialogHeightPx(middleSectionHeight: number, windowHeight: number): number {
  const wh = Number.isFinite(windowHeight) && windowHeight > 0 ? windowHeight : 667
  const fallback = Math.max(DIALOG_MIN_PX, Math.round(wh * 0.52))
  if (!Number.isFinite(middleSectionHeight) || middleSectionHeight <= 0) return fallback
  const byHuman =
    middleSectionHeight -
    DIALOG_DIGITAL_RESERVE_PX -
    DIALOG_BOTTOM_SPACING_PX -
    DIALOG_EXTRA_SPACING_PX
  const byPct = middleSectionHeight * 0.7
  return Math.max(DIALOG_MIN_PX, Math.round(Math.max(byHuman, byPct)))
}

type ChatPageThis = WechatMiniprogram.Page.Instance<
  WechatMiniprogram.IAnyObject,
  WechatMiniprogram.IAnyObject
> & {
  engine: ChatEngine
  durationTimer: ReturnType<typeof setInterval> | null
  timerStartMs: number
  hasReportedChatDuration: boolean
  _layoutTimer?: ReturnType<typeof setTimeout> | null
  _winResizeHandler?: () => void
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
    showAgentModal: false,
    agentList: [] as AgentPersonaRow[],
    agentListLoading: false,
    agentListError: '',
    agentSelected: '',
    isGeneratingReport: false,
    canGenerateReport: false,
    scrollIntoView: '',
    canSend: false,
    dialogHeightPx: 280,
    digitalPortraitUrl: '/assets/images/portrait.png',
    showPhoneBindSheet: false,
    phoneBindRestoreOfflineOnly: false,
  },

  syncDigitalPortraitUrl() {
    const photo = personaStore.getSelectionByMode(MODE).digitalPersonaPhoto
    this.setData({
      digitalPortraitUrl: photo ? getImageUrl(photo) : '/assets/images/portrait.png',
    })
  },

  onLoad() {
    applyDefaultDigitalPersonaForChat()
    this.syncDigitalPortraitUrl()
    const self = this as unknown as ChatPageThis
    self.engine = new ChatEngine(() => this.flushMessages())
    self.durationTimer = null
    self.timerStartMs = 0
    self.hasReportedChatDuration = false
    self._layoutTimer = null
    self._winResizeHandler = () => {
      this.scheduleUpdateTextLayout()
    }
    wx.onWindowResize(self._winResizeHandler)
  },

  onReady() {
    this.scheduleUpdateTextLayout()
  },

  onShow() {
    try {
      if (wx.getStorageSync(REPORT_FLOW_DONE_KEY)) {
        wx.removeStorageSync(REPORT_FLOW_DONE_KEY)
        this.finishReportAfterView()
      }
    } catch {
      /* ignore */
    }
    ensureSessionOnShow().then((ok) => {
      if (!ok) return
      const uid = userInfoStore.userInfo?.id || ''
      this.setData({ userId: uid })
      if (this.data.chatMode === 'text') {
        this.scheduleUpdateTextLayout()
        setTimeout(() => this.scheduleUpdateTextLayout(), 200)
      }
    })
  },

  onUnload() {
    const self = this as unknown as ChatPageThis
    if (self._layoutTimer) {
      clearTimeout(self._layoutTimer)
      self._layoutTimer = null
    }
    if (self._winResizeHandler) {
      wx.offWindowResize(self._winResizeHandler)
      self._winResizeHandler = undefined
    }
    self.engine?.cleanup()
    this.clearDurationTimer()
  },

  scheduleUpdateTextLayout() {
    const self = this as unknown as ChatPageThis
    if (self._layoutTimer) clearTimeout(self._layoutTimer)
    self._layoutTimer = setTimeout(() => {
      self._layoutTimer = null
      this.updateTextLayout()
    }, 48)
  },

  updateTextLayout() {
    if (this.data.chatMode !== 'text') return
    const win = typeof wx.getWindowInfo === 'function' ? wx.getWindowInfo() : wx.getSystemInfoSync()
    const windowHeight = win.windowHeight ?? 667
    wx.createSelectorQuery()
      .select('.middle-section--text')
      .boundingClientRect((rect) => {
        const mh = rect && typeof rect.height === 'number' && rect.height > 0 ? rect.height : 0
        const h = computeDialogHeightPx(mh, windowHeight)
        if (h !== this.data.dialogHeightPx) {
          this.setData({ dialogHeightPx: h })
        }
      })
      .exec()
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

  onSheetTouchMove() {
    /* 阻止蒙层滑动穿透底层页面 */
  },

  async loadAgentList() {
    this.setData({ agentListLoading: true, agentListError: '' })
    try {
      const res = await getAgentPersonaList('Chat')
      const raw = (res && (res as { data?: AgentPersona[] }).data) || []
      const list: AgentPersonaRow[] = raw.map((p) => ({
        ...p,
        _iconUrl: p.icon ? getImageUrl(p.icon) : '',
      }))
      let sel = personaStore.getAgentPersonaId(MODE) || ''
      if (sel && !list.some((x) => x.id === sel)) sel = ''
      if (!sel && list.length > 0) sel = list[0].id
      this.setData({
        agentList: list,
        agentSelected: sel,
        agentListLoading: false,
        agentListError: '',
      })
    } catch (e) {
      printError('[chat] agent list', e)
      this.setData({
        agentList: [],
        agentListLoading: false,
        agentListError: '加载失败，请重试',
      })
    }
  },

  onRetryAgentList() {
    void this.loadAgentList()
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

  onPhoneBindSheetClose() {
    this.setData({ showPhoneBindSheet: false, phoneBindRestoreOfflineOnly: false })
  },

  onPhoneBindSheetBound() {
    this.setData({ showPhoneBindSheet: false, phoneBindRestoreOfflineOnly: false })
  },

  async onStartChat() {
    const ok = await openPhoneGuardPromise(
      () =>
        this.setData({
          showPhoneBindSheet: true,
          phoneBindRestoreOfflineOnly: isRestoreOfflineLoginOnly(),
        }),
      () => this.setData({ showPhoneBindSheet: false, phoneBindRestoreOfflineOnly: false })
    )
    if (!ok) return
    applyDefaultDigitalPersonaForChat()
    this.syncDigitalPortraitUrl()
    this.setData({ showAgentModal: true, agentSelected: '' })
    await this.loadAgentList()
  },

  async enterChatText() {
    rootTabStore.hideTabs()
    this.setData({ chatMode: 'text', inputValue: '', canSend: false })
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
    this.scheduleUpdateTextLayout()
    setTimeout(() => this.scheduleUpdateTextLayout(), 120)
    setTimeout(() => this.scheduleUpdateTextLayout(), 360)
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
    const v = e.detail.value
    this.setData({
      inputValue: v,
      canSend: v.trim().length > 0,
    })
  },

  async onSend() {
    await this.sendText(this.data.inputValue)
  },

  async onSendTap() {
    if (!this.data.canSend) return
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
    this.setData({ inputValue: '', canSend: false })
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
      content: '点击「确认」将结束本次对话并生成您的评估报告。',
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
      const reportResponse = (raw as { data?: OnceAssessReportResponse }).data ?? raw
      eng.cleanup()
      this.setData({ isGeneratingReport: false })
      writeReportDetailPayload({ report: reportResponse as OnceAssessReportResponse, from: 'chat' })
      wx.navigateTo({ url: '/pages/report-detail/report-detail?from=chat' })
    } catch (e) {
      printError('[chat] report', e)
      this.setData({ isGeneratingReport: false })
      wx.showToast({ title: '生成报告失败', icon: 'none' })
    }
  },

  finishReportAfterView() {
    ;(this as unknown as ChatPageThis).engine?.resetConversation()
    this.clearDurationTimer()
    rootTabStore.showTabs()
    this.setData({
      chatMode: 'idle',
      messages: [],
      canGenerateReport: false,
      inputValue: '',
      canSend: false,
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
      inputValue: '',
      canSend: false,
    })
  },
})
