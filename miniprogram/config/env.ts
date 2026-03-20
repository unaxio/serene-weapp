/** 开发时改为 true：指向本地 API（开发者工具可勾选不校验合法域名） */
export const USE_DEV_API = true

export const API_BASE_URL = USE_DEV_API
  ? 'http://localhost:8000/api'
  : 'https://serene.org.cn/api'

/** Relax 等媒体资源 CDN 根（与业务返回的完整 URL 可并存） */
export const CDN_BASE = 'https://cdn.serene.org.cn'
