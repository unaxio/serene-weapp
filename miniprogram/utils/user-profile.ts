import { CDN_STATIC_PREFIX } from '../config/env'
import { updateUser, uploadAvatar } from '../api/user'
import { userInfoStore } from '../stores/userinfo'

function pickStr(v: unknown): string {
  return typeof v === 'string' ? v : ''
}

/** 头像访问地址：与运行环境一致的 CDN 前缀 + 上传接口返回的相对路径 */
export function avatarUrlFromCdnRelative(relativePath: string): string {
  const base = CDN_STATIC_PREFIX.replace(/\/$/, '')
  const path = relativePath.trim().replace(/^\/+/, '')
  if (!path) return base
  return `${base}/${path}`
}

/** 从 /upload/avatar 响应读取 `relativePath`（或包在 `data` 内），再拼 CDN_STATIC_PREFIX */
export function parseAvatarUrlFromUploadResponse(res: Record<string, unknown>): string | null {
  const sc = res.statusCode ?? res.code
  if (sc !== undefined && sc !== 200 && sc !== 201) return null
  const wrap = res.data
  const fromData =
    wrap && typeof wrap === 'object' ? pickStr((wrap as Record<string, unknown>).relativePath).trim() : ''
  const fromRoot = pickStr(res.relativePath).trim()
  const rel = fromData || fromRoot
  if (rel) return avatarUrlFromCdnRelative(rel)
  return null
}

/** 已同时存在非空头像 URL 与昵称（与后端资料一致） */
export function isUserProfileComplete(): boolean {
  const u = userInfoStore.userInfo
  if (!u) return false
  const nick = (u.nickName || '').trim()
  const av = (u.avatarUrl || '').trim()
  return nick.length > 0 && av.length > 0
}

export async function syncAvatarFromWxTempFile(tempPath: string): Promise<string> {
  const uid = userInfoStore.userId
  if (!uid) throw new Error('未登录')
  const res = await uploadAvatar(tempPath)
  const url = parseAvatarUrlFromUploadResponse(res)
  if (!url) throw new Error('头像上传失败')
  await updateUser(uid, { avatarUrl: url })
  userInfoStore.mergeUserPatch({ avatarUrl: url })
  return url
}

export async function syncNickName(nickName: string): Promise<void> {
  const uid = userInfoStore.userId
  if (!uid) throw new Error('未登录')
  const n = nickName.trim()
  if (!n) throw new Error('请输入昵称')
  await updateUser(uid, { nickName: n })
  userInfoStore.mergeUserPatch({ nickName: n })
}
