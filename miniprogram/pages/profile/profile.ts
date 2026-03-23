import { userInfoStore } from '../../stores/userinfo'
import { rootTabStore } from '../../stores/rootTab'
import { ensureSessionOnShow } from '../../utils/auth-guard'
import { getMoodAll, recordMoodApi } from '../../api/mood'
import type { MoodItem } from '../../api/mood'
import { changePassword } from '../../api/auth'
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
    showSettings: false,
    showPwd: false,
    pwd0: '',
    pwd1: '',
    pwd2: '',
    pwdError: '',
    pwdLoading: false,
  },

  onShow() {
    rootTabStore.showTabs()
    const t = todayDateKey()
    this.setData({ todayDateKeyStr: t })
    this.initCalendarNavFromToday()
    ensureSessionOnShow().then((ok) => {
      if (!ok) return
      const u = userInfoStore.userInfo
      this.setData({
        nickName: u?.nickName || u?.username || '用户',
        points: u?.points ?? 0,
        badgeText: badgeForPoints(u?.points ?? 0),
      })
      void this.loadMood()
    })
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
    this.setData({ showSettings: true })
  },

  closeSettings() {
    this.setData({ showSettings: false })
  },

  goReports() {
    this.setData({ showSettings: false })
    wx.navigateTo({ url: '/pages/report-list/report-list' })
  },

  openPwd() {
    this.setData({ showPwd: true, pwd0: '', pwd1: '', pwd2: '', pwdError: '' })
  },

  closePwd() {
    this.setData({ showPwd: false })
  },

  onPwd0(e: WechatMiniprogram.Input) {
    this.setData({ pwd0: e.detail.value })
  },
  onPwd1(e: WechatMiniprogram.Input) {
    this.setData({ pwd1: e.detail.value })
  },
  onPwd2(e: WechatMiniprogram.Input) {
    this.setData({ pwd2: e.detail.value })
  },

  async submitPwd() {
    const { pwd0, pwd1, pwd2 } = this.data
    if (!pwd0 || !pwd1 || !pwd2) {
      this.setData({ pwdError: '请填写全部字段' })
      return
    }
    if (pwd1 !== pwd2) {
      this.setData({ pwdError: '两次新密码不一致' })
      return
    }
    this.setData({ pwdLoading: true, pwdError: '' })
    try {
      await changePassword({ password: pwd0, newPassword: pwd1, confirmPassword: pwd2 })
      wx.showToast({ title: '修改成功' })
      this.setData({ showPwd: false })
    } catch (e: unknown) {
      this.setData({
        pwdError: e instanceof Error ? e.message : '修改失败',
      })
    } finally {
      this.setData({ pwdLoading: false })
    }
  },

  logout() {
    userInfoStore.logout()
    this.setData({ showSettings: false })
    wx.reLaunch({ url: '/pages/launcher/launcher' })
  },
})
