/**
 * 根据 mode 获取 channel 参数（与 vue3-src/utils/channel.ts 一致）
 */
export function getPersonaChannelByMode(mode: string): string {
  const channelMap: Record<string, string> = {
    Assessment: 'MuleRun-assessment',
    Companion: 'MuleRun-companion',
    ChatTest: 'MuleRun-chat-test',
    Chat: 'Chat',
  }
  return channelMap[mode] || ''
}
