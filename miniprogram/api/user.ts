import { API_BASE_URL } from '../config/env'
import { getToken } from '../utils/storage'
import request from '../utils/request'

/** 上传头像，响应体与后端约定（可能为 JSON 字符串） */
export function uploadAvatar(filePath: string): Promise<Record<string, unknown>> {
  const base = API_BASE_URL.replace(/\/$/, '')
  const token = getToken()
  return new Promise((resolve, reject) => {
    wx.uploadFile({
      url: `${base}/upload/avatar`,
      filePath,
      name: 'file',
      header: token ? { Authorization: `Bearer ${token}` } : {},
      success(res) {
        try {
          const raw = res.data
          const data = typeof raw === 'string' ? (JSON.parse(raw) as Record<string, unknown>) : (raw as Record<string, unknown>)
          resolve(data || {})
        } catch (e) {
          reject(e instanceof Error ? e : new Error('解析上传结果失败'))
        }
      },
      fail(err) {
        reject(new Error(err.errMsg || '上传失败'))
      },
    })
  })
}

/** POST /users/:id — 与历史 Vue service.updateUserInfo 对齐 */
export function updateUser(userId: string, body: Record<string, unknown>): Promise<unknown> {
  return request.post(`/users/${userId}`, body)
}
