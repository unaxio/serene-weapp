import request from '../utils/request'
import type {
  AuthStatusResponse,
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegisterResponse,
} from '../types/auth'

export function checkAuthStatus(): Promise<AuthStatusResponse> {
  return request.get<AuthStatusResponse>('/auth/status')
}

export function login(username: string, password: string): Promise<LoginResponse> {
  const data: LoginRequest = { username, password }
  return request.post<LoginResponse>('/auth/login', data)
}

export function register(params: RegisterRequest): Promise<RegisterResponse> {
  return request.post<RegisterResponse>('/users/create', params)
}

export function submitQuestionnaire(
  body: Record<string, unknown>
): Promise<{ statusCode: number; message?: string }> {
  return request.post('/auth/questionnaire', body)
}

export function changePassword(params: {
  password: string
  newPassword: string
  confirmPassword: string
}): Promise<{ statusCode?: number; message?: string }> {
  return request.post('/auth/change-password', params)
}
