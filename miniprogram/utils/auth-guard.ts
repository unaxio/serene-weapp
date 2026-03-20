import { userInfoStore } from '../stores/userinfo'
import { getToken } from './storage'

/** 启动/登录页完整鉴权 */
export async function runInitialAuth(): Promise<boolean> {
  userInfoStore.restoreUserInfo()
  try {
    return await userInfoStore.checkAuthStatus()
  } catch {
    return false
  }
}

/**
 * Tab 页 onShow：防虚假登录，无 token 回登录页
 */
export async function ensureSessionOnShow(): Promise<boolean> {
  userInfoStore.restoreUserInfo()
  const token = getToken()
  if (!token) {
    wx.reLaunch({ url: '/pages/launcher/launcher' })
    return false
  }
  try {
    await userInfoStore.checkAuthStatus()
    return userInfoStore.loggedIn
  } catch {
    wx.reLaunch({ url: '/pages/launcher/launcher' })
    return false
  }
}
