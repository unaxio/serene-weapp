/** 次评估报告（与 vue3 chat-api OnceAssessReportResponse 对齐字段子集） */
export interface OnceAssessReportResponse {
  reportType?: string
  reportCount?: number
  durationInSeconds?: number
  emotionScore?: string
  keywords?: string
  keywordList?: string[]
  behaviorAdvice?: string | string[]
  cognitionAdvice?: string | string[]
  personalityType?: string
  summary?: string
  coreTraits?: string
  observableBehaviors?: string
  underlyingMotivations?: string
  distinctAdvantages?: string
  potentialBlindSpots?: string
  customSummaryList?: { title: string; content: string }[]
  reportTitle?: string
  reportSubtitle?: string
}

export interface ReportListItem {
  id?: string
  createTime?: string
  summary?: string
  emotionScore?: string
  keywords?: string[]
}
