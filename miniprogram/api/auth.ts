import request from '../utils/request'

/** GET /auth/status — 返回体可能是 { statusCode, data } 或直接为用户信息 */
export function checkAuthStatus(): Promise<unknown> {
  return request.get<unknown>('/auth/status')
}

/** GET /auth/wx_login?code= — 小程序 wx.login 拿到的 code */
export function wxAuthCodeLogin(code: string): Promise<unknown> {
  return request.get<unknown>(`/auth/wx_login?code=${encodeURIComponent(code)}`)
}

export function submitQuestionnaire(
  body: Record<string, unknown>
): Promise<{ statusCode?: number; message?: string }> {
  return request.post('/auth/questionnaire', body)
}

/** POST /auth/wx_bind_phone — body: 微信 getPhoneNumber 返回的 code（需登录 JWT） */
export function wxBindPhone(code: string): Promise<unknown> {
  return request.post('/auth/wx_bind_phone', { code })
}

/** GET /auth/vip/redeem?code= — 兑换会员码，成功后需再拉 /auth/status */
export function redeemVipCode(code: string): Promise<unknown> {
  return request.get<unknown>('/auth/vip/redeem', { params: { code } })
}
