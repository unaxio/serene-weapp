import request from '../utils/request'

/** 任务打卡事件（积分结算）：聊愈足够时长 / 放松资源收听足够时长 */
export type CheckinEventBody =
  | { type: 'chat' }
  | { type: 'relax'; resourceId: string }

export function reportCheckinEvent(body: CheckinEventBody): Promise<unknown> {
  return request.post('/tasks/checkin-event', body)
}
