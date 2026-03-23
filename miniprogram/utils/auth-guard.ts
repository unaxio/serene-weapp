import { userInfoStore } from '../stores/userinfo'
import { authLog } from './common'
import { getToken } from './storage'

/** 启动/登录页完整鉴权 */
export async function runInitialAuth(): Promise<boolean> {
  authLog('runInitialAuth 开始')
  userInfoStore.restoreUserInfo('runInitialAuth')
  try {
    const ok = await userInfoStore.checkAuthStatus()
    authLog('runInitialAuth 结束', ok ? '已登录（跳过 wx 登录）' : '未登录，将走 doWxLogin')
    return ok
  } catch {
    authLog('runInitialAuth 异常 → 视为未登录')
    return false
  }
}

/**
 * Tab 页 onShow：防虚假登录，无 token 回登录页
 */
export async function ensureSessionOnShow(): Promise<boolean> {
  authLog('ensureSessionOnShow（Tab onShow）')
  userInfoStore.restoreUserInfo('ensureSessionOnShow')
  const token = getToken()
  if (!token) {
    authLog('ensureSessionOnShow 无 token → reLaunch launcher')
    wx.reLaunch({ url: '/pages/launcher/launcher' })
    return false
  }
  try {
    await userInfoStore.checkAuthStatus()
    const ok = userInfoStore.loggedIn
    authLog('ensureSessionOnShow 结束', ok ? 'session 有效' : 'session 无效')
    return ok
  } catch {
    authLog('ensureSessionOnShow 异常 → reLaunch launcher')
    wx.reLaunch({ url: '/pages/launcher/launcher' })
    return false
  }
}
