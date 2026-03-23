/** 与 vue3-src/composables/useMoods.ts 一致：分数档位与图标 */

export const MOOD_OPTION_SCORES = [30, 50, 70, 90] as const

export type MoodOptionMeta = {
  src: string
  label: string
  score: number
}

export const MOOD_OPTIONS: MoodOptionMeta[] = [
  { src: '/assets/images/mood_bad.png', label: '不开心', score: 30 },
  { src: '/assets/images/mood_neutral.png', label: '一般', score: 50 },
  { src: '/assets/images/mood_good.png', label: '不错', score: 70 },
  { src: '/assets/images/mood_happy.png', label: '非常好', score: 90 },
]

export function getMoodOptionByScore(score: number): MoodOptionMeta {
  const s = Math.max(0, Math.min(100, Math.round(Number(score) || 0)))
  if (s < 45) return MOOD_OPTIONS[0]
  if (s < 60) return MOOD_OPTIONS[1]
  if (s < 80) return MOOD_OPTIONS[2]
  return MOOD_OPTIONS[3]
}

export function getMoodIconPathForScore(score: number | null | undefined): string {
  return getMoodOptionByScore(score ?? 50).src
}
