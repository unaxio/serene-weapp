import { userInfoStore } from '../stores/userinfo'
import { isVipMemberByExpiresAt } from './vip'

/** 当前是否有效会员（与 userInfoStore.isVipMember 一致，便于按需单独 import） */
export function isCurrentUserVip(): boolean {
  return isVipMemberByExpiresAt(userInfoStore.userInfo?.vipExpiresAt)
}

/**
 * 非会员时弹出提示，可选「去兑换」跳转兑换页。
 * @returns 已是会员为 true；本单操作因未开通被拦截为 false（含用户点「去兑换」）。
 */
export function openVipGuardPromise(options?: { content?: string }): Promise<boolean> {
  if (isCurrentUserVip()) return Promise.resolve(true)
  return new Promise((resolve) => {
    wx.showModal({
      title: '需要会员',
      content: options?.content ?? '请先兑换会员码后再使用。',
      confirmText: '去兑换',
      cancelText: '取消',
      success: (res) => {
        if (res.confirm) {
          wx.navigateTo({ url: '/pages/vip-redeem/vip-redeem' })
        }
        resolve(false)
      },
      fail: () => resolve(false),
    })
  })
}
