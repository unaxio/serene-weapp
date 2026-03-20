/**
 * 微信小程序 SSE：wx.request + enableChunked + onChunkReceived
 * 解析逻辑对齐 vue3-src/composables/useSSE.ts（按 \n\n 分块，取 data: 行 JSON）
 */
import { API_BASE_URL } from '../config/env'
import { getToken } from './storage'
import { printError } from './common'

export interface SSEEvent {
  event?: string
  answer?: string
  conversation_id?: string
  [key: string]: unknown
}

function joinUrl(path: string): string {
  const base = API_BASE_URL.replace(/\/$/, '')
  const p = path.startsWith('/') ? path : `/${path}`
  return `${base}${p}`
}

function decodeChunk(data: ArrayBuffer): string {
  try {
    const decoder = new TextDecoder('utf-8')
    return decoder.decode(new Uint8Array(data))
  } catch {
    let s = ''
    const u = new Uint8Array(data)
    for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i])
    try {
      return decodeURIComponent(escape(s))
    } catch {
      return s
    }
  }
}

/**
 * POST SSE，立即返回 abort 函数
 */
export function createSSEConnection(
  path: string,
  body: object,
  onEvent: (event: SSEEvent) => void,
  onError?: (err: Error) => void,
  onDone?: () => void
): () => void {
  const token = getToken()
  const header: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (token) header.Authorization = `Bearer ${token}`

  let aborted = false
  let buffer = ''

  const task = wx.request({
    url: joinUrl(path),
    method: 'POST',
    header,
    data: body,
    enableChunked: true,
    timeout: 120000,
    // 基础库 2.20.1+ 支持 enableChunked；旧版 typings 可能未声明
    success(res) {
      if (aborted) return
      if (res.statusCode >= 200 && res.statusCode < 300) {
        onDone?.()
      } else {
        onError?.(new Error(`HTTP ${res.statusCode}`))
      }
    },
    fail(err) {
      if (!aborted) onError?.(new Error(err.errMsg || 'SSE failed'))
    },
  } as WechatMiniprogram.RequestOption)

  const rt = task as WechatMiniprogram.RequestTask & {
    onChunkReceived?: (cb: (res: { data: ArrayBuffer }) => void) => void
  }

  if (typeof rt.onChunkReceived === 'function') {
    rt.onChunkReceived((res) => {
      if (aborted || !res.data) return
      buffer += decodeChunk(res.data)

      while (buffer.includes('\n\n')) {
        const eventEnd = buffer.indexOf('\n\n')
        const eventBlock = buffer.slice(0, eventEnd)
        buffer = buffer.slice(eventEnd + 2)

        let eventData: string | null = null
        const lines = eventBlock.split('\n')
        for (const line of lines) {
          if (line.startsWith('data:')) {
            eventData = line.slice(5).trim()
            break
          }
        }

        if (eventData && eventData.length > 0) {
          if (eventData === '[DONE]') {
            onDone?.()
            return
          }
          try {
            const jsonData = JSON.parse(eventData) as SSEEvent
            onEvent(jsonData)
          } catch (e) {
            printError('[sse-wx] parse', e)
          }
        }
      }
    })
  } else {
    onError?.(new Error('onChunkReceived not supported'))
  }

  return () => {
    aborted = true
    try {
      rt.abort()
    } catch {
      /* ignore */
    }
  }
}
