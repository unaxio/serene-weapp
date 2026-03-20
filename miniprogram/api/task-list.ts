import request from '../utils/request'
import { printError } from '../utils/common'

export function getTaskList() {
  return request.get<unknown>('/tasks/my')
}

export function deleteTaskById(taskId: string) {
  return request.delete<Record<string, unknown>>(`/tasks/${taskId}`)
}

export function checkinTaskApi(taskId: string, checkinAt: string) {
  return request.post<Record<string, unknown>>(`/tasks/${taskId}/checkin`, { checkinAt })
}

export function createTaskTemplateApi(body: Record<string, unknown>) {
  return request.post<Record<string, unknown>>('/task-templates', body)
}

export function updateTaskTemplateApi(taskTemplateId: string, body: Record<string, unknown>) {
  return request.put<Record<string, unknown>>(`/task-templates/${taskTemplateId}`, body)
}

export function setTaskAlarmApi(taskId: string, time: string | null) {
  return request.post<Record<string, unknown>>(`/tasks/${taskId}/setAlarm`, { time })
}

export function isApiSuccess(res: unknown): boolean {
  if (res == null) return true
  if (typeof res !== 'object') return true
  const o = res as Record<string, unknown>
  if (o.statusCode !== undefined) return Number(o.statusCode) === 200
  if (o.success === true) return true
  if (o.code !== undefined) return Number(o.code) === 200
  return true
}

export async function deleteTaskSafe(taskId: string): Promise<boolean> {
  try {
    const res = await deleteTaskById(taskId)
    return isApiSuccess(res)
  } catch (e) {
    printError('[task-list] delete', e)
    return false
  }
}

export async function setTaskAlarmSafe(taskId: string, time: string | null): Promise<boolean> {
  try {
    const res = await setTaskAlarmApi(taskId, time)
    return isApiSuccess(res)
  } catch (e) {
    printError('[task-list] setAlarm', e)
    return false
  }
}
