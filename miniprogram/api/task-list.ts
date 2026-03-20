import request from '../utils/request'

export function getTaskList() {
  return request.get('/tasks/my')
}
