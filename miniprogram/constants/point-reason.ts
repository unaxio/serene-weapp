/** 与 vue3-src/enums PointReason 值一致 */
export const POINT_REASON_LABELS: Record<string, string> = {
  daily: '每日签到',
  task_checkin: '任务打卡',
  mood_record: '记录心情',
  checkin_streak: '连续打卡奖励',
}

export function pointReasonLabel(reason: string): string {
  return POINT_REASON_LABELS[reason] ?? reason
}
