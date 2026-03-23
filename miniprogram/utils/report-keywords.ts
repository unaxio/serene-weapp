/** 与 vue3 chat-api getKeywordList 一致 */
export function getKeywordListFromString(keywords?: string): string[] {
  if (!keywords || keywords.length === 0) return []
  const normalized = keywords.replace(/、/g, ',')
  return normalized
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
}
