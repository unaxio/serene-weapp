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

/**
 * 记录心情（upsert），与 vue3-src/api/mood.ts recordMoodApi 一致
 * POST /mood/record
 */
export async function recordMoodApi(params: {
  dateKey: string
  emotionScore?: number
  diary?: string
}): Promise<{ success: boolean; data?: MoodItem }> {
  try {
    const response = await request.post<
      MoodItem & { statusCode?: number; data?: MoodItem; message?: string }
    >('/mood/record', {
      dateKey: params.dateKey,
      emotionScore: params.emotionScore,
      diary: params.diary,
    })
    if (response && typeof response === 'object' && 'statusCode' in response) {
      const r = response as { statusCode?: number; data?: MoodItem }
      return {
        success: r.statusCode === 200,
        data: r.data,
      }
    }
    return { success: true, data: response as MoodItem }
  } catch (error) {
    printError('[API] recordMoodApi', error)
    return { success: false }
  }
}
