import { checkAuthStatus as checkAuthStatusAPI, wxAuthCodeLogin } from '../api/auth'
import type { AuthUserData } from '../types/auth'
import { debugPrint, printError } from '../utils/common'
import { clearAuthStorage, getToken, getUserId, setToken, setUserId } from '../utils/storage'

export interface UserInfo {
  id: string
  username: string
  role: string
  accessToken: string
  restored: boolean
  points: number
  nickName?: string
  gender?: 'male' | 'female' | 'other' | 'secret'
  birthday?: string
  questionnaireResult?: unknown
}

type Listener = () => void

function pickAccessToken(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null
  const o = body as Record<string, unknown>
  if (typeof o.access_token === 'string') return o.access_token
  const d = o.data
  if (d && typeof d === 'object' && typeof (d as Record<string, unknown>).access_token === 'string') {
    return String((d as Record<string, unknown>).access_token)
  }
  return null
}

function pickUserId(obj: Record<string, unknown>): string | null {
  const id = obj.id ?? obj._id
  if (typeof id === 'string' && id.length > 0) return id
  if (typeof id === 'number' && Number.isFinite(id)) return String(id)
  return null
}

/** 兼容 Nest 直接返回用户对象或 { statusCode, data }；id 可能是 _id 或非 string */
function parseUserFromStatus(raw: unknown): AuthUserData | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const topId = pickUserId(o)
  if (topId) return { ...(o as object), id: topId } as AuthUserData
  if (o.data && typeof o.data === 'object') {
    const d = o.data as Record<string, unknown>
    const nestedId = pickUserId(d)
    if (nestedId) return { ...(d as object), id: nestedId } as AuthUserData
  }
  return null
}

class UserInfoStore {
  userInfo: UserInfo | null = null
  updateAt = new Date(0)
  isAuthenticated = false
  isLoading = false
  authError: string | null = null
  /** 仅「进行中」的请求；完成后必须置 null，不能把已 fulfilled 的 Promise 留在字段里（否则第二次会直接复用旧结果、不发请求） */
  private authCheckInFlight: Promise<boolean> | null = null
  private listeners = new Set<Listener>()

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  private notify() {
    this.listeners.forEach((f) => {
      try {
        f()
      } catch (e) {
        printError('[userinfo] listener', e)
      }
    })
  }

  get userId(): string | null {
    return this.userInfo?.id || null
  }

  get username(): string | null {
    return this.userInfo?.username || null
  }

  get loggedIn(): boolean {
    return this.isAuthenticated && !!this.userInfo && !this.userInfo.restored
  }

  get hasQuestionnaireResult(): boolean {
    return this.userInfo?.questionnaireResult != null
  }

  setUserInfo(userInfo: UserInfo | null) {
    this.updateAt = new Date()
    this.userInfo = userInfo
    this.isAuthenticated = !!userInfo
    if (userInfo) {
      this.authError = null
      setToken(userInfo.accessToken)
      setUserId(userInfo.id)
    } else {
      clearAuthStorage()
    }
    this.notify()
  }

  restoreUserInfo() {
    const token = getToken()
    const userId = getUserId()
    if (token && userId) {
      this.userInfo = {
        restored: true,
        id: userId,
        username: '',
        points: 0,
        role: '',
        accessToken: token,
      }
      this.isAuthenticated = true
    } else {
      this.userInfo = null
      this.isAuthenticated = false
    }
    this.notify()
  }

  /**
   * wx.login → GET /auth/wx_login?code= → 存 token → GET /auth/status 拉用户信息
   */
  async doWxLogin(): Promise<void> {
    this.isLoading = true
    this.authError = null
    this.notify()
    try {
      const loginRes = await new Promise<WechatMiniprogram.LoginSuccessCallbackResult>((resolve, reject) => {
        wx.login({
          success: resolve,
          fail: (e) => reject(new Error(e.errMsg || 'wx.login 失败')),
        })
      })
      if (!loginRes.code) throw new Error('未获取到登录 code')
      debugPrint('[auth] wx.login 成功，请求 /auth/wx_login')
      const rawWx = await wxAuthCodeLogin(loginRes.code)
      const token = pickAccessToken(rawWx)
      if (!token) throw new Error('服务端未返回 access_token')
      setToken(token)
      debugPrint('[auth] 已写入 token，接着 checkAuthStatus（应发 /auth/status）')
      const ok = await this.checkAuthStatus()
      if (!ok) throw new Error(this.authError || '获取用户信息失败')
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : '登录失败'
      this.authError = msg
      this.setUserInfo(null)
      throw e
    } finally {
      this.isLoading = false
      this.notify()
    }
  }

  async checkAuthStatus(): Promise<boolean> {
    if (this.authCheckInFlight) {
      debugPrint('[auth] checkAuthStatus: 合并到进行中的同一次请求')
      return this.authCheckInFlight
    }

    const work = async (): Promise<boolean> => {
      this.isLoading = true
      this.notify()
      try {
        const token = getToken()
        debugPrint(
          '[auth] checkAuthStatus 执行',
          token ? `有 token（长度 ${token.length}）` : '无 token，不发 /auth/status'
        )
        if (!token) {
          this.setUserInfo(null)
          return false
        }
        try {
          debugPrint('[auth] 请求 GET /auth/status')
          const raw = await checkAuthStatusAPI()
          const userData = parseUserFromStatus(raw)
          if (userData) {
            debugPrint('[auth] /auth/status 解析用户成功', userData.id)
            const userInfo: UserInfo = {
              restored: false,
              id: userData.id,
              points: userData.points ?? 0,
              username: userData.username || '',
              role: userData.role || '',
              accessToken: token,
              nickName: userData.nickName || '',
              gender: userData.gender || 'secret',
              birthday: userData.birthday || '',
              questionnaireResult: userData.questionnaireResult,
            }
            this.setUserInfo(userInfo)
            return true
          }
          debugPrint('[auth] /auth/status 响应无法解析为用户（检查 id/_id 字段）', raw)
          this.setUserInfo(null)
          return false
        } catch (error: unknown) {
          printError('[userinfoStore] /auth/status 失败:', error)
          this.setUserInfo(null)
          const err = error as { message?: string }
          this.authError = err?.message || '获取用户信息失败'
          return false
        }
      } finally {
        this.isLoading = false
        this.notify()
      }
    }

    const p = work()
    this.authCheckInFlight = p
    try {
      return await p
    } finally {
      if (this.authCheckInFlight === p) {
        this.authCheckInFlight = null
        debugPrint('[auth] checkAuthStatus inFlight 已清除，下次会重新请求')
      }
    }
  }

  clearAuthError() {
    this.authError = null
    this.notify()
  }

  setQuestionnaireResult(result: unknown) {
    if (this.userInfo) {
      this.userInfo.questionnaireResult = result
      this.notify()
    }
  }

  logout() {
    this.setUserInfo(null)
  }
}

export const userInfoStore = new UserInfoStore()
