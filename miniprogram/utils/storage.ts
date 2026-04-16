import {
  STORAGE_LOCK_SCREEN_CONTINUE_PLAY,
  STORAGE_SERENE_OFFLINE,
  STORAGE_TOKEN,
  STORAGE_USER_ID,
} from '../constants/storage-keys'

export function getToken(): string {
  try {
    const v = wx.getStorageSync(STORAGE_TOKEN)
    return typeof v === 'string' ? v : ''
  } catch {
    return ''
  }
}

export function setToken(token: string) {
  wx.setStorageSync(STORAGE_TOKEN, token)
}

export function removeToken() {
  try {
    wx.removeStorageSync(STORAGE_TOKEN)
  } catch {
    /* ignore */
  }
}

export function getUserId(): string {
  try {
    const v = wx.getStorageSync(STORAGE_USER_ID)
    return typeof v === 'string' ? v : ''
  } catch {
    return ''
  }
}

export function setUserId(id: string) {
  wx.setStorageSync(STORAGE_USER_ID, id)
}

export function removeUserId() {
  try {
    wx.removeStorageSync(STORAGE_USER_ID)
  } catch {
    /* ignore */
  }
}

export function clearAuthStorage() {
  removeToken()
  removeUserId()
}

/** 设置页退出后：有 token 但 UI/拦截按「未绑手机」处理 */
export function isSereneOffline(): boolean {
  try {
    const v = wx.getStorageSync(STORAGE_SERENE_OFFLINE)
    return v === true || v === 1 || v === '1'
  } catch {
    return false
  }
}

export function setSereneOffline(on: boolean) {
  if (on) {
    wx.setStorageSync(STORAGE_SERENE_OFFLINE, '1')
  } else {
    try {
      wx.removeStorageSync(STORAGE_SERENE_OFFLINE)
    } catch {
      /* ignore */
    }
  }
}

export function clearSereneOffline() {
  setSereneOffline(false)
}

/** 「锁屏继续播放」默认开启：仅当明确写入 false 时关闭 */
export function isLockScreenContinuePlayEnabled(): boolean {
  try {
    const v = wx.getStorageSync(STORAGE_LOCK_SCREEN_CONTINUE_PLAY)
    if (v === false || v === 0 || v === '0') return false
    return true
  } catch {
    return true
  }
}

export function setLockScreenContinuePlayEnabled(on: boolean) {
  wx.setStorageSync(STORAGE_LOCK_SCREEN_CONTINUE_PLAY, on ? '1' : '0')
}
