import { STORAGE_TOKEN, STORAGE_USER_ID } from '../constants/storage-keys'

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
