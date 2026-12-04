const PRODUCTION_API_BASE = 'https://app.serene.org.cn/api'
const LOCAL_API_BASE = 'http://localhost:8000/api'

/** CDN 根域名；静态资源实际路径为 `${CDN_ORIGIN}/dev` 或 `/prod` */
export const CDN_ORIGIN = 'https://cdn.serene.org.cn'

/**
 * 为 true（默认）：仅在「微信开发者工具 · 内置模拟器」里视为本地开发（API 走 localhost，CDN 走 /dev）。
 * 真机 / 体验版 / 正式版走线上 API + CDN /prod。
 *
 * 若在开发者工具里也要对接线上，改为 false。
 */
export const USE_LOCAL_API_IN_DEVTOOLS = true

let cachedLocalDevRuntime: boolean | undefined

/** 是否按「本地开发」处理：开关开启且当前为开发者工具模拟器 */
function isLocalDevRuntime(): boolean {
  if (cachedLocalDevRuntime !== undefined) return cachedLocalDevRuntime
  if (!USE_LOCAL_API_IN_DEVTOOLS) {
    cachedLocalDevRuntime = false
    return false
  }
  try {
    cachedLocalDevRuntime = wx.getSystemInfoSync().platform === 'devtools'
  } catch {
    cachedLocalDevRuntime = false
  }
  return cachedLocalDevRuntime
}

/**
 * 解析当前运行环境应使用的 API 根地址。
 * 依赖 `wx.getSystemInfoSync().platform`：`devtools` 为模拟器，其余走线上。
 */
export function resolveApiBaseUrl(): string {
  return isLocalDevRuntime() ? LOCAL_API_BASE : PRODUCTION_API_BASE
}

/**
 * 静态资源前缀：本地开发模拟器 `https://cdn.serene.org.cn/dev`，否则 `.../prod`。
 */
export function resolveCdnStaticPrefix(): string {
  const segment = isLocalDevRuntime() ? 'dev' : 'prod'
  return `${CDN_ORIGIN.replace(/\/$/, '')}/${segment}`
}

/** 小程序启动时解析一次即可（同一次运行中 platform 不变） */
export const API_BASE_URL = resolveApiBaseUrl()

/** 与 API 环境对齐的 CDN 路径前缀（末尾无 `/`） */
export const CDN_STATIC_PREFIX = resolveCdnStaticPrefix()

/** @deprecated 请使用 `CDN_STATIC_PREFIX`；保留为纯域名便于文档或其它拼接 */
export const CDN_BASE = CDN_ORIGIN
