import request from '../utils/request'

export function getTag1List() {
  return request.get('/resource-tag1')
}
