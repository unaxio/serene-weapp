import { rootTabStore } from '../../stores/rootTab'
import { scheduleStore, type RelaxResource } from '../../stores/schedule'
import { ensureSessionOnShow } from '../../utils/auth-guard'
import {
  formatDateKey,
  getMondayWeekDates,
  sameLocalDay,
  startOfLocalDay,
  toCheckinTimeString,
} from '../../utils/schedule-date'
import type { ScheduleCard, SchedulePlanView } from '../../types/schedule'
import { ScheduleType, TaskType } from '../../types/schedule'
import { getImageUrl } from '../../utils/resource'
import { printError } from '../../utils/common'
import { isRestoreOfflineLoginOnly, openPhoneGuardPromise } from '../../utils/phone-guard'

const WD_LABELS = ['一', '二', '三', '四', '五', '六', '日']

function weekdayText(d: Date): string {
  const day = d.getDay()
  return WD_LABELS[day === 0 ? 6 : day - 1]
}

function iconForType(t: string): string {
  if (t === ScheduleType.chat) return '/assets/images/icon_task_chat.png'
  if (t === ScheduleType.relax) return '/assets/images/icon_task_relax.png'
  return '/assets/images/icon_task_custom.png'
}

function enrichPlan(s: ScheduleCard): SchedulePlanView {
  const taskId = s.taskId || ''
  const isDone = s.status === true
  const now = new Date()
  let isExpired = false
  if (!isDone && s.checkinEndTime) {
    try {
      isExpired = now > new Date(s.checkinEndTime)
    } catch {
      /* ignore */
    }
  }
  const isActive = !isDone && !isExpired
  let isFutureTask = false
  if (s.checkinStartTime) {
    try {
      isFutureTask = now < new Date(s.checkinStartTime)
    } catch {
      /* ignore */
    }
  }
  const canDelete = isActive
  let canEdit = false
  if (isActive && s.checkinEndTime) {
    try {
      canEdit = now < new Date(s.checkinEndTime)
    } catch {
      /* ignore */
    }
  }
  let actionText = '点击完成'
  if (isDone) actionText = '已完成'
  else if (isExpired) actionText = '已过期'
  else if (s.type === ScheduleType.relax) actionText = '立即完成'

  return {
    ...s,
    taskId,
    isDone,
    isExpired,
    isActive,
    canDelete,
    canEdit,
    isFutureTask,
    actionText,
    iconPath: iconForType(s.type),
  }
}

function coverOf(r: RelaxResource): string {
  if (r.coverPath) return getImageUrl(r.coverPath)
  return '/assets/images/item_sample.png'
}

function repeatLabel(isRepeating: boolean, habitDay: boolean[]): string {
  if (!isRepeating) return '不重复'
  const labels = ['一', '二', '三', '四', '五', '六', '日']
  const parts: string[] = []
  habitDay.forEach((on, i) => {
    if (on) parts.push(`周${labels[i]}`)
  })
  if (!parts.length) return '不重复'
  return `每${parts.join('、')}`
}

function padHabit(arr: unknown): boolean[] {
  const base = [false, false, false, false, false, false, false]
  if (Array.isArray(arr)) {
    for (let i = 0; i < 7; i++) base[i] = Boolean(arr[i])
  }
  return base
}

type WeekCard = {
  dateKey: string
  ts: number
  wd: string
  num: number
  active: boolean
  hasPlan: boolean
}

Page({
  data: {
    weekCards: [] as WeekCard[],
    selectedDayTs: 0,
    plansForDay: [] as SchedulePlanView[],
    isLoadingTasks: true,
    showAddCard: true,
    sheetAdd: false,
    sheetAlarm: false,
    sheetRepeat: false,
    alarmContext: 'form' as 'form' | 'task',
    alarmTaskId: '',
    alarmPickerValue: '09:00',
    isEditMode: false,
    editingTemplateId: '',
    editTypeTitle: '',
    selectedTaskType: 'custom' as 'chat' | 'relax' | 'custom',
    selectedRelaxTag: '音疗' as string | null,
    customDescription: '',
    customTaskError: '',
    selectedResourceId: '',
    filteredResources: [] as (RelaxResource & { _cover: string })[],
    isLoadingResources: false,
    selectedAlarm: null as string | null,
    alarmDisplayText: '未设置',
    isRepeating: false,
    habitDay: [false, false, false, false, false, false, false],
    repeatDisplayText: '不重复',
    repeatTempRepeating: false,
    repeatTempHabitDay: [false, false, false, false, false, false, false],
    weekRepeatLabels: ['每周一', '每周二', '每周三', '每周四', '每周五', '每周六', '每周日'],
    submitting: false,
    showPhoneBindSheet: false,
    phoneBindRestoreOfflineOnly: false,
  },

  onLoad() {
    const ts = startOfLocalDay(new Date()).getTime()
    this.setData({ selectedDayTs: ts })
  },

  onShow() {
    rootTabStore.showTabs()
    ensureSessionOnShow().then((ok) => {
      if (ok) void this.reloadTasks()
    })
  },

  noop() {},

  preventMove() {},

  onPhoneBindSheetClose() {
    this.setData({ showPhoneBindSheet: false, phoneBindRestoreOfflineOnly: false })
  },

  onPhoneBindSheetBound() {
    this.setData({ showPhoneBindSheet: false, phoneBindRestoreOfflineOnly: false })
  },

  phoneGuardOpenSheet() {
    this.setData({
      showPhoneBindSheet: true,
      phoneBindRestoreOfflineOnly: isRestoreOfflineLoginOnly(),
    })
  },

  phoneGuardCloseSheet() {
    this.setData({ showPhoneBindSheet: false, phoneBindRestoreOfflineOnly: false })
  },

  async withPhoneGuard<T>(fn: () => T | Promise<T>): Promise<T | void> {
    const ok = await openPhoneGuardPromise(
      () => this.phoneGuardOpenSheet(),
      () => this.phoneGuardCloseSheet()
    )
    if (!ok) return
    return await fn()
  },

  async reloadTasks() {
    this.setData({ isLoadingTasks: true })
    try {
      await scheduleStore.loadWeekData()
    } catch (e) {
      printError('[schedule]', e)
    }
    this.applyDayUi()
  },

  buildWeekCards(selectedTs: number): WeekCard[] {
    const selected = new Date(selectedTs)
    const days = getMondayWeekDates(new Date())
    return days.map((d) => ({
      dateKey: formatDateKey(d),
      ts: startOfLocalDay(d).getTime(),
      wd: weekdayText(d),
      num: d.getDate(),
      active: sameLocalDay(d, selected),
      hasPlan: scheduleStore.hasScheduleForDate(d),
    }))
  },

  applyDayUi() {
    const { selectedDayTs } = this.data
    const d = new Date(selectedDayTs)
    const plans = scheduleStore.getSchedulesForDate(d).map((s) => enrichPlan(s))
    const weekCards = this.buildWeekCards(selectedDayTs)
    const today = startOfLocalDay(new Date())
    const showAdd = formatDateKey(d) >= formatDateKey(today)
    this.setData({
      weekCards,
      plansForDay: plans,
      isLoadingTasks: scheduleStore.isLoadingTasks,
      showAddCard: showAdd,
    })
  },

  onSelectDay(e: WechatMiniprogram.TouchEvent) {
    const ts = Number((e.currentTarget.dataset as { ts?: string }).ts)
    if (!ts) return
    this.setData({ selectedDayTs: ts })
    this.applyDayUi()
  },

  async onPlanCardTap(e: WechatMiniprogram.TouchEvent) {
    const ds = e.currentTarget.dataset as { id?: string; canEdit?: boolean | string }
    const canEdit = ds.canEdit === true || ds.canEdit === 'true'
    if (!canEdit || !ds.id) return
    const plan = scheduleStore.getSchedulesForDate(new Date(this.data.selectedDayTs)).find((x) => x.taskId === ds.id)
    if (!plan) return
    await this.withPhoneGuard(async () => {
      await this.openEditModal(plan)
    })
  },

  async onDeletePlan(e: WechatMiniprogram.TouchEvent) {
    const id = (e.currentTarget.dataset as { id?: string }).id
    if (!id) return
    await this.withPhoneGuard(async () => {
    wx.showModal({
      title: '确认删除',
      content: '确定要删除这个任务吗？',
      confirmText: '删除',
      success: async (res) => {
        if (!res.confirm) return
        const ok = await scheduleStore.deleteTaskById(id)
        wx.showToast({ title: ok ? '已删除' : '删除失败', icon: ok ? 'success' : 'none' })
        if (ok) this.applyDayUi()
      },
    })
    })
  },

  async onOpenAlarmForTask(e: WechatMiniprogram.TouchEvent) {
    const id = (e.currentTarget.dataset as { id?: string }).id
    if (!id) return
    await this.withPhoneGuard(async () => {
    const plan = this.data.plansForDay.find((p) => p.taskId === id)
    const initial = plan?.alarm || '09:00'
    const parts = initial.split(':')
    const alarmPickerValue =
      parts.length === 2
        ? `${String(parts[0]).padStart(2, '0')}:${String(parts[1]).padStart(2, '0')}`
        : '09:00'
    this.setData({
      sheetAlarm: true,
      alarmContext: 'task',
      alarmTaskId: id,
      alarmPickerValue,
    })
    })
  },

  async onActionTap(e: WechatMiniprogram.TouchEvent) {
    const ds = e.currentTarget.dataset as {
      id?: string
      type?: string
      resourceId?: string
      done?: boolean | string
      expired?: boolean | string
      future?: boolean | string
      title?: string
      score?: string | number
    }
    const done = ds.done === true || ds.done === 'true'
    const expired = ds.expired === true || ds.expired === 'true'
    const future = ds.future === true || ds.future === 'true'
    if (done || expired || future || !ds.id) return

    await this.withPhoneGuard(async () => {
    if (ds.type === ScheduleType.relax && ds.resourceId) {
      wx.navigateTo({ url: `/pages/relax-detail/relax-detail?id=${encodeURIComponent(ds.resourceId)}` })
      return
    }
    if (ds.type === ScheduleType.chat) {
      wx.switchTab({ url: '/pages/chat/chat' })
      return
    }

    const title = ds.title || '任务'
    const score = Number(ds.score) || 0
    wx.showModal({
      title: '打卡确认',
      content: `确认完成「${title}」吗？完成后将获得 ${score} 积分`,
      confirmText: '确认',
      success: async (res) => {
        if (!res.confirm) return
        const ok = await scheduleStore.checkinTaskById(ds.id!)
        wx.showToast({ title: ok ? '打卡成功' : '打卡失败', icon: ok ? 'success' : 'none' })
        if (ok) this.applyDayUi()
      },
    })
    })
  },

  resetAddForm() {
    this.setData({
      isEditMode: false,
      editingTemplateId: '',
      editTypeTitle: '',
      selectedTaskType: 'custom',
      selectedRelaxTag: '音疗',
      customDescription: '',
      customTaskError: '',
      selectedResourceId: '',
      selectedAlarm: null,
      alarmDisplayText: '未设置',
      isRepeating: false,
      habitDay: [false, false, false, false, false, false, false],
      repeatDisplayText: '不重复',
      filteredResources: [],
    })
  },

  async onOpenAdd() {
    await this.withPhoneGuard(async () => {
      this.resetAddForm()
      this.setData({ sheetAdd: true })
    })
  },

  async openEditModal(schedule: ScheduleCard) {
    this.resetAddForm()
    const ttid = schedule.taskTemplateId || ''
    const tmpl = (schedule.payload?.taskTemplate || {}) as Record<string, unknown>
    let taskType: 'chat' | 'relax' | 'custom' = 'custom'
    if (schedule.type === ScheduleType.chat) taskType = 'chat'
    else if (schedule.type === ScheduleType.relax) taskType = 'relax'

    const editTypeTitle =
      taskType === 'chat' ? 'AI聊愈' : taskType === 'relax' ? '放松' : '自定义'

    const isHabit = Boolean(tmpl.isHabit)
    const habitDay = padHabit(tmpl.habitDay)

    this.setData({
      sheetAdd: true,
      isEditMode: true,
      editingTemplateId: ttid,
      editTypeTitle,
      selectedTaskType: taskType,
      customDescription: taskType === 'custom' ? schedule.desc || '' : '',
      selectedAlarm: schedule.alarm || null,
      alarmDisplayText: schedule.alarm || '未设置',
      isRepeating: isHabit,
      habitDay,
      repeatDisplayText: repeatLabel(isHabit, habitDay),
    })

    if (taskType === 'relax') {
      this.setData({ isLoadingResources: true })
      if (scheduleStore.allResources.length === 0) {
        await scheduleStore.loadResources()
      }
      let tag: string | null = '音疗'
      let rid = schedule.resourceId || ''
      if (rid) {
        const found = scheduleStore.allResources.find((r) => r.id === rid)
        if (found?.tagLevel1Name) tag = found.tagLevel1Name
      }
      this.setData({ selectedRelaxTag: tag, selectedResourceId: rid, isLoadingResources: false })
      this.refreshFilteredResources()
    }
  },

  onCloseAdd() {
    this.setData({ sheetAdd: false, sheetAlarm: false, sheetRepeat: false })
    this.resetAddForm()
  },

  async onPickTaskType(e: WechatMiniprogram.TouchEvent) {
    const t = (e.currentTarget.dataset as { type?: string }).type as 'chat' | 'relax' | 'custom'
    if (!t) return
    this.setData({ selectedTaskType: t, customTaskError: '', selectedResourceId: '' })
    if (t === 'relax') {
      this.setData({ isLoadingResources: true })
      if (scheduleStore.allResources.length === 0 && !scheduleStore.isLoadingResources) {
        await scheduleStore.loadResources()
      }
      this.setData({ isLoadingResources: false })
      this.refreshFilteredResources()
    }
  },

  onRelaxFilter(e: WechatMiniprogram.TouchEvent) {
    const tag = (e.currentTarget.dataset as { tag?: string }).tag || null
    const cur = this.data.selectedRelaxTag
    const next = cur === tag ? null : tag
    this.setData({ selectedRelaxTag: next, selectedResourceId: '' })
    this.refreshFilteredResources()
  },

  refreshFilteredResources() {
    const list = scheduleStore.filteredRelaxResources(this.data.selectedRelaxTag).map((r) => ({
      ...r,
      _cover: coverOf(r),
    }))
    this.setData({ filteredResources: list })
  },

  onPickResource(e: WechatMiniprogram.TouchEvent) {
    const id = (e.currentTarget.dataset as { id?: string }).id
    if (id) this.setData({ selectedResourceId: id })
  },

  onCustomInput(e: WechatMiniprogram.Input) {
    this.setData({ customDescription: e.detail.value, customTaskError: '' })
  },

  onOpenAlarmForm() {
    const v = this.data.selectedAlarm || '09:00'
    const parts = v.split(':')
    const alarmPickerValue =
      parts.length === 2
        ? `${String(parts[0]).padStart(2, '0')}:${String(parts[1]).padStart(2, '0')}`
        : '09:00'
    this.setData({
      sheetAlarm: true,
      alarmContext: 'form',
      alarmTaskId: '',
      alarmPickerValue,
    })
  },

  onOpenRepeatForm() {
    this.setData({
      sheetRepeat: true,
      repeatTempRepeating: this.data.isRepeating,
      repeatTempHabitDay: [...this.data.habitDay],
    })
  },

  onDismissRepeat() {
    this.setData({ sheetRepeat: false })
  },

  onAlarmPickerChange(e: WechatMiniprogram.PickerChange) {
    this.setData({ alarmPickerValue: e.detail.value as string })
  },

  onCloseAlarmOnly() {
    this.setData({ sheetAlarm: false })
  },

  async onAlarmConfirm() {
    const time = this.data.alarmPickerValue
    if (this.data.alarmContext === 'task') {
      const id = this.data.alarmTaskId
      if (!id) {
        this.setData({ sheetAlarm: false })
        return
      }
      const ok = await scheduleStore.setTaskAlarmById(id, time)
      wx.showToast({ title: ok ? '提醒已更新' : '设置失败', icon: ok ? 'success' : 'none' })
      if (ok) {
        this.setData({ sheetAlarm: false })
        this.applyDayUi()
      }
      return
    }
    this.setData({
      selectedAlarm: time,
      alarmDisplayText: time,
      sheetAlarm: false,
    })
  },

  async onAlarmRemove() {
    if (this.data.alarmContext === 'task') {
      const id = this.data.alarmTaskId
      if (!id) {
        this.setData({ sheetAlarm: false })
        return
      }
      const ok = await scheduleStore.setTaskAlarmById(id, null)
      wx.showToast({ title: ok ? '已关闭提醒' : '操作失败', icon: ok ? 'success' : 'none' })
      if (ok) {
        this.setData({ sheetAlarm: false })
        this.applyDayUi()
      }
      return
    }
    this.setData({
      selectedAlarm: null,
      alarmDisplayText: '未设置',
      sheetAlarm: false,
    })
  },

  onToggleNoRepeat() {
    this.setData({
      repeatTempRepeating: false,
      repeatTempHabitDay: [false, false, false, false, false, false, false],
    })
  },

  onToggleWeekday(e: WechatMiniprogram.TouchEvent) {
    const i = Number((e.currentTarget.dataset as { i?: string }).i)
    if (Number.isNaN(i) || i < 0 || i > 6) return
    const arr = [...this.data.repeatTempHabitDay]
    if (!this.data.repeatTempRepeating) {
      this.setData({ repeatTempRepeating: true })
    }
    arr[i] = !arr[i]
    this.setData({ repeatTempHabitDay: arr })
  },

  onRepeatDone() {
    const hasDay = this.data.repeatTempHabitDay.some(Boolean)
    const finalRepeating = hasDay ? this.data.repeatTempRepeating : false
    const habit = hasDay ? [...this.data.repeatTempHabitDay] : [false, false, false, false, false, false, false]
    this.setData({
      isRepeating: finalRepeating,
      habitDay: habit,
      repeatDisplayText: repeatLabel(finalRepeating, habit),
      sheetRepeat: false,
    })
  },

  async onSubmitAdd() {
    if (this.data.submitting) return
    const guarded = await openPhoneGuardPromise(
      () => this.phoneGuardOpenSheet(),
      () => this.phoneGuardCloseSheet()
    )
    if (!guarded) return
    const selectedDay = new Date(this.data.selectedDayTs)
    const checkinTime = toCheckinTimeString(selectedDay)

    let title = ''
    let description = ''
    let resourceId: string | undefined
    let chatType: string | undefined

    const t = this.data.selectedTaskType
    if (t === 'chat') {
      title = 'AI心理助手'
      description = '与AI心理聊愈师进行对话'
      chatType = 'chat'
    } else if (t === 'relax') {
      const res = scheduleStore.allResources.find((r) => r.id === this.data.selectedResourceId)
      if (!res) {
        wx.showToast({ title: '请选择一个放松资源', icon: 'none' })
        return
      }
      title = res.tagLevel2Name || res.title || '放松'
      description = res.title || ''
      resourceId = res.id
    } else {
      const desc = this.data.customDescription.trim()
      if (!desc) {
        this.setData({ customTaskError: '请输入任务描述' })
        return
      }
      title = '生活打卡'
      description = desc
    }

    const params = {
      taskType: t as TaskType,
      resourceId,
      chatType,
      title,
      description,
      isHabit: this.data.isRepeating,
      habitDay: this.data.habitDay,
      alarm: this.data.selectedAlarm || undefined,
      score: 10,
      checkinTime,
    }

    if (this.data.isEditMode && !this.data.editingTemplateId) {
      wx.showToast({ title: '无法更新：缺少模板ID', icon: 'none' })
      return
    }

    this.setData({ submitting: true })
    try {
      let ok = false
      if (this.data.isEditMode && this.data.editingTemplateId) {
        ok = await scheduleStore.updateTask(this.data.editingTemplateId, params)
      } else {
        ok = await scheduleStore.createTask(params)
      }
      wx.showToast({
        title: ok ? (this.data.isEditMode ? '更新成功' : '创建成功') : '操作失败',
        icon: ok ? 'success' : 'none',
      })
      if (ok) {
        this.onCloseAdd()
        await this.reloadTasks()
      }
    } catch (e) {
      printError('[schedule] submit', e)
      wx.showToast({ title: '提交失败', icon: 'none' })
    } finally {
      this.setData({ submitting: false })
    }
  },
})
