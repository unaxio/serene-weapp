import type { OnceAssessReportResponse } from '../../types/report'
import { userInfoStore } from '../../stores/userinfo'
import { REPORT_UI } from '../../constants/report-ui'
import { getKeywordListFromString } from '../../utils/report-keywords'
import { buildSimpleWordCloud, type WordCloudItem } from '../../utils/word-cloud'
import {
  readReportDetailPayload,
  clearReportDetailPayload,
  REPORT_FLOW_DONE_KEY,
} from '../../utils/report-storage'
import { ensureWritePhotosAlbum } from '../../utils/album-auth'
import { exportReportToTempFilePath, type ReportCanvasPageData } from '../../utils/report-canvas-export'
import { printError } from '../../utils/common'
import { defaultShareAppMessage } from '../../utils/default-share-app-message'

function getStrLenVisual(text: string): number {
  let len = 0
  for (let i = 0; i < text.length; i++) {
    len += /[\u4e00-\u9fa5]/.test(text[i]!) ? 2 : 1
  }
  return len
}

function scoreValueClass(text: string): string {
  const L = getStrLenVisual(text || '')
  if (L > 50) return 'score-value--vlong'
  if (L > 28) return 'score-value--long'
  if (L > 10) return 'score-value--medium'
  return ''
}

function resolveKeywords(report: OnceAssessReportResponse): string[] {
  const kw = report.keywordList ?? report.keywords
  if (kw == null) return []
  if (Array.isArray(kw)) return kw.map((s) => String(s).trim()).filter(Boolean)
  return getKeywordListFromString(String(kw))
}

function normalizeAdvice(v: string | string[] | undefined, fallback: string): string[] {
  if (Array.isArray(v)) {
    const lines = v.map(String).filter(Boolean)
    return lines.length ? lines : [fallback]
  }
  if (typeof v === 'string' && v.trim()) return [v.trim()]
  return [fallback]
}

type SummaryBlock = { title: string; text: string }

function buildSummaryBlocks(report: OnceAssessReportResponse, labels: typeof REPORT_UI): SummaryBlock[] {
  const keys: (keyof OnceAssessReportResponse)[] = [
    'coreTraits',
    'observableBehaviors',
    'underlyingMotivations',
    'distinctAdvantages',
    'potentialBlindSpots',
  ]
  const titleKeys = [
    labels.coreTraitsTitle,
    labels.observableBehaviorsTitle,
    labels.underlyingMotivationsTitle,
    labels.distinctAdvantagesTitle,
    labels.potentialBlindSpotsTitle,
  ] as const
  const out: SummaryBlock[] = []
  keys.forEach((k, i) => {
    const text = report[k]
    if (typeof text === 'string' && text.trim()) {
      out.push({ title: titleKeys[i], text: text.trim() })
    }
  })
  return out
}

const DEFAULT_AVATAR = '/assets/images/default_avatar.png'

function resolveDisplayAvatarUrl(): string {
  const av = (userInfoStore.userInfo?.avatarUrl || '').trim()
  return av || DEFAULT_AVATAR
}

function mergeLabels(report: OnceAssessReportResponse): typeof REPORT_UI {
  const labels = { ...REPORT_UI }
  if (report.reportType && report.reportType !== 'normal') {
    ;(labels as { keywordsTitle: string }).keywordsTitle = REPORT_UI.keywordsTitleAlt
    ;(labels as { recommendationsTitle: string }).recommendationsTitle =
      REPORT_UI.recommendationsTitleAlt
  }
  if (report.reportTitle) (labels as { title: string }).title = report.reportTitle
  if (report.reportSubtitle) (labels as { subtitle: string }).subtitle = report.reportSubtitle
  return labels
}

function hydrate(report: OnceAssessReportResponse, from: 'chat' | 'list') {
  const labels = mergeLabels(report)
  const conversationCount = report.reportCount ?? 1
  const sec = report.durationInSeconds ?? 0
  const durationMinutes = sec > 0 ? Math.max(1, Math.round(sec / 60)) : 1

  const isNormal = !report.reportType || report.reportType === 'normal'
  const displayValue = isNormal
    ? report.emotionScore || ''
    : report.personalityType || report.emotionScore || ''
  const displayValueClass = scoreValueClass(String(displayValue))

  const keywords = resolveKeywords(report)
  const wordCloud = buildSimpleWordCloud(keywords)
  const wordCloudItems: WordCloudItem[] = wordCloud.items
  const wordCloudBoxHeight = wordCloud.boxHeightRpx

  const hasNewSummary = Boolean(report.reportType && report.reportType !== 'normal' && !report.summary)
  const summaryText = (report.summary && report.summary.trim()) || '暂无总结'
  const showSummaryNormal = Boolean(report.summary && report.summary.trim()) && !hasNewSummary
  const summaryBlocks = hasNewSummary ? buildSummaryBlocks(report, labels) : []

  const customSummaries = report.customSummaryList || []

  const cognitionLines = normalizeAdvice(
    report.cognitionAdvice,
    REPORT_UI.defaultCognitionAdvice
  )
  const behaviorLines = normalizeAdvice(
    report.behaviorAdvice,
    REPORT_UI.defaultBehaviorAdvice
  )
  const showRecommendations = Boolean(report.behaviorAdvice || report.cognitionAdvice)

  return {
    from,
    labels,
    conversationCount,
    durationMinutes,
    displayValue,
    displayValueClass,
    isNormal,
    keywordTitle: labels.keywordsTitle,
    noKeywordsText: labels.noKeywordsText,
    hasKeywordCloud: wordCloudItems.length > 0,
    wordCloudItems,
    wordCloudBoxHeight,
    showSummaryNormal,
    summaryText,
    showSummaryMulti: hasNewSummary && summaryBlocks.length > 0,
    summaryBlocks,
    customSummaries,
    showRecommendations,
    summaryPanelTitle: labels.summaryTitle,
    recTitle: labels.recommendationsTitle,
    cognitionLines,
    behaviorLines,
  }
}

Page({
  data: {
    from: 'list' as 'chat' | 'list',
    labels: REPORT_UI,
    conversationCount: 1,
    durationMinutes: 1,
    displayValue: '',
    displayValueClass: '',
    isNormal: true,
    keywordTitle: '',
    noKeywordsText: '',
    hasKeywordCloud: false,
    wordCloudItems: [] as WordCloudItem[],
    wordCloudBoxHeight: 220,
    showSummaryNormal: false,
    summaryText: '',
    showSummaryMulti: false,
    summaryBlocks: [] as SummaryBlock[],
    customSummaries: [] as { title: string; content: string }[],
    showRecommendations: false,
    summaryPanelTitle: '',
    recTitle: '',
    cognitionLines: [] as string[],
    behaviorLines: [] as string[],
    displayAvatarUrl: DEFAULT_AVATAR,
  },

  onShareAppMessage() {
    return defaultShareAppMessage()
  },

  onShow() {
    this.setData({ displayAvatarUrl: resolveDisplayAvatarUrl() })
  },

  onLoad(query: Record<string, string | undefined>) {
    const from = query.from === 'list' ? 'list' : 'chat'
    const payload = readReportDetailPayload()
    if (!payload || !payload.report) {
      wx.showToast({ title: '报告数据无效', icon: 'none' })
      setTimeout(() => {
        wx.navigateBack({ fail: () => {} })
      }, 400)
      return
    }
    clearReportDetailPayload()
    const mergedFrom = payload.from || from
    this.setData(hydrate(payload.report, mergedFrom))
  },

  onUnload() {
    if (this.data.from === 'chat') {
      try {
        wx.setStorageSync(REPORT_FLOW_DONE_KEY, '1')
      } catch {
        /* ignore */
      }
    }
  },

  async onDownloadTap() {
    const self = this as WechatMiniprogram.Page.Instance<WechatMiniprogram.IAnyObject, WechatMiniprogram.IAnyObject> & {
      _reportExporting?: boolean
    }
    if (self._reportExporting) return
    self._reportExporting = true
    wx.showLoading({ title: '生成图片…', mask: true })
    try {
      const ok = await ensureWritePhotosAlbum()
      if (!ok) {
        wx.hideLoading()
        return
      }
      const snap = this.data as unknown as ReportCanvasPageData
      const tempPath = await exportReportToTempFilePath(self, snap)
      await new Promise<void>((resolve, reject) => {
        wx.saveImageToPhotosAlbum({
          filePath: tempPath,
          success: () => resolve(),
          fail: (e) => reject(e),
        })
      })
      wx.showToast({ title: '已保存到相册', icon: 'success' })
    } catch (e) {
      printError('[report-detail] download', e)
      wx.showToast({ title: '保存失败', icon: 'none' })
    } finally {
      wx.hideLoading()
      self._reportExporting = false
    }
  },

  onDoneTap() {
    wx.navigateBack({
      fail: () => {
        wx.switchTab({ url: '/pages/chat/chat' })
      },
    })
  },
})
