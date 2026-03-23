import { userInfoStore } from '../../stores/userinfo'
import { rootTabStore } from '../../stores/rootTab'
import { ensureSessionOnShow } from '../../utils/auth-guard'
import { isSereneOffline } from '../../utils/storage'
import { isRestoreOfflineLoginOnly } from '../../utils/phone-guard'
import { getMoodAll, recordMoodApi } from '../../api/mood'
import type { MoodItem } from '../../api/mood'
import { getMoodOptionByScore, MOOD_OPTIONS } from '../../utils/mood'

function badgeForPoints(points: number) {
  if (points < 1000) return 'Lv.1 初探者'
  if (points < 5000) return 'Lv.2 静心者'
  if (points < 20000) return 'Lv.3 觉察者'
  if (points < 70000) return 'Lv.4 疗愈者'
  return 'Lv.5 觉醒者'
}

function pad2(n: number) {
  return n < 10 ? `0${n}` : String(n)
}

function dateKeyFromDate(d: Date): string {
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`
}

function todayDateKey(): string {
  return dateKeyFromDate(new Date())
}

function formatDateKeyLabel(dateKey: string): string {
  if (dateKey.length !== 8) return dateKey
  const y = dateKey.slice(0, 4)
  const m = Number(dateKey.slice(4, 6))
  const d = Number(dateKey.slice(6, 8))
  return `${y}年${m}月${d}日`
}

function buildMoodMap(items: MoodItem[]): Record<string, MoodItem> {
  const map: Record<string, MoodItem> = {}
  for (const it of items) {
    if (it.dateKey) map[it.dateKey] = it
  }
  return map
}

type CalendarDayView = {
  day: number
  isCurrentMonth: boolean
  dateKey: string
  moodIconPath: string
  showMoodIcon: boolean
  editable: boolean
}

function buildCalendarDays(
  viewYear: number,
  viewMonth1: number,
  moodMap: Record<string, MoodItem>,
  todayKey: string
): CalendarDayView[] {
  const first = new Date(viewYear, viewMonth1 - 1, 1)
  const last = new Date(viewYear, viewMonth1, 0)
  const firstWeekday = first.getDay()
  const start = new Date(first.getTime())
  start.setDate(start.getDate() - firstWeekday)
  const lastWeekday = last.getDay()
  const end = new Date(last.getTime())
  end.setDate(end.getDate() + (6 - lastWeekday))
  const days: CalendarDayView[] = []
  const endTime = end.getTime()
  for (let cur = new Date(start.getTime()); cur.getTime() <= endTime; cur.setDate(cur.getDate() + 1)) {
    const y = cur.getFullYear()
    const m = cur.getMonth() + 1
    const day = cur.getDate()
    const dateKey = `${y}${pad2(m)}${pad2(day)}`
    const isCurrentMonth = cur.getMonth() === viewMonth1 - 1 && cur.getFullYear() === viewYear
    const mood = moodMap[dateKey]
    const hasScore = mood != null && typeof mood.emotionScore === 'number'
    const score = hasScore ? Number(mood!.emotionScore) : 50
    const showMoodIcon = isCurrentMonth && !!mood && hasScore
    const editable = isCurrentMonth && dateKey <= todayKey
    days.push({
      day,
      isCurrentMonth,
      dateKey,
      moodIconPath: getMoodOptionByScore(score).src,
      showMoodIcon,
      editable,
    })
  }
  return days
}

Page({
  data: {
    hasBoundPhone: false,
    showPhoneBindSheet: false,
    nickName: '',
    points: 0,
    badgeText: 'Lv.1 初探者',
    moodScore: null as number | null,
    moodDesc: '',
    hasMoodOverview: false,
    moodIconOverview: '',
    moodItems: [] as MoodItem[],
    moodMapForCalendar: {} as Record<string, MoodItem>,
    todayDateKeyStr: '',
    calendarYear: 2025,
    calendarMonth: 1,
    calendarMonthYear: '',
    calendarDays: [] as CalendarDayView[],
    weekdayLabels: ['日', '一', '二', '三', '四', '五', '六'],
    moodOptions: [...MOOD_OPTIONS],
    showMoodModal: false,
    moodModalDateKey: '',
    moodModalTitle: '',
    moodDraftScore: 50,
    moodHighlightScore: 50,
    moodDraftDiary: '',
    moodSubmitting: false,
  },

  onShow() {
    rootTabStore.showTabs()
    const t = todayDateKey()
    this.setData({ todayDateKeyStr: t })
    this.initCalendarNavFromToday()
    ensureSessionOnShow().then((ok) => {
      if (!ok) return
      this.syncProfileHeader()
      void this.loadMood()
    })
  },

  syncProfileHeader() {
    const u = userInfoStore.userInfo
    const phone = u?.phone
    const hasPhone = typeof phone === 'string' && phone.trim().length > 0
    const hasBoundPhone = hasPhone && !isSereneOffline()
    this.setData({
      hasBoundPhone,
      nickName: u?.nickName || u?.username || '用户',
      points: u?.points ?? 0,
      badgeText: badgeForPoints(u?.points ?? 0),
    })
  },

  onOpenPhoneBindSheet() {
    this.setData({
      showPhoneBindSheet: true,
      phoneBindRestoreOfflineOnly: isRestoreOfflineLoginOnly(),
    })
  },

  onPhoneBindSheetClose() {
    this.setData({ showPhoneBindSheet: false, phoneBindRestoreOfflineOnly: false })
  },

  onPhoneBindSheetBound() {
    this.setData({ showPhoneBindSheet: false, phoneBindRestoreOfflineOnly: false })
    this.syncProfileHeader()
  },

  initCalendarNavFromToday() {
    const now = new Date()
    this.setData({
      calendarYear: now.getFullYear(),
      calendarMonth: now.getMonth() + 1,
    })
    this.refreshCalendarMonthYear()
  },

  refreshCalendarMonthYear() {
    const { calendarYear, calendarMonth } = this.data
    this.setData({
      calendarMonthYear: `${calendarYear}年${calendarMonth}月`,
    })
    this.rebuildCalendar()
  },

  rebuildCalendar() {
    const { calendarYear, calendarMonth, moodMapForCalendar, todayDateKeyStr } = this.data
    const days = buildCalendarDays(calendarYear, calendarMonth, moodMapForCalendar, todayDateKeyStr)
    this.setData({ calendarDays: days })
  },

  prevCalendarMonth() {
    let y = this.data.calendarYear
    let m = this.data.calendarMonth - 1
    if (m < 1) {
      m = 12
      y -= 1
    }
    this.setData({ calendarYear: y, calendarMonth: m })
    this.refreshCalendarMonthYear()
  },

  nextCalendarMonth() {
    let y = this.data.calendarYear
    let m = this.data.calendarMonth + 1
    if (m > 12) {
      m = 1
      y += 1
    }
    this.setData({ calendarYear: y, calendarMonth: m })
    this.refreshCalendarMonthYear()
  },

  async loadMood() {
    const res = await getMoodAll()
    const items =
      res.success && res.data?.items?.length
        ? [...res.data.items].sort((a, b) => b.dateKey.localeCompare(a.dateKey))
        : []
    const moodMap = buildMoodMap(items)
    const m = items[0]
    const score = m?.emotionScore != null ? Number(m.emotionScore) : null
    const descRaw = ((m?.summary || m?.diary || '') as string).trim()
    const hasOverview = !!m
    const overviewDesc = hasOverview ? descRaw || '暂无描述' : ''

    this.setData({
      moodItems: items,
      moodMapForCalendar: moodMap,
      moodScore: score != null && Number.isFinite(score) ? score : null,
      moodDesc: overviewDesc,
      hasMoodOverview: hasOverview,
      moodIconOverview: score != null && Number.isFinite(score) ? getMoodOptionByScore(score).src : '',
    })
    this.rebuildCalendar()
  },

  onCalendarCellTap(e: WechatMiniprogram.TouchEvent) {
    const ds = e.currentTarget.dataset as { datekey?: string; editable?: string | boolean }
    const datekey = ds.datekey
    const editable = ds.editable === true || ds.editable === 'true' || ds.editable === '1'
    if (!datekey || !editable) return
    this.openMoodModal(datekey)
  },

  openMoodModal(dateKey: string) {
    const mood = this.data.moodMapForCalendar[dateKey]
    const rawScore = mood?.emotionScore != null ? Math.round(Number(mood.emotionScore)) : 50
    const score = Math.max(0, Math.min(100, rawScore))
    const opt = getMoodOptionByScore(score)
    this.setData({
      showMoodModal: true,
      moodModalDateKey: dateKey,
      moodModalTitle: `记录心情 · ${formatDateKeyLabel(dateKey)}`,
      moodDraftScore: score,
      moodHighlightScore: opt.score,
      moodDraftDiary: (mood?.diary || '').trim(),
      moodSubmitting: false,
    })
  },

  closeMoodModal() {
    this.setData({ showMoodModal: false })
  },

  noop() {},

  onPickMoodPreset(e: WechatMiniprogram.TouchEvent) {
    const score = Number((e.currentTarget.dataset as { score?: string }).score)
    if (!Number.isFinite(score)) return
    const opt = getMoodOptionByScore(score)
    this.setData({ moodDraftScore: score, moodHighlightScore: opt.score })
  },

  onMoodSliderChange(e: WechatMiniprogram.SliderChange) {
    const v = Math.round(Number(e.detail.value))
    const opt = getMoodOptionByScore(v)
    this.setData({ moodDraftScore: v, moodHighlightScore: opt.score })
  },

  onMoodDiaryInput(e: WechatMiniprogram.TextareaInput) {
    this.setData({ moodDraftDiary: e.detail.value })
  },

  async submitMoodModal() {
    if (this.data.moodSubmitting) return
    const { moodModalDateKey, moodDraftScore, moodDraftDiary } = this.data
    if (!moodModalDateKey) return
    this.setData({ moodSubmitting: true })
    try {
      const res = await recordMoodApi({
        dateKey: moodModalDateKey,
        emotionScore: Math.max(0, Math.min(100, Math.round(moodDraftScore))),
        diary: (moodDraftDiary || '').trim(),
      })
      if (res.success) {
        wx.showToast({ title: '已保存', icon: 'success' })
        this.setData({ showMoodModal: false })
        await this.loadMood()
      } else {
        wx.showToast({ title: '保存失败', icon: 'none' })
      }
    } catch {
      wx.showToast({ title: '保存失败', icon: 'none' })
    } finally {
      this.setData({ moodSubmitting: false })
    }
  },

  goPoints() {
    wx.navigateTo({ url: '/pages/point-records/point-records' })
  },

  openSettings() {
    wx.navigateTo({ url: '/pages/settings/settings' })
  },
})
