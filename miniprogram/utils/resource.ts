import { CDN_STATIC_PREFIX } from '../config/env'

/** 与当前环境一致的 CDN 静态前缀（devtools → /dev，否则 /prod） */
const STATIC_PREFIX = CDN_STATIC_PREFIX.replace(/\/$/, '')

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
