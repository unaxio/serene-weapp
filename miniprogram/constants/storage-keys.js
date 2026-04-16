"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.STORAGE_LOCK_SCREEN_CONTINUE_PLAY = exports.STORAGE_SERENE_OFFLINE = exports.STORAGE_USER_ID = exports.STORAGE_TOKEN = void 0;
/** JWT，与 wx storage 约定 */
exports.STORAGE_TOKEN = 'token';
exports.STORAGE_USER_ID = 'user_id';
/** 设置页「退出登录」后本地标记：为真时视为未绑手机（仍保留 token） */
exports.STORAGE_SERENE_OFFLINE = 'serene_offline';
/** 设置页「锁屏继续播放」开关：默认开启 */
exports.STORAGE_LOCK_SCREEN_CONTINUE_PLAY = 'lock_screen_continue_play';
