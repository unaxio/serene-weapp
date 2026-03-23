import type { OnceAssessReportResponse } from '../types/report'

export const REPORT_DETAIL_PAYLOAD_KEY = 'SERENE_REPORT_DETAIL_V1'
export const REPORT_FLOW_DONE_KEY = 'SERENE_REPORT_FLOW_DONE_V1'

export interface ReportDetailPayload {
  report: OnceAssessReportResponse
  from?: 'chat' | 'list'
}

export function readReportDetailPayload(): ReportDetailPayload | null {
  try {
    const raw = wx.getStorageSync(REPORT_DETAIL_PAYLOAD_KEY) as ReportDetailPayload | undefined
    if (!raw || !raw.report) return null
    return raw
  } catch {
    return null
  }
}

export function writeReportDetailPayload(payload: ReportDetailPayload) {
  wx.setStorageSync(REPORT_DETAIL_PAYLOAD_KEY, payload)
}

export function clearReportDetailPayload() {
  try {
    wx.removeStorageSync(REPORT_DETAIL_PAYLOAD_KEY)
  } catch {
    /* ignore */
  }
}
