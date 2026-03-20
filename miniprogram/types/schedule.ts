/** 日程类型（与 vue3-src/types/schedule 一致） */
export enum ScheduleType {
  relax = 'relax',
  custom = 'custom',
  chat = 'chat',
}

export enum TaskType {
  chat = 'chat',
  relax = 'relax',
  custom = 'custom',
}

export interface ScheduleCard {
  type: ScheduleType
  resourceId?: string
  resourceTitle?: string
  title: string
  desc: string
  score: number
  status: boolean
  dateTime: string
  payload?: Record<string, unknown>
  taskId?: string
  taskTemplateId?: string
  checkinAt?: string
  checkinEndTime?: string
  checkinStartTime?: string
  alarm?: string
}

/** 列表项：含 UI 计算字段 */
export interface SchedulePlanView extends ScheduleCard {
  taskId: string
  isDone: boolean
  isExpired: boolean
  isActive: boolean
  canDelete: boolean
  canEdit: boolean
  isFutureTask: boolean
  actionText: string
  iconPath: string
}
