/** 日期 key yyyyMMdd，与 Vue schedule store 一致 */
export function formatDateKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}${m}${d}`
}

export function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

export function getMondayWeekDates(base: Date): Date[] {
  const day = new Date(base.getFullYear(), base.getMonth(), base.getDate())
  const dow = day.getDay()
  const daysToMonday = dow === 0 ? 6 : dow - 1
  const monday = new Date(day)
  monday.setDate(day.getDate() - daysToMonday)
  return Array.from({ length: 7 }, (_, i) => {
    const x = new Date(monday)
    x.setDate(monday.getDate() + i)
    return x
  })
}

export function sameLocalDay(a: Date, b: Date): boolean {
  return formatDateKey(a) === formatDateKey(b)
}

export function toCheckinTimeString(selectedDay: Date): string {
  const d = startOfLocalDay(selectedDay)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}T00:00:00.000+08:00`
}
