/** /auth/status 中用户信息（字段随后端 toObject 可能增减） */
export interface AuthUserData {
  id: string
  points?: number
  username?: string
  role?: string
  ttl?: number
  nickName?: string
  gender?: 'male' | 'female' | 'other' | 'secret'
  birthday?: string
  questionnaireResult?: unknown
  agreementVersions?: Record<string, number>
  /** 绑定微信手机号后由服务端写入；无则视为游客态 */
  phone?: string
  avatarUrl?: string
  avatar_url?: string
  /** 会员到期时间 ISO8601；缺失或已过期表示非会员 */
  vipExpiresAt?: string
}

/** 兼容包装：{ statusCode, data } */
export interface AuthStatusResponse {
  statusCode?: number
  message?: string
  data?: AuthUserData
}

/** wx_login 返回 */
export interface WxLoginResponse {
  access_token?: string
}
