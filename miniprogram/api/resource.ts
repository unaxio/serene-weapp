import request from '../utils/request'

export function getResourceList(params?: { keyword?: string; page?: number; pageSize?: number }) {
  const q: Record<string, string> = {}
  if (params?.page) q.page = String(params.page)
  if (params?.pageSize) q.pageSize = String(params.pageSize)
  if (params?.keyword) q.keyword = params.keyword
  const qs = Object.keys(q)
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(q[k])}`)
    .join('&')
  const groupUrl = '/resource/group/default'
  return request.get(qs ? `${groupUrl}?${qs}` : groupUrl)
}

export function getResourceDetail(resourceId: string, query?: { long?: boolean }) {
  let url = `/resource/${resourceId}`
  if (query?.long !== undefined) {
    url += `?long=${query.long}`
  }
  return request.get(url)
}
