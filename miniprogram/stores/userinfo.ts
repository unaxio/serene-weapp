import { checkAuthStatus as checkAuthStatusAPI, wxAuthCodeLogin } from '../api/auth'
import type { AuthUserData } from '../types/auth'
import { authLog, printError } from '../utils/common'
import { clearAuthStorage, getToken, getUserId, isSereneOffline, setToken, setUserId } from '../utils/storage'
import { isVipMemberByExpiresAt } from '../utils/vip'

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
  /** 绑定微信手机号后有值 */
  phone?: string
  /** 用户头像 URL（服务端存储，非微信 open-data） */
  avatarUrl?: string
  /** /auth/status vipExpiresAt，ISO8601 */
  vipExpiresAt?: string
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

  /** 已绑定手机号（与 hasBoundPhone() 工具一致；serene_offline 时为 false） */
  get hasBoundPhone(): boolean {
    if (isSereneOffline()) return false
    const p = this.userInfo?.phone
    return typeof p === 'string' && p.trim().length > 0
  }

  /** 当前登录用户是否为有效会员（由 vipExpiresAt 判断） */
  get isVipMember(): boolean {
    return isVipMemberByExpiresAt(this.userInfo?.vipExpiresAt)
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

  /** @param from 日志标记调用方，便于对照 [auth#xx] 顺序 */
  restoreUserInfo(from = 'unknown') {
    const token = getToken()
    const userId = getUserId()
    const hasPair = !!(token && userId)
    authLog('restoreUserInfo', from, hasPair ? `有本地 token+userId（token 长 ${token.length}）` : '无完整本地凭据')
    if (hasPair) {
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
    authLog('doWxLogin 开始')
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
      authLog('wx.login 成功 → 即将请求 GET /auth/wx_login')
      const rawWx = await wxAuthCodeLogin(loginRes.code)
      const token = pickAccessToken(rawWx)
      if (!token) throw new Error('服务端未返回 access_token')
      setToken(token)
      authLog('/auth/wx_login 已返回 token → 已 setToken → 即将 checkAuthStatus（应出现 GET /auth/status）')
      const ok = await this.checkAuthStatus()
      if (!ok) throw new Error(this.authError || '获取用户信息失败')
      authLog('doWxLogin 成功（status 已解析用户）')
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : '登录失败'
      authLog('doWxLogin 失败', msg)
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
      authLog('checkAuthStatus 合并到 inFlight（同一次网络请求，本条后应紧跟上一次请求的后续日志）')
      return this.authCheckInFlight
    }

    authLog('checkAuthStatus 新起一轮（将分配 inFlight）')
    const work = async (): Promise<boolean> => {
      this.isLoading = true
      this.notify()
      try {
        const token = getToken()
        authLog(
          'checkAuthStatus 体内：读 storage',
          token ? `有 token，长度 ${token.length}，将请求 /auth/status` : '无 token，不请求 /auth/status，直接 false'
        )
        if (!token) {
          this.setUserInfo(null)
          return false
        }
        try {
          authLog('→ 发起 GET /auth/status（Network 应对齐本条）')
          const raw = await checkAuthStatusAPI()
          authLog('← /auth/status 响应已到达，开始解析')
          const userData = parseUserFromStatus(raw)
          if (userData) {
            authLog('解析用户成功，userId=', userData.id)
            const avatarRaw = userData.avatarUrl ?? userData.avatar_url
            const vipRaw = userData.vipExpiresAt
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
              phone: typeof userData.phone === 'string' ? userData.phone : undefined,
              avatarUrl: typeof avatarRaw === 'string' && avatarRaw.trim() ? avatarRaw.trim() : undefined,
              vipExpiresAt: typeof vipRaw === 'string' && vipRaw.trim() ? vipRaw.trim() : undefined,
            }
            this.setUserInfo(userInfo)
            return true
          }
          authLog('解析用户失败（无可用 id/_id），原始片段见下一行')
          console.log(raw)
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
        authLog('checkAuthStatus inFlight 已清除（下一轮会重新打 /auth/status）')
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

  mergeUserPatch(patch: Partial<Pick<UserInfo, 'nickName' | 'avatarUrl'>>) {
    if (!this.userInfo) return
    if (patch.nickName !== undefined) this.userInfo.nickName = patch.nickName
    if (patch.avatarUrl !== undefined) this.userInfo.avatarUrl = patch.avatarUrl
    this.notify()
  }

  logout() {
    this.setUserInfo(null)
  }
}

export const userInfoStore = new UserInfoStore()
