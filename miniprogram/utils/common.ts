export function debugPrint(...args: unknown[]) {
  console.log(...args)
}

export function printError(...args: unknown[]) {
  console.error(...args)
}

/** 鉴权链路专用：全局递增序号，便于对照「预期顺序」文档。在 App.onLaunch 开头调用 resetAuthLogSequence()。 */
let authLogSeq = 0

export function resetAuthLogSequence() {
  authLogSeq = 0
}

export function authLog(...args: unknown[]) {
  authLogSeq += 1
  const n = String(authLogSeq).padStart(2, '0')
  console.log(`[auth#${n}]`, ...args)
}
