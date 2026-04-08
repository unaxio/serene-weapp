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
import { openVipGuardPromise } from '../../utils/vip-guard'
import type { AgentPersona } from '../../types/persona'

type AgentPersonaRow = AgentPersona & { _iconUrl?: string }
import type { OnceAssessReportResponse } from '../../types/report'
import { writeReportDetailPayload, REPORT_FLOW_DONE_KEY } from '../../utils/report-storage'
import { defaultShareAppMessage } from '../../utils/default-share-app-message'
import type { ChatMessageView } from '../../services/chat-engine'

const MODE = 'Chat'

/** 与 vue3-src/views/ChatPage.vue dialogHeight 计算一致 */
const DIALOG_DIGITAL_RESERVE_PX = 294
const DIALOG_BOTTOM_SPACING_PX = 20
const DIALOG_EXTRA_SPACING_PX = 40
/** 与 ChatDialog.vue .expanded-content 默认 280px 一致，避免消息少时框体缩成一条气泡高 */
const DIALOG_MIN_PX = 280
/** 与 chat.wxss 中 .ai-tip--overlay 高度、.chat-dialog-outer 的 bottom 一致（rpx） */
const DIALOG_BOTTOM_GAP_RPX = 60
/** 消息框底距中间区底再多留一点像素，避免贴死 */
const DIALOG_BOTTOM_EXTRA_PX = 6
/** 含 1 条欢迎语 + 3 轮用户/助手各 3 条，非 pending 消息 ≥7 后可结束对话并生成报告 */
const MIN_VIEW_MESSAGES_FOR_REPORT = 7
/** 键盘/布局上移结束后，再等一帧防抖再滚到底，避免消息框变矮后仍停在旧滚动位置 */
const SCROLL_AFTER_LAYOUT_DEBOUNCE_MS = 280

function getWindowWidthPx(): number {
  try {
    if (typeof wx.getWindowInfo === 'function') {
      const w = wx.getWindowInfo().windowWidth
      if (typeof w === 'number' && w > 0) return w
    }
  } catch {
    /* ignore */
  }
  try {
    const w = wx.getSystemInfoSync().windowWidth
    if (typeof w === 'number' && w > 0) return w
  } catch {
    /* ignore */
  }
  return 375
}

function rpxToPx(rpx: number): number {
  return (rpx * getWindowWidthPx()) / 750
}

function getSafeBottomPx(): number {
  try {
    if (typeof wx.getWindowInfo === 'function') {
      const w = wx.getWindowInfo() as WechatMiniprogram.SystemInfo & {
        safeAreaInsets?: { bottom?: number }
      }
      const b = w.safeAreaInsets?.bottom
      if (typeof b === 'number' && b >= 0) return b
    }
  } catch {
    /* ignore */
  }
  const s = wx.getSystemInfoSync() as WechatMiniprogram.SystemInfo & {
    safeAreaInsets?: { bottom?: number }
  }
  const sb = s.safeAreaInsets?.bottom
  if (typeof sb === 'number' && sb >= 0) return sb
  const sh = s.screenHeight ?? 0
  const sab = s.safeArea?.bottom
  if (typeof sab === 'number' && sh > 0) return Math.max(0, sh - sab)
  return 0
}

/** 与 wx 原 footer 的 24rpx + safe-bottom 一致，再加键盘高度 */
function computeFooterPaddingBottomPx(keyboardHeightPx: number): number {
  return rpxToPx(24) + getSafeBottomPx() + Math.max(0, keyboardHeightPx)
}

function getWindowHeightPx(): number {
  try {
    if (typeof wx.getWindowInfo === 'function') {
      const h = wx.getWindowInfo().windowHeight
      if (typeof h === 'number' && h > 0) return h
    }
  } catch {
    /* ignore */
  }
  try {
    const h = wx.getSystemInfoSync().windowHeight
    if (typeof h === 'number' && h > 0) return h
  } catch {
    /* ignore */
  }
  return 667
}

/**
 * 真机布局（安全区、rpx）组合复杂，不在 JS 里手搓 header/footer。
 * 测量前用屏高比例粗估中间区，避免首帧过矮；随后以 .middle-section--text 实测高度一次校正。
 */
function dialogHeightBeforeMeasurePx(): number {
  const wh = getWindowHeightPx()
  const guessedMiddle = Math.max(220, Math.round(wh * 0.62))
  return computeDialogHeightPx(guessedMiddle, wh)
}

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
  /** 本轮对话是否已上报过 checkin-event（满 5 分钟或满 3 条用户消息，只触发一次） */
  hasReportedChatCheckin: boolean
  /** 本轮对话用户已发送消息条数（不含欢迎语），重新进聊愈会清零 */
  userMessageCountThisSession: number
  /** 无键盘时消息框高度：以 DOM 实测为准，供后续键盘联动 */
  _baseDialogHeightPx?: number
  _scrollAfterLayoutTimer?: ReturnType<typeof setTimeout> | null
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
    /** 软键盘高度（px），来自 bindkeyboardheightchange */
    keyboardHeightPx: 0,
    /** 与 wxss 24rpx + 安全区 + 键盘 一致，单位 px */
    footerPaddingBottomPx: 0,
    digitalPortraitUrl: '/assets/images/portrait.png',
    showPhoneBindSheet: false,
    phoneBindRestoreOfflineOnly: false,
  },

  onShareAppMessage() {
    return defaultShareAppMessage()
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
    self.hasReportedChatCheckin = false
    self.userMessageCountThisSession = 0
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
        this.queueSyncDialogToMiddle()
      }
    })
  },

  onUnload() {
    const self = this as unknown as ChatPageThis
    if (self._scrollAfterLayoutTimer) {
      clearTimeout(self._scrollAfterLayoutTimer)
      self._scrollAfterLayoutTimer = null
    }
    self.engine?.cleanup()
    this.clearDurationTimer()
  },

  /** 键盘引起上移、消息框变矮后，防抖滚到底部 */
  scheduleScrollMessagesAfterLayout() {
    const self = this as unknown as ChatPageThis
    if (self._scrollAfterLayoutTimer) {
      clearTimeout(self._scrollAfterLayoutTimer)
    }
    self._scrollAfterLayoutTimer = setTimeout(() => {
      self._scrollAfterLayoutTimer = null
      this.flushScrollMessagesToBottom()
    }, SCROLL_AFTER_LAYOUT_DEBOUNCE_MS)
  },

  /** 先清空 scroll-into-view 再指向末条，确保高度变化后仍能触发滚动 */
  flushScrollMessagesToBottom() {
    if (this.data.chatMode !== 'text') return
    const n = this.data.messages.length
    if (n <= 0) return
    const id = `m${n - 1}`
    this.setData({ scrollIntoView: '' }, () => {
      wx.nextTick(() => {
        if (this.data.chatMode !== 'text') return
        this.setData({ scrollIntoView: id })
      })
    })
  },

  /**
   * 根据当前 .middle-section--text 实测高度算消息框高度，并限制不超过中间区剩余空间（底栏 60rpx + AI 提示条），避免顶穿 header 以上区域。
   * 无键盘时会写入 _baseDialogHeightPx，收起键盘后可恢复参考。
   */
  syncDialogHeightToMeasuredMiddle() {
    if (this.data.chatMode !== 'text') return
    const windowHeight = getWindowHeightPx()
    const kb = this.data.keyboardHeightPx
    wx.createSelectorQuery()
      .in(this)
      .select('.middle-section--text')
      .boundingClientRect((rect) => {
        if (!rect || typeof rect.height !== 'number' || rect.height <= 0) return
        const midH = rect.height
        const bottomReserve = rpxToPx(DIALOG_BOTTOM_GAP_RPX) + DIALOG_BOTTOM_EXTRA_PX
        const maxByMiddle = Math.max(0, midH - bottomReserve)
        const raw = computeDialogHeightPx(midH, windowHeight)
        let dialogH = Math.min(Math.max(DIALOG_MIN_PX, raw), maxByMiddle)
        dialogH = Math.min(Math.max(80, dialogH), maxByMiddle)
        const self = this as unknown as ChatPageThis
        if (kb <= 0) {
          self._baseDialogHeightPx = dialogH
        }
        if (dialogH !== this.data.dialogHeightPx) {
          this.setData({ dialogHeightPx: dialogH })
        }
      })
      .exec()
  },

  queueSyncDialogToMiddle() {
    wx.nextTick(() => {
      this.syncDialogHeightToMeasuredMiddle()
    })
    setTimeout(() => this.syncDialogHeightToMeasuredMiddle(), 48)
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
    return valid.length >= MIN_VIEW_MESSAGES_FOR_REPORT
  },

  onSheetTouchMove() {
    /* 阻止蒙层滑动穿透底层页面 */
  },

  async loadAgentList() {
    this.setData({ agentListLoading: true, agentListError: '' })
    try {
      const res = await getAgentPersonaList()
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
    const vipOk = await openVipGuardPromise({
      content: '使用聊愈需开通会员，请先兑换会员码。',
    })
    if (!vipOk) return
    applyDefaultDigitalPersonaForChat()
    this.syncDigitalPortraitUrl()
    this.setData({ showAgentModal: true, agentSelected: '' })
    await this.loadAgentList()
  },

  async enterChatText() {
    rootTabStore.hideTabs()
    const self = this as unknown as ChatPageThis
    const dialogH = dialogHeightBeforeMeasurePx()
    const footerPad = computeFooterPaddingBottomPx(0)
    this.setData({
      chatMode: 'text',
      inputValue: '',
      canSend: false,
      dialogHeightPx: dialogH,
      keyboardHeightPx: 0,
      footerPaddingBottomPx: footerPad,
    })
    this.queueSyncDialogToMiddle()
    const uid = userInfoStore.userInfo?.id || ''
    this.setData({ userId: uid })
    self.hasReportedChatCheckin = false
    self.userMessageCountThisSession = 0
    self.timerStartMs = Date.now()
    this.clearDurationTimer()
    self.durationTimer = setInterval(() => {
      const ms = Date.now() - self.timerStartMs
      if (ms > 5 * 60 * 1000) {
        this.tryReportChatCheckinOnce()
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

  /** 同一轮对话只上报一次：满 5 分钟或累计 3 次成功发出并得到回复的用户消息，先到先触发 */
  tryReportChatCheckinOnce() {
    const self = this as unknown as ChatPageThis
    if (self.hasReportedChatCheckin) return
    self.hasReportedChatCheckin = true
    reportCheckinEvent({ type: 'chat' }).catch(() => {})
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

  onFooterInputKeyboardHeightChange(
    e: WechatMiniprogram.TouchEvent & { detail?: { height?: number } }
  ) {
    const h = typeof e.detail?.height === 'number' ? e.detail.height : 0
    const footerPad = computeFooterPaddingBottomPx(h)
    this.setData({ keyboardHeightPx: h, footerPaddingBottomPx: footerPad })
    this.queueSyncDialogToMiddle()
    this.scheduleScrollMessagesAfterLayout()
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
    const self = this as unknown as ChatPageThis
    const agentPersonaId = personaStore.getAgentPersonaId(MODE) || undefined
    try {
      await eng.callChatReply(t, uid, agentPersonaId)
      self.userMessageCountThisSession += 1
      if (self.userMessageCountThisSession >= 3) {
        this.tryReportChatCheckinOnce()
      }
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
    if (!this.computeCanGenerateReport(eng.getMessagesForView())) {
      wx.showToast({ title: '请至少完成 3 轮对话后再生成报告', icon: 'none' })
      return
    }
    const chatList = eng.convertMessagesToChatList()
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
      keyboardHeightPx: 0,
      footerPaddingBottomPx: 0,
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
      keyboardHeightPx: 0,
      footerPaddingBottomPx: 0,
    })
  },
})
