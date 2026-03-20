import { MessageType, type ChatItem, type ChatReplyRequest, type Message, type SSEEvent } from '../types/chat'
import { chatReplyStream } from '../api/chat'
import { getPersonaChannelByMode } from '../utils/channel'
import { debugPrint, printError } from '../utils/common'

export type ChatMessageView = {
  content: string
  type: 'user' | 'ai'
  timestamp: number
  isPending?: boolean
  isStopped?: boolean
}

function toView(m: Message): ChatMessageView {
  return {
    content: m.content,
    type: m.type === MessageType.user ? 'user' : 'ai',
    timestamp: m.timestamp,
    isPending: m.isPending,
    isStopped: m.isStopped,
  }
}

export class ChatEngine {
  messages: Message[] = []
  conversationId: string | null = null
  pendingAiMessageIndex: number | null = null
  isThinking = false
  isWaiting = false
  private thinkingTimer: ReturnType<typeof setInterval> | null = null
  private thinkingDotCount = 1
  private sseAbortFn: (() => void) | null = null
  private readonly onFlush: () => void

  constructor(onFlush: () => void) {
    this.onFlush = onFlush
  }

  private flush() {
    this.onFlush()
  }

  getMessagesForView(): ChatMessageView[] {
    return this.messages.map(toView)
  }

  isThinkingPattern(content: string): boolean {
    return content.length === 0 || content.split('').every((c) => c === '.')
  }

  addUserMessage(content: string) {
    this.messages.push({
      content,
      type: MessageType.user,
      timestamp: Date.now(),
      isPending: false,
    })
    this.flush()
  }

  addAiMessage(content: string) {
    this.messages.push({
      content,
      type: MessageType.ai,
      timestamp: Date.now(),
      isPending: false,
    })
    this.flush()
  }

  convertUserMessagesToChatList(): ChatItem[] {
    const valid = this.messages.filter((m) => !m.isPending && !m.isStopped && m.type === MessageType.user)
    return valid.map((m) => ({ role: 'user' as const, content: m.content }))
  }

  convertMessagesToChatList(): ChatItem[] {
    const valid = this.messages.filter((m) => !m.isPending && !m.isStopped)
    let start = 0
    if (valid.length > 0 && valid[0].type === MessageType.ai) start = 1
    const chatList: ChatItem[] = []
    for (let i = start; i < valid.length; i++) {
      const msg = valid[i]
      chatList.push({
        role: msg.type === MessageType.user ? 'user' : 'assistant',
        content: msg.content,
      })
    }
    return chatList
  }

  private settlePendingMessage() {
    if (this.thinkingTimer) {
      clearInterval(this.thinkingTimer)
      this.thinkingTimer = null
    }
    this.isThinking = false
    this.isWaiting = false
    if (
      this.pendingAiMessageIndex !== null &&
      this.pendingAiMessageIndex < this.messages.length &&
      this.messages[this.pendingAiMessageIndex].isPending &&
      this.messages[this.pendingAiMessageIndex].type === MessageType.ai
    ) {
      const pendingMessage = this.messages[this.pendingAiMessageIndex]
      let finalContent: string
      if (this.isThinkingPattern(pendingMessage.content)) {
        const dotCount = Math.max(1, Math.min(3, pendingMessage.content.length))
        finalContent = '.'.repeat(dotCount)
      } else {
        finalContent = pendingMessage.content
      }
      const stoppedIndex = this.pendingAiMessageIndex
      this.pendingAiMessageIndex = null
      this.messages[stoppedIndex] = {
        ...pendingMessage,
        content: finalContent,
        isPending: false,
        isStopped: true,
        timestamp: Date.now(),
      }
    }
    this.flush()
  }

  private createPendingAiMessage() {
    if (this.thinkingTimer) {
      clearInterval(this.thinkingTimer)
      this.thinkingTimer = null
    }
    if (
      this.pendingAiMessageIndex !== null &&
      this.pendingAiMessageIndex < this.messages.length &&
      this.messages[this.pendingAiMessageIndex].isPending &&
      this.messages[this.pendingAiMessageIndex].type === MessageType.ai
    ) {
      this.startThinkingAnimation()
      return
    }
    this.thinkingDotCount = 1
    this.messages.push({
      content: '.',
      type: MessageType.ai,
      timestamp: Date.now(),
      isPending: true,
    })
    this.pendingAiMessageIndex = this.messages.length - 1
    this.isWaiting = true
    this.startThinkingAnimation()
    this.flush()
  }

  private startThinkingAnimation() {
    if (this.thinkingTimer) {
      clearInterval(this.thinkingTimer)
      this.thinkingTimer = null
    }
    if (
      this.pendingAiMessageIndex === null ||
      this.pendingAiMessageIndex >= this.messages.length ||
      !this.messages[this.pendingAiMessageIndex].isPending ||
      this.messages[this.pendingAiMessageIndex].type !== MessageType.ai
    ) {
      return
    }
    this.thinkingTimer = setInterval(() => {
      if (
        this.pendingAiMessageIndex === null ||
        this.pendingAiMessageIndex >= this.messages.length ||
        !this.messages[this.pendingAiMessageIndex].isPending ||
        this.messages[this.pendingAiMessageIndex].type !== MessageType.ai
      ) {
        if (this.thinkingTimer) clearInterval(this.thinkingTimer)
        this.thinkingTimer = null
        return
      }
      const currentContent = this.messages[this.pendingAiMessageIndex].content
      if (!this.isThinkingPattern(currentContent)) {
        if (this.thinkingTimer) clearInterval(this.thinkingTimer)
        this.thinkingTimer = null
        return
      }
      this.thinkingDotCount = (this.thinkingDotCount % 3) + 1
      const dots = '.'.repeat(this.thinkingDotCount)
      const idx = this.pendingAiMessageIndex
      this.messages[idx] = { ...this.messages[idx], content: dots }
      this.flush()
    }, 500)
  }

  private updatePendingAiMessage(answer: string) {
    if (
      this.pendingAiMessageIndex !== null &&
      this.pendingAiMessageIndex < this.messages.length &&
      this.messages[this.pendingAiMessageIndex].isPending &&
      this.messages[this.pendingAiMessageIndex].type === MessageType.ai
    ) {
      const currentContent = this.messages[this.pendingAiMessageIndex].content
      let newContent: string
      if (this.isThinkingPattern(currentContent)) {
        if (this.thinkingTimer) {
          clearInterval(this.thinkingTimer)
          this.thinkingTimer = null
        }
        newContent = answer
        if (!this.isThinkingPattern(answer)) this.isWaiting = false
      } else {
        newContent = currentContent + answer
        this.isWaiting = false
      }
      const idx = this.pendingAiMessageIndex
      this.messages[idx] = { ...this.messages[idx], content: newContent }
    } else {
      this.createPendingAiMessage()
      if (
        this.pendingAiMessageIndex !== null &&
        this.pendingAiMessageIndex < this.messages.length
      ) {
        if (this.thinkingTimer) {
          clearInterval(this.thinkingTimer)
          this.thinkingTimer = null
        }
        if (!this.isThinkingPattern(answer)) this.isWaiting = false
        const idx = this.pendingAiMessageIndex
        this.messages[idx] = { ...this.messages[idx], content: answer }
      }
    }
    this.flush()
  }

  private confirmPendingAiMessage(expectedIndex?: number | null) {
    if (expectedIndex !== undefined && expectedIndex !== null) {
      if (this.pendingAiMessageIndex !== expectedIndex) return
    }
    if (this.thinkingTimer) {
      clearInterval(this.thinkingTimer)
      this.thinkingTimer = null
    }
    if (
      this.pendingAiMessageIndex !== null &&
      this.pendingAiMessageIndex < this.messages.length &&
      this.messages[this.pendingAiMessageIndex].isPending &&
      this.messages[this.pendingAiMessageIndex].type === MessageType.ai
    ) {
      const idx = this.pendingAiMessageIndex
      this.messages[idx] = {
        ...this.messages[idx],
        isPending: false,
        timestamp: Date.now(),
      }
      this.pendingAiMessageIndex = null
    }
    this.flush()
  }

  private containsChinese(text: string): boolean {
    return /[\u4e00-\u9fff]/.test(text)
  }

  private isShortEnglishWord(text: string): boolean {
    const trimmed = text.trim().toLowerCase()
    return ['hi', 'ok', 'yes', 'no', 'bye', 'thx', 'thanks'].includes(trimmed)
  }

  private isValidMessage(content: string): boolean {
    const trimmed = content.trim()
    if (trimmed.length === 1 && this.containsChinese(trimmed)) return true
    if (trimmed.length === 1) return false
    if (this.isShortEnglishWord(trimmed)) return false
    if (/^\.*$/.test(trimmed)) return false
    return true
  }

  private determineLang(textValue: string): string | undefined {
    const hasChinese = this.containsChinese(textValue)
    if (textValue.length === 1 && hasChinese) return 'zh'
    const isShortEnglish = textValue.length === 1 && !hasChinese
    const isShortWord = !hasChinese && this.isShortEnglishWord(textValue)
    if (isShortEnglish || isShortWord) {
      for (let i = this.messages.length - 2; i >= 0; i--) {
        const message = this.messages[i]
        if (this.isValidMessage(message.content)) {
          return this.containsChinese(message.content) ? 'zh' : 'en'
        }
      }
    }
    return hasChinese ? 'zh' : 'en'
  }

  private processAnswer(answer: string): string | null {
    let contentToUpdate: string | null = null
    if (answer.includes('<think>')) {
      this.isThinking = true
      const startTagIndex = answer.indexOf('<think>')
      if (startTagIndex > 0) {
        const before = answer.substring(0, startTagIndex)
        if (before.length > 0) contentToUpdate = before
      }
    }
    if (answer.includes('</think>')) {
      this.isThinking = false
      this.isWaiting = false
      const endTagIndex = answer.indexOf('</think>')
      if (endTagIndex !== -1) {
        const after = answer.substring(endTagIndex + '</think>'.length)
        if (after.length > 0) contentToUpdate = (contentToUpdate || '') + after
      }
    }
    if (!this.isThinking) {
      if (contentToUpdate && contentToUpdate.length > 0) return contentToUpdate
      let filtered = answer
      const startTagIndex = filtered.indexOf('<think>')
      if (startTagIndex !== -1) {
        const endTagIndex = filtered.indexOf('</think>', startTagIndex)
        if (endTagIndex !== -1) {
          filtered =
            filtered.substring(0, startTagIndex) +
            filtered.substring(endTagIndex + '</think>'.length)
        } else {
          filtered = filtered.substring(0, startTagIndex)
        }
      }
      if (filtered.length > 0) return filtered
    }
    return null
  }

  callChatReply(textValue: string, userId: string, agentPersonaId?: string, mode?: string): Promise<boolean> {
    debugPrint('[ChatEngine] callChatReply', textValue.substring(0, 40))
    this.settlePendingMessage()
    if (this.sseAbortFn) {
      this.sseAbortFn()
      this.sseAbortFn = null
    }
    this.isThinking = false
    this.isWaiting = false
    this.createPendingAiMessage()
    const currentPendingIndex = this.pendingAiMessageIndex
    const currentConversationId = this.conversationId
    const lang = this.determineLang(textValue)
    const personaChannel = mode ? getPersonaChannelByMode(mode) : undefined

    const req: ChatReplyRequest = {
      userId,
      textValue,
      agentPersonaId,
      conversationId: this.conversationId,
      lang,
      personaChannel,
      chatList: this.convertUserMessagesToChatList(),
    }

    let resolver: ((v: boolean) => void) | null = null
    let rejecter: ((e?: unknown) => void) | null = null

    this.sseAbortFn = chatReplyStream(
      req,
      (eventData: SSEEvent) => {
        if (this.conversationId === null && currentConversationId !== null) return
        if (this.pendingAiMessageIndex !== currentPendingIndex) return

        const event = eventData.event
        if (event === 'workflow_started') {
          if (this.conversationId === null && currentConversationId !== null) return
          const convId = eventData.conversation_id as string | undefined
          if (convId && convId.length > 0) {
            this.conversationId = convId
            this.flush()
          }
        }
        if (event === 'message') {
          if (this.conversationId === null && currentConversationId !== null) return
          const answer = eventData.answer as string | undefined
          if (answer && answer.length > 0) {
            const processed = this.processAnswer(answer)
            if (processed && processed.length > 0) this.updatePendingAiMessage(processed)
          }
        } else if (event === 'message_end') {
          if (this.conversationId === null && currentConversationId !== null) return
          if (this.pendingAiMessageIndex !== currentPendingIndex) return
          this.confirmPendingAiMessage(currentPendingIndex)
        }
      },
      (error) => {
        printError('[ChatEngine] SSE error', error)
        rejecter?.(error)
        if (this.pendingAiMessageIndex === currentPendingIndex) {
          this.confirmPendingAiMessage(currentPendingIndex)
        }
      },
      () => {
        resolver?.(true)
        if (this.pendingAiMessageIndex === currentPendingIndex) {
          this.confirmPendingAiMessage(currentPendingIndex)
        }
      }
    )

    return new Promise((resolve, reject) => {
      resolver = resolve
      rejecter = reject
    })
  }

  resetConversation() {
    this.cleanup()
    this.messages = []
    this.conversationId = null
    this.pendingAiMessageIndex = null
    this.isThinking = false
    this.isWaiting = false
    this.flush()
  }

  cleanup() {
    if (this.thinkingTimer) {
      clearInterval(this.thinkingTimer)
      this.thinkingTimer = null
    }
    if (this.sseAbortFn) {
      this.sseAbortFn()
      this.sseAbortFn = null
    }
  }
}
