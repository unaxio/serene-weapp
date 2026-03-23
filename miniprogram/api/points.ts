import request from '../utils/request'
import { printError } from '../utils/common'

export interface PointRecordItem {
  id: string
  userId?: string
  reason: string
  amount: number
  createdAt: string
}

export interface PointRecordsData {
  items: PointRecordItem[]
  total: number
  page: number
  pageSize: number
}

/**
 * GET /points/records?page=&pageSize=
 */
export async function getPointRecords(
  page: number,
  pageSize: number
): Promise<{ success: boolean; data?: PointRecordsData }> {
  try {
    const res = await request.get<{ statusCode?: number; data: PointRecordsData }>(
      `/points/records?page=${page}&pageSize=${pageSize}`
    )
    if (res.statusCode !== undefined && res.statusCode !== 200) {
      return { success: false }
    }
    return { success: true, data: res.data }
  } catch (error) {
    printError('[API] getPointRecords', error)
    return { success: false }
  }
}
