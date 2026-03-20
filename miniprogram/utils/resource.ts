import { CDN_BASE } from '../config/env'

/** 与 Vue 默认 VITE_STATIC_PATH 对齐：cdn 下的静态资源前缀 */
const STATIC_PREFIX = `${CDN_BASE.replace(/\/$/, '')}/dev`

export function getImageUrl(photo: string): string {
  if (!photo) return ''
  if (photo.startsWith('http://') || photo.startsWith('https://')) return photo
  return `${STATIC_PREFIX}/${photo.replace(/^\//, '')}`
}

export function getMediaUrl(mediaPath: string): string {
  if (!mediaPath) return ''
  if (mediaPath.startsWith('http://') || mediaPath.startsWith('https://')) return mediaPath
  return `${STATIC_PREFIX}/${mediaPath.replace(/^\//, '')}`
}
