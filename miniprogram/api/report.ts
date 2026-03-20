import request from '../utils/request'
import { printError } from '../utils/common'

export interface ConversationReportResult {
  reportType?: string
  emotionScore?: number
  keywords?: string
  summary?: string
  behaviorAdvice?: string
  cognitionAdvice?: string
  customSummaryList?: { title: string; content: string }[]
}

export interface ConversationReportItem {
  id: string
  result: ConversationReportResult
  createdAt: string
  conversationId?: string
}

export interface ConversationReportListData {
  items: ConversationReportItem[]
  total: number
  page: number
  pageSize: number
}

export async function getConversationReport(
  page: number,
  pageSize: number
): Promise<{ success: boolean; data?: ConversationReportListData }> {
  try {
    const res = await request.get<{ statusCode?: number; data: ConversationReportListData }>(
      `/conversation-report?page=${page}&pageSize=${pageSize}`
    )
    if (res.statusCode !== undefined && res.statusCode !== 200) {
      return { success: false }
    }
    return { success: true, data: res.data }
  } catch (error) {
    printError('[API] getConversationReport', error)
    return { success: false }
  }
}
