"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getPersonaChannelByMode = void 0;
/**
 * 根据 mode 获取 channel 参数（与 vue3-src/utils/channel.ts 一致）
 */
function getPersonaChannelByMode(mode) {
    const channelMap = {
        Assessment: 'MuleRun-assessment',
        Companion: 'MuleRun-companion',
        ChatTest: 'MuleRun-chat-test',
        Chat: 'Chat',
    };
    return channelMap[mode] || '';
}
exports.getPersonaChannelByMode = getPersonaChannelByMode;
