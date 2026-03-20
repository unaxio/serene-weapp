import type { ScheduleCard } from '../types/schedule'
import { TaskType } from '../types/schedule'
import { TaskAdapter } from '../utils/task-adapter'
import { formatDateKey } from '../utils/schedule-date'
import {
  getTaskList,
  createTaskTemplateApi,
  updateTaskTemplateApi,
  deleteTaskSafe,
  checkinTaskApi,
  setTaskAlarmSafe,
  isApiSuccess,
} from '../api/task-list'
import { getResourceList } from '../api/resource'
import { getTag1List } from '../api/tag'
import { printError } from '../utils/common'

type Tag2 = { id: string; name?: string }
export type Tag1 = { name: string; tag2List: Tag2[] }

export type RelaxResource = {
  id: string
  title?: string
  tagLevel2Id?: string
  tagLevel2Name?: string
  tagLevel1Name?: string
  coverPath?: string
}

class ScheduleStore {
  weekData: ScheduleCard[] = []
  dateIndexedData: Record<string, ScheduleCard[]> = {}
  allResources: RelaxResource[] = []
  tag1List: Tag1[] = []
  isLoadingTasks = false
  isLoadingResources = false
  cachedFilteredResources: RelaxResource[] | null = null
  lastTag1Name: string | null | undefined = undefined

  getSchedulesForDate(date: Date): ScheduleCard[] {
    const key = formatDateKey(date)
    return this.dateIndexedData[key] ?? []
  }

  hasScheduleForDate(date: Date): boolean {
    const key = formatDateKey(date)
    return (this.dateIndexedData[key] ?? []).length > 0
  }

  filteredRelaxResources(tag1Name: string | null): RelaxResource[] {
    if (
      this.cachedFilteredResources !== null &&
      this.lastTag1Name === tag1Name &&
      this.allResources.length > 0
    ) {
      return this.cachedFilteredResources
    }

    let result: RelaxResource[]
    if (!tag1Name) {
      result = this.allResources
    } else {
      const currentTag1 = this.tag1List.find((t) => t.name === tag1Name)
      if (!currentTag1 || !currentTag1.tag2List.length) {
        result = []
      } else {
        const tag2Ids = new Set(currentTag1.tag2List.map((t2) => t2.id))
        result = this.allResources.filter((r) => r.tagLevel2Id && tag2Ids.has(r.tagLevel2Id))
      }
    }
    this.cachedFilteredResources = result
    this.lastTag1Name = tag1Name
    return result
  }

  private normalizeTaskListPayload(raw: unknown): Record<string, unknown>[] {
    if (Array.isArray(raw)) return raw as Record<string, unknown>[]
    if (raw && typeof raw === 'object') {
      const o = raw as { items?: unknown[]; list?: unknown[]; data?: unknown }
      if (Array.isArray(o.items)) return o.items as Record<string, unknown>[]
      if (Array.isArray(o.list)) return o.list as Record<string, unknown>[]
      if (Array.isArray(o.data)) return o.data as Record<string, unknown>[]
      if (o.data && typeof o.data === 'object') {
        const inner = o.data as { items?: unknown[] }
        if (Array.isArray(inner.items)) return inner.items as Record<string, unknown>[]
      }
    }
    return []
  }

  async loadWeekData(): Promise<void> {
    this.isLoadingTasks = true
    try {
      const response = (await getTaskList()) as unknown
      let tasks: Record<string, unknown>[]
      if (Array.isArray(response)) {
        tasks = response as Record<string, unknown>[]
      } else if (response && typeof response === 'object') {
        const r = response as Record<string, unknown>
        tasks = this.normalizeTaskListPayload(r.data !== undefined ? r.data : r)
      } else {
        tasks = []
      }
      const weekData = TaskAdapter.fromTaskList(tasks)
      const indexed: Record<string, ScheduleCard[]> = {}
      for (const schedule of weekData) {
        const dk = formatDateKey(new Date(schedule.dateTime))
        if (!indexed[dk]) indexed[dk] = []
        indexed[dk].push(schedule)
      }
      this.weekData = weekData
      this.dateIndexedData = indexed
    } catch (e) {
      printError('[scheduleStore] loadWeekData', e)
      this.weekData = []
      this.dateIndexedData = {}
    } finally {
      this.isLoadingTasks = false
    }
  }

  async loadResources(): Promise<void> {
    this.isLoadingResources = true
    try {
      const [tag1Response, resourceResponse] = await Promise.all([getTag1List(), getResourceList({ pageSize: 100 })])
      const tagRaw = tag1Response as { data?: Tag1[] }
      const resRaw = resourceResponse as { data?: { items?: RelaxResource[] } }
      this.tag1List = tagRaw.data || []
      this.allResources = (resRaw.data && resRaw.data.items) || []
      this.cachedFilteredResources = null
      this.lastTag1Name = undefined
    } catch (e) {
      printError('[scheduleStore] loadResources', e)
      this.tag1List = []
      this.allResources = []
      this.cachedFilteredResources = null
      this.lastTag1Name = undefined
    } finally {
      this.isLoadingResources = false
    }
  }

  async createTask(params: {
    taskType: TaskType
    resourceId?: string
    chatType?: string
    title: string
    description: string
    isHabit: boolean
    habitDay: boolean[]
    alarm?: string
    score: number
    checkinTime: string
  }): Promise<boolean> {
    try {
      const body: Record<string, unknown> = {
        taskType: params.taskType,
        title: params.title,
        description: params.description,
        isHabit: params.isHabit,
        habitDay: params.habitDay,
        score: params.score,
        checkinTime: params.checkinTime,
      }
      if (params.resourceId) body.resourceId = params.resourceId
      if (params.chatType) body.chatType = params.chatType
      if (params.alarm) body.alarm = params.alarm
      const res = await createTaskTemplateApi(body)
      if (isApiSuccess(res)) {
        await this.loadWeekData()
        return true
      }
      return false
    } catch (e) {
      printError('[scheduleStore] createTask', e)
      return false
    }
  }

  async updateTask(
    taskTemplateId: string,
    params: {
      taskType: TaskType
      resourceId?: string
      chatType?: string
      title: string
      description: string
      isHabit: boolean
      habitDay: boolean[]
      alarm?: string
      score: number
      checkinTime: string
    }
  ): Promise<boolean> {
    try {
      const body: Record<string, unknown> = {
        taskType: params.taskType,
        title: params.title,
        description: params.description,
        isHabit: params.isHabit,
        habitDay: params.habitDay,
        score: params.score,
        checkinTime: params.checkinTime,
      }
      if (params.resourceId) body.resourceId = params.resourceId
      if (params.chatType) body.chatType = params.chatType
      if (params.alarm) body.alarm = params.alarm
      const res = await updateTaskTemplateApi(taskTemplateId, body)
      if (isApiSuccess(res)) {
        await this.loadWeekData()
        return true
      }
      return false
    } catch (e) {
      printError('[scheduleStore] updateTask', e)
      return false
    }
  }

  async deleteTaskById(taskId: string): Promise<boolean> {
    const ok = await deleteTaskSafe(taskId)
    if (ok) {
      this.weekData = this.weekData.filter((item) => item.taskId !== taskId)
      for (const dateKey of Object.keys(this.dateIndexedData)) {
        this.dateIndexedData[dateKey] = this.dateIndexedData[dateKey].filter((item) => item.taskId !== taskId)
        if (this.dateIndexedData[dateKey].length === 0) delete this.dateIndexedData[dateKey]
      }
    }
    return ok
  }

  async checkinTaskById(taskId: string): Promise<boolean> {
    try {
      const checkinAt = new Date().toISOString()
      const res = await checkinTaskApi(taskId, checkinAt)
      if (isApiSuccess(res)) {
        await this.loadWeekData()
        return true
      }
      return false
    } catch (e) {
      printError('[scheduleStore] checkin', e)
      return false
    }
  }

  async setTaskAlarmById(taskId: string, time: string | null): Promise<boolean> {
    const ok = await setTaskAlarmSafe(taskId, time)
    if (ok) await this.loadWeekData()
    return ok
  }
}

export const scheduleStore = new ScheduleStore()
