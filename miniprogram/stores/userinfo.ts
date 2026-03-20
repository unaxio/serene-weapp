import { checkAuthStatus as checkAuthStatusAPI, login as loginApi } from '../api/auth'
import type { AuthStatusResponse, LoginResponse } from '../types/auth'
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

class UserInfoStore {
  userInfo: UserInfo | null = null
  updateAt = new Date(0)
  isAuthenticated = false
  isLoading = false
  authError: string | null = null
  private authCheckPromise: Promise<boolean> | null = null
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

  async doLogin(username: string, password: string): Promise<void> {
    this.isLoading = true
    this.notify()
    try {
      const response: LoginResponse = await loginApi(username, password)
      if (response.statusCode === 200 && response.data?.access_token) {
        setToken(response.data.access_token)
        setUserId(response.data.id)
        await this.checkAuthStatus()
      } else {
        throw new Error(response.message || 'Login failed')
      }
    } finally {
      this.isLoading = false
      this.notify()
    }
  }

  async checkAuthStatus(): Promise<boolean> {
    if (this.authCheckPromise) {
      debugPrint('[userinfoStore] 等待进行中的 checkAuthStatus')
      return this.authCheckPromise
    }

    this.authCheckPromise = (async () => {
      this.isLoading = true
      this.notify()
      try {
        const token = getToken()
        if (!token) {
          this.setUserInfo(null)
          return false
        }
        try {
          const response: AuthStatusResponse = await checkAuthStatusAPI()
          if (response.statusCode === 200 && response.data) {
            const userInfo: UserInfo = {
              restored: false,
              id: response.data.id,
              points: response.data.points || 0,
              username: response.data.username,
              role: response.data.role,
              accessToken: token,
              nickName: response.data.nickName || '',
              gender: response.data.gender || 'secret',
              birthday: response.data.birthday || '',
              questionnaireResult: response.data.questionnaireResult,
            }
            this.setUserInfo(userInfo)
            return true
          }
          this.setUserInfo(null)
          return false
        } catch {
          this.setUserInfo(null)
          return false
        }
      } catch (error: unknown) {
        printError('[userinfoStore] 认证失败:', error)
        this.setUserInfo(null)
        const err = error as { message?: string }
        this.authError = err?.message || 'Authentication failed'
        throw error
      } finally {
        this.isLoading = false
        this.authCheckPromise = null
        this.notify()
      }
    })()

    return this.authCheckPromise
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
