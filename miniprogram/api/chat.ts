import request from '../utils/request'
import { createSSEConnection, type SSEEvent } from '../utils/sse-wx'
import type { ChatReplyRequest } from '../types/chat'
import type { OnceAssessReportResponse } from '../types/report'

export function chatReplyStream(
  body: ChatReplyRequest,
  onEvent: (event: SSEEvent) => void,
  onError?: (error: Error) => void,
  onDone?: () => void
): () => void {
  return createSSEConnection('/assistant/chat', body, onEvent, onError, onDone)
}

export interface OnceAssessReportRequest {
  userId: string
  conversationId: string
  withinConversation: boolean
  chatList: { role: 'assistant' | 'user'; content: string }[]
  durationInSeconds: number
  agentPersonaId?: string
}

export function onceAssessReport(
  data: OnceAssessReportRequest
): Promise<{ data?: OnceAssessReportResponse } & Record<string, unknown>> {
  return request.post('/assistant/report', data, { timeout: 300000 })
}

export interface ChatHistoryResponse {
  hasMore: boolean
  nextId: string | null
  history: { role: 'user' | 'assistant'; content: string; createdAt: number }[]
}

export function getChatHistory(
  conversationId: string,
  limit = 20,
  firstId?: string
): Promise<ChatHistoryResponse> {
  const params: Record<string, string | number> = { conversationId, limit }
  if (firstId) params.firstId = firstId
  return request.get<ChatHistoryResponse>('/assistant/history', { params })
}
