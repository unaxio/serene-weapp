import request from '../utils/request'

export function getPointRecords(page = 1, pageSize = 20): Promise<unknown> {
  return request.get(`/points/records?page=${page}&pageSize=${pageSize}`)
}
