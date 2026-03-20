import { userInfoStore } from '../../stores/userinfo'
import { register } from '../../api/auth'
import { printError } from '../../utils/common'

Component({
  properties: {
    visible: { type: Boolean, value: false },
  },

  data: {
    username: '',
    password: '',
    inviteCode: '',
    errorMessage: '',
    isRegisterMode: false,
    localLoading: false,
    canSubmit: false,
    loading: false,
  },

  observers: {
    visible(v: boolean) {
      if (v) {
        this.setData({
          username: '',
          password: '',
          inviteCode: '',
          errorMessage: '',
          isRegisterMode: false,
        })
        this.updateCanSubmit()
      }
    },
  },

  lifetimes: {
    attached() {
      ;(this as { _loginUnsub?: () => void })._loginUnsub = userInfoStore.subscribe(() =>
        this.syncLoading()
      )
      this.syncLoading()
    },
    detached() {
      ;(this as { _loginUnsub?: () => void })._loginUnsub?.()
    },
  },

  methods: {
    syncLoading() {
      const loading = userInfoStore.isLoading || this.data.localLoading
      this.setData({ loading })
      this.updateCanSubmit()
    },

    updateCanSubmit() {
      const { loading, username, password, isRegisterMode, inviteCode } = this.data
      let ok = !loading && !!username && !!password
      if (isRegisterMode) ok = ok && !!inviteCode
      this.setData({ canSubmit: ok })
    },

    onUsernameInput(e: WechatMiniprogram.Input) {
      this.setData({ username: e.detail.value })
      this.updateCanSubmit()
    },

    onPasswordInput(e: WechatMiniprogram.Input) {
      this.setData({ password: e.detail.value })
      this.updateCanSubmit()
    },

    onInviteInput(e: WechatMiniprogram.Input) {
      this.setData({ inviteCode: e.detail.value })
      this.updateCanSubmit()
    },

    toggleMode() {
      this.setData({ errorMessage: '', isRegisterMode: !this.data.isRegisterMode })
      this.updateCanSubmit()
    },

    async handleSubmit() {
      if (this.data.isRegisterMode) {
        await this.handleRegister()
      } else {
        await this.handleLogin()
      }
    },

    async handleLogin() {
      const { username, password } = this.data
      if (!username || !password) {
        this.setData({ errorMessage: '请输入用户名和密码' })
        return
      }
      this.setData({ errorMessage: '' })
      try {
        await userInfoStore.doLogin(username, password)
        this.triggerEvent('success')
        this.triggerEvent('update:visible', { value: false })
      } catch (error: unknown) {
        printError('[LoginModal] 登录失败:', error)
        const msg = error instanceof Error ? error.message : '登录失败，请稍后重试'
        this.setData({ errorMessage: msg })
      }
    },

    async handleRegister() {
      const { username, password, inviteCode } = this.data
      if (!username || !password || !inviteCode) {
        this.setData({ errorMessage: '请输入用户名、密码和邀请码' })
        return
      }
      this.setData({ errorMessage: '', localLoading: true })
      this.syncLoading()
      try {
        const response = await register({ username, password, inviteCode })
        if (!response || response.statusCode !== 200) {
          throw new Error(response?.message || '注册失败，请稍后重试')
        }
        await userInfoStore.doLogin(username, password)
        this.triggerEvent('success')
        this.triggerEvent('update:visible', { value: false })
      } catch (error: unknown) {
        printError('[LoginModal] 注册失败:', error)
        const msg = error instanceof Error ? error.message : '注册失败，请稍后重试'
        this.setData({ errorMessage: msg })
      } finally {
        this.setData({ localLoading: false })
        this.syncLoading()
      }
    },
  },
})
