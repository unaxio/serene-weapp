import { userInfoStore } from '../stores/userinfo'
import { isSereneOffline } from './storage'

type Pending = { resolve: (ok: boolean) => void; onClose: () => void }

let pending: Pending | null = null

/** 是否已绑定手机号（以服务端 /auth/status 的 user.phone 为准；serene_offline 时视为未绑） */
export function hasBoundPhone(): boolean {
  if (isSereneOffline()) return false
  const p = userInfoStore.userInfo?.phone
  return typeof p === 'string' && p.trim().length > 0
}

/**
 * 未绑定时打开弹层（openSheet），并返回 Promise：
 * - true：已绑定或用户完成绑定
 * - false：用户关闭弹层或绑定失败
 */
export function openPhoneGuardPromise(openSheet: () => void, onClose: () => void): Promise<boolean> {
  if (hasBoundPhone()) return Promise.resolve(true)
  if (pending) {
    const old = pending
    pending = null
    old.onClose()
    old.resolve(false)
  }
  return new Promise((resolve) => {
    pending = { resolve, onClose }
    openSheet()
  })
}

/** 由 phone-bind-sheet 在绑定成功或离线恢复成功后调用 */
export function resolvePhoneGuard(ok: boolean) {
  const p = pending
  pending = null
  if (p) {
    p.onClose()
    p.resolve(ok)
  }
}

export function hasPendingPhoneGuard(): boolean {
  return pending != null
}

/** serene_offline 且 userInfo 已有 phone：只需清除本地 offline，勿调微信 getPhoneNumber */
export function isRestoreOfflineLoginOnly(): boolean {
  if (!isSereneOffline()) return false
  const p = userInfoStore.userInfo?.phone
  return typeof p === 'string' && p.trim().length > 0
}
