"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.syncNickName = exports.syncAvatarFromWxTempFile = exports.isUserProfileComplete = exports.parseAvatarUrlFromUploadResponse = void 0;
const user_1 = require("../api/user");
const userinfo_1 = require("../stores/userinfo");
function pickStr(v) {
    return typeof v === 'string' ? v : '';
}
/** 从 /upload/avatar 响应解析可访问的头像 URL */
function parseAvatarUrlFromUploadResponse(res) {
    var _a;
    const sc = (_a = res.statusCode) !== null && _a !== void 0 ? _a : res.code;
    if (sc !== undefined && sc !== 200 && sc !== 201)
        return null;
    const wrap = res.data;
    const d = wrap && typeof wrap === 'object'
        ? wrap
        : res;
    const base = pickStr(d.baseurl || d.baseUrl || res.baseurl || res.baseUrl).replace(/\/$/, '');
    const path = pickStr(d.filepath || d.filePath || res.filepath || res.filePath).replace(/^\//, '');
    if (base && path)
        return `${base}/${path}`;
    const direct = pickStr(d.url || d.avatarUrl || res.url);
    return direct || null;
}
exports.parseAvatarUrlFromUploadResponse = parseAvatarUrlFromUploadResponse;
/** 已同时存在非空头像 URL 与昵称（与后端资料一致） */
function isUserProfileComplete() {
    const u = userinfo_1.userInfoStore.userInfo;
    if (!u)
        return false;
    const nick = (u.nickName || '').trim();
    const av = (u.avatarUrl || '').trim();
    return nick.length > 0 && av.length > 0;
}
exports.isUserProfileComplete = isUserProfileComplete;
async function syncAvatarFromWxTempFile(tempPath) {
    const uid = userinfo_1.userInfoStore.userId;
    if (!uid)
        throw new Error('未登录');
    const res = await (0, user_1.uploadAvatar)(tempPath);
    const url = parseAvatarUrlFromUploadResponse(res);
    if (!url)
        throw new Error('头像上传失败');
    await (0, user_1.updateUser)(uid, { avatarUrl: url });
    userinfo_1.userInfoStore.mergeUserPatch({ avatarUrl: url });
    return url;
}
exports.syncAvatarFromWxTempFile = syncAvatarFromWxTempFile;
async function syncNickName(nickName) {
    const uid = userinfo_1.userInfoStore.userId;
    if (!uid)
        throw new Error('未登录');
    const n = nickName.trim();
    if (!n)
        throw new Error('请输入昵称');
    await (0, user_1.updateUser)(uid, { nickName: n });
    userinfo_1.userInfoStore.mergeUserPatch({ nickName: n });
}
exports.syncNickName = syncNickName;
