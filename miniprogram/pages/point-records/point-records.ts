import { getPointRecords } from '../../api/points'
import type { PointRecordItem } from '../../api/points'
import { ensureSessionOnShow } from '../../utils/auth-guard'
import { pointReasonLabel } from '../../constants/point-reason'
import { defaultShareAppMessage } from '../../utils/default-share-app-message'

type Row = PointRecordItem & { reasonLabel: string; createdAtText: string }

const PAGE_SIZE = 10

function formatDate(iso: string): string {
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

function mapItems(items: PointRecordItem[]): Row[] {
  return items.map((it) => ({
    ...it,
    reasonLabel: pointReasonLabel(String(it.reason || '')),
    createdAtText: formatDate(it.createdAt),
  }))
}

Page({
  data: {
    items: [] as Row[],
    page: 1,
    total: 0,
    loading: true,
    loadingMore: false,
  },

  onShareAppMessage() {
    return defaultShareAppMessage()
  },

  onLoad() {
    ensureSessionOnShow().then((ok) => {
      if (ok) void this.loadPage(1, true)
    })
  },

  async loadPage(nextPage: number, reset: boolean) {
    const { loadingMore, items, total } = this.data
    if (nextPage > 1) {
      if (loadingMore) return
      if (items.length >= total && total > 0) return
    }

    if (nextPage === 1) {
      this.setData({ loading: true })
    } else {
      this.setData({ loadingMore: true })
    }

    const { success, data } = await getPointRecords(nextPage, PAGE_SIZE)
    if (!success || !data) {
      this.setData({ loading: false, loadingMore: false })
      if (nextPage === 1) {
        wx.showToast({ title: '加载失败', icon: 'none' })
      }
      return
    }

    const chunk = mapItems(data.items)
    const merged = reset || nextPage === 1 ? chunk : [...items, ...chunk]

    this.setData({
      items: merged,
      page: nextPage,
      total: data.total,
      loading: false,
      loadingMore: false,
    })
  },

  onReachEnd() {
    const { page, total, items, loading, loadingMore } = this.data
    if (loading || loadingMore) return
    if (items.length >= total) return
    void this.loadPage(page + 1, false)
  },
})
