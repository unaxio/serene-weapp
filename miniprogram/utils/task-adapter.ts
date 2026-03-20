import type { ScheduleCard } from '../types/schedule'
import { ScheduleType } from '../types/schedule'

const TaskStatusDone = 'done'

/**
 * 将 /tasks/my 单条 Task 转为 ScheduleCard（逻辑对齐 vue3-src/utils/taskAdapter）
 */
export class TaskAdapter {
  static fromTask(task: Record<string, unknown>): ScheduleCard {
    try {
      let taskTemplateId = ''
      let taskTemplate: Record<string, unknown> | null = null
      const rawTtid = task.taskTemplateId

      if (rawTtid && typeof rawTtid === 'object') {
        const o = rawTtid as Record<string, unknown>
        taskTemplateId = String(o.id || o._id || '')
        taskTemplate = o
      } else if (rawTtid) {
        taskTemplateId = String(rawTtid)
      }

      if (!taskTemplate && task.taskTemplate && typeof task.taskTemplate === 'object') {
        taskTemplate = task.taskTemplate as Record<string, unknown>
        if (!taskTemplateId && taskTemplate) {
          taskTemplateId = String(taskTemplate.id || taskTemplate._id || '')
        }
      }

      let taskType = 'custom'
      if (taskTemplate) {
        const tt = taskTemplate.taskType
        taskType = typeof tt === 'string' ? tt : 'custom'
      }
      const taskTypeStr = String(taskType).toLowerCase()
      let scheduleType: ScheduleType
      if (taskTypeStr === 'chat') scheduleType = ScheduleType.chat
      else if (taskTypeStr === 'relax') scheduleType = ScheduleType.relax
      else scheduleType = ScheduleType.custom

      const taskId = String(task.id || task._id || '')

      if (!task.checkinStartTime) {
        const taskDate = new Date()
        return {
          type: ScheduleType.custom,
          title: String(task.title || '任务'),
          desc: String(task.description || ''),
          score: Number(task.score) || 0,
          status: false,
          dateTime: taskDate.toISOString(),
          taskId,
          taskTemplateId,
        }
      }

      const taskDate = TaskAdapter.getTaskDate(String(task.checkinStartTime))

      let resourceId: string | undefined
      const rid = taskTemplate?.resourceId
      if (rid && typeof rid === 'object') {
        const o = rid as Record<string, unknown>
        resourceId = String(o.id || o._id || '')
      } else if (rid) {
        resourceId = String(rid)
      }

      const statusStr = String(task.status || '').toLowerCase()
      const isDone = statusStr === TaskStatusDone || statusStr === 'done'

      return {
        type: scheduleType,
        resourceId,
        resourceTitle: taskTemplate?.title as string | undefined,
        title: String(task.title || ''),
        desc: String(task.description || ''),
        score: Number(task.score) || 0,
        status: isDone,
        dateTime: taskDate.toISOString(),
        payload: { task, taskTemplate: taskTemplate || undefined },
        taskId,
        taskTemplateId,
        checkinAt: task.checkinAt as string | undefined,
        checkinStartTime: task.checkinStartTime as string | undefined,
        checkinEndTime: task.checkinEndTime as string | undefined,
        alarm: task.alarm as string | undefined,
      }
    } catch (e) {
      return {
        type: ScheduleType.custom,
        title: '任务解析失败',
        desc: e instanceof Error ? e.message : '未知错误',
        score: 0,
        status: false,
        dateTime: new Date().toISOString(),
        taskId: String(task?.id || task?._id || ''),
        taskTemplateId: '',
      }
    }
  }

  static fromTaskList(tasks: unknown[]): ScheduleCard[] {
    if (!Array.isArray(tasks)) return []
    return tasks.map((t) => this.fromTask(t as Record<string, unknown>))
  }

  static getTaskDate(checkinStartTime: string): Date {
    const d = new Date(checkinStartTime)
    if (Number.isNaN(d.getTime())) return new Date()
    return new Date(d.getFullYear(), d.getMonth(), d.getDate())
  }
}
