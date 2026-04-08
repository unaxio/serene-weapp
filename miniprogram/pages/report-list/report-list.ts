import { getConversationReport } from '../../api/report'
import type { ConversationReportItem } from '../../api/report'
import type { OnceAssessReportResponse } from '../../types/report'
import { ensureSessionOnShow } from '../../utils/auth-guard'
import { writeReportDetailPayload } from '../../utils/report-storage'
import { defaultShareAppMessage } from '../../utils/default-share-app-message'

function formatDate(iso: string) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const y = d.getFullYear()
  const m = `${d.getMonth() + 1}`.padStart(2, '0')
  const day = `${d.getDate()}`.padStart(2, '0')
  const h = `${d.getHours()}`.padStart(2, '0')
  const min = `${d.getMinutes()}`.padStart(2, '0')
  return `${y}-${m}-${day} ${h}:${min}`
}

function itemToReport(item: ConversationReportItem): OnceAssessReportResponse {
  const r = item.result || {}
  return {
    ...r,
    emotionScore: r.emotionScore != null ? String(r.emotionScore) : undefined,
    reportTitle: '历史报告',
    reportSubtitle: formatDate(item.createdAt),
    summary: r.summary,
  } as OnceAssessReportResponse
}

Page({
  data: {
    items: [] as (ConversationReportItem & { summaryPreview: string; createdAt: string })[],
    page: 1,
    total: 0,
    pageSize: 10,
    loading: true,
    loadingMore: false,
    showModal: false,
    modalReport: null as OnceAssessReportResponse | null,
  },

  onShareAppMessage() {
    return defaultShareAppMessage()
  },

  onLoad() {
    ensureSessionOnShow().then((ok) => {
      if (ok) this.loadPage(1)
    })
  },

  async loadPage(nextPage: number) {
    const { pageSize, items } = this.data
    if (nextPage > 1) this.setData({ loadingMore: true })
    else this.setData({ loading: true })
    const { success, data } = await getConversationReport(nextPage, pageSize)
    if (!success || !data) {
      this.setData({ loading: false, loadingMore: false })
      return
    }
    const mapped = data.items.map((it) => {
      const summary = it.result?.summary || '暂无总结'
      const preview = summary.length > 80 ? `${summary.slice(0, 80)}…` : summary
      return {
        ...it,
        createdAt: formatDate(it.createdAt),
        summaryPreview: preview,
      }
    })
    const merged = nextPage === 1 ? mapped : [...items, ...mapped]
    this.setData({
      items: merged,
      page: nextPage,
      total: data.total,
      loading: false,
      loadingMore: false,
    })
  },

  onReachEnd() {
    const { page, total, pageSize, loadingMore, loading } = this.data
    if (loading || loadingMore) return
    if (page * pageSize >= total) return
    this.loadPage(page + 1)
  },

  openItem(e: WechatMiniprogram.TouchEvent) {
    const index = Number((e.currentTarget.dataset as { index?: string }).index)
    const item = this.data.items[index]
    if (!item) return
    writeReportDetailPayload({ report: itemToReport(item), from: 'list' })
    wx.navigateTo({ url: '/pages/report-detail/report-detail?from=list' })
  },
})
