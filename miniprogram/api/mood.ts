import request from '../utils/request'
import { printError } from '../utils/common'

export interface MoodItem {
  dateKey: string
  emotionScore?: number
  summary?: string
  diary?: string
  keywords?: string[] | string
}

export interface MoodAllData {
  items: MoodItem[]
}

export async function getMoodAll(): Promise<{
  success: boolean
  data: MoodAllData | null
  message?: string
}> {
  try {
    const response = await request.get<{ statusCode?: number; data?: MoodAllData; message?: string }>(
      '/mood/all'
    )
    if (response.statusCode !== undefined) {
      return {
        success: response.statusCode === 200,
        message: response.message,
        data: response.data ?? null,
      }
    }
    return { success: true, data: (response as { data?: MoodAllData }).data ?? null }
  } catch (error) {
    printError('[API] getMoodAll', error)
    return { success: false, data: null }
  }
}
