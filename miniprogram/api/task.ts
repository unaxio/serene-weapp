import request from '../utils/request'

export function reportCheckinEvent(body: { type: string }): Promise<unknown> {
  return request.post('/tasks/checkin-event', body)
}
