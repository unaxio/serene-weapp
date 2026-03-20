import { userInfoStore } from '../../stores/userinfo'
import { rootTabStore } from '../../stores/rootTab'
import { ensureSessionOnShow } from '../../utils/auth-guard'
import { getMoodAll } from '../../api/mood'
import { changePassword } from '../../api/auth'
function badgeForPoints(points: number) {
  if (points < 1000) return 'Lv.1 初探者'
  if (points < 5000) return 'Lv.2 静心者'
  if (points < 20000) return 'Lv.3 觉察者'
  if (points < 70000) return 'Lv.4 疗愈者'
  return 'Lv.5 觉醒者'
}

Page({
  data: {
    nickName: '',
    points: 0,
    badgeText: 'Lv.1 初探者',
    moodScore: null as number | null,
    moodDesc: '',
    showSettings: false,
    showPwd: false,
    pwd0: '',
    pwd1: '',
    pwd2: '',
    pwdError: '',
    pwdLoading: false,
  },

  onShow() {
    rootTabStore.showTabs()
    ensureSessionOnShow().then((ok) => {
      if (!ok) return
      const u = userInfoStore.userInfo
      this.setData({
        nickName: u?.nickName || u?.username || '用户',
        points: u?.points ?? 0,
        badgeText: badgeForPoints(u?.points ?? 0),
      })
      this.loadMood()
    })
  },

  async loadMood() {
    const res = await getMoodAll()
    if (!res.success || !res.data?.items?.length) {
      this.setData({ moodScore: null, moodDesc: '' })
      return
    }
    const sorted = [...res.data.items].sort((a, b) => b.dateKey.localeCompare(a.dateKey))
    const m = sorted[0]
    const score = m.emotionScore
    const desc = ((m.summary || m.diary || '') as string).trim() || '暂无描述'
    this.setData({
      moodScore: score != null ? Number(score) : null,
      moodDesc: desc,
    })
  },

  goPoints() {
    wx.navigateTo({ url: '/pages/point-records/point-records' })
  },

  openSettings() {
    this.setData({ showSettings: true })
  },

  closeSettings() {
    this.setData({ showSettings: false })
  },

  noop() {},

  goReports() {
    this.setData({ showSettings: false })
    wx.navigateTo({ url: '/pages/report-list/report-list' })
  },

  openPwd() {
    this.setData({ showPwd: true, pwd0: '', pwd1: '', pwd2: '', pwdError: '' })
  },

  closePwd() {
    this.setData({ showPwd: false })
  },

  onPwd0(e: WechatMiniprogram.Input) {
    this.setData({ pwd0: e.detail.value })
  },
  onPwd1(e: WechatMiniprogram.Input) {
    this.setData({ pwd1: e.detail.value })
  },
  onPwd2(e: WechatMiniprogram.Input) {
    this.setData({ pwd2: e.detail.value })
  },

  async submitPwd() {
    const { pwd0, pwd1, pwd2 } = this.data
    if (!pwd0 || !pwd1 || !pwd2) {
      this.setData({ pwdError: '请填写全部字段' })
      return
    }
    if (pwd1 !== pwd2) {
      this.setData({ pwdError: '两次新密码不一致' })
      return
    }
    this.setData({ pwdLoading: true, pwdError: '' })
    try {
      await changePassword({ password: pwd0, newPassword: pwd1, confirmPassword: pwd2 })
      wx.showToast({ title: '修改成功' })
      this.setData({ showPwd: false })
    } catch (e: unknown) {
      this.setData({
        pwdError: e instanceof Error ? e.message : '修改失败',
      })
    } finally {
      this.setData({ pwdLoading: false })
    }
  },

  logout() {
    userInfoStore.logout()
    this.setData({ showSettings: false })
    wx.reLaunch({ url: '/pages/launcher/launcher' })
  },

})
