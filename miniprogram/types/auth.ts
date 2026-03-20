export interface AuthStatusResponse {
  statusCode: number
  message: string
  data?: AuthUserData
}

export interface AuthUserData {
  id: string
  points: number
  username: string
  role: string
  ttl: number
  nickName?: string
  gender?: 'male' | 'female' | 'other' | 'secret'
  birthday?: string
  questionnaireResult?: unknown
}

export interface LoginRequest {
  username: string
  password: string
}

export interface LoginResponse {
  statusCode: number
  message: string
  data?: LoginData
}

export interface LoginData {
  id: string
  points: number
  username?: string
  role?: string
  access_token: string
  nickName?: string
  gender?: 'male' | 'female' | 'other' | 'secret'
  birthday?: string
}

export interface RegisterRequest {
  username: string
  password: string
  inviteCode: string
}

export interface RegisterResponse {
  statusCode: number
  message?: string
}
