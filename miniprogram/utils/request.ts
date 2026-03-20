import { API_BASE_URL } from '../config/env'
import { getToken } from './storage'
import { printError } from './common'

export interface RequestOptions {
  url: string
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  data?: Record<string, unknown> | object
  /** GET 查询参数 */
  params?: Record<string, string | number | boolean | undefined>
  header?: Record<string, string>
  timeout?: number
}

function buildQuery(params?: Record<string, string | number | boolean | undefined>): string {
  if (!params) return ''
  const parts: string[] = []
  for (const k of Object.keys(params)) {
    const v = params[k]
    if (v === undefined) continue
    parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
  }
  return parts.length ? `?${parts.join('&')}` : ''
}

function joinUrl(path: string, query?: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) return path
  const base = API_BASE_URL.replace(/\/$/, '')
  const p = path.startsWith('/') ? path : `/${path}`
  return `${base}${p}${query || ''}`
}

function unwrapBusiness<T>(res: unknown): T {
  const body = res as Record<string, unknown>
  if (body && typeof body === 'object') {
    if (body.statusCode !== undefined && body.statusCode !== 200) {
      throw new Error(String(body.message || 'Request failed'))
    }
    if (body.code !== undefined && body.code !== 200) {
      throw new Error(String(body.message || 'Request failed'))
    }
  }
  return res as T
}

export function request<T = unknown>(options: RequestOptions): Promise<T> {
  const token = getToken()
  const header: Record<string, string> = {
    'Content-Type': 'application/json;charset=UTF-8',
    ...(options.header || {}),
  }
  if (token) {
    header.Authorization = `Bearer ${token}`
  }

  const query = options.method === 'GET' ? buildQuery(options.params) : ''

  return new Promise((resolve, reject) => {
    wx.request({
      url: joinUrl(options.url, query),
      method: options.method || 'GET',
      data: options.data,
      header,
      timeout: options.timeout ?? 10000,
      success(res) {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try {
            resolve(unwrapBusiness<T>(res.data))
          } catch (e) {
            reject(e)
          }
        } else {
          const data = res.data as Record<string, unknown> | undefined
          const msg =
            data && typeof data === 'object' && data.message
              ? String(data.message)
              : `HTTP ${res.statusCode}`
          reject(new Error(msg))
        }
      },
      fail(err) {
        printError('[request]', err)
        reject(new Error(err.errMsg || 'network error'))
      },
    })
  })
}

export default {
  get<T>(url: string, extra?: Partial<RequestOptions>): Promise<T> {
    return request<T>({ url, method: 'GET', ...extra })
  },
  post<T>(url: string, data?: object, extra?: Partial<RequestOptions>): Promise<T> {
    return request<T>({ url, method: 'POST', data: data as Record<string, unknown>, ...extra })
  },
  put<T>(url: string, data?: object, extra?: Partial<RequestOptions>): Promise<T> {
    return request<T>({ url, method: 'PUT', data: data as Record<string, unknown>, ...extra })
  },
  delete<T>(url: string, extra?: Partial<RequestOptions>): Promise<T> {
    return request<T>({ url, method: 'DELETE', ...extra })
  },
}
