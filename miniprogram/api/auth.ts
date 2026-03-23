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
