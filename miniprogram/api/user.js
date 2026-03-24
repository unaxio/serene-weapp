"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateUser = exports.uploadAvatar = void 0;
const env_1 = require("../config/env");
const storage_1 = require("../utils/storage");
const request_1 = __importDefault(require("../utils/request"));
/** 上传头像，响应体与后端约定（可能为 JSON 字符串） */
function uploadAvatar(filePath) {
    const base = env_1.API_BASE_URL.replace(/\/$/, '');
    const token = (0, storage_1.getToken)();
    return new Promise((resolve, reject) => {
        wx.uploadFile({
            url: `${base}/upload/avatar`,
            filePath,
            name: 'file',
            header: token ? { Authorization: `Bearer ${token}` } : {},
            success(res) {
                try {
                    const raw = res.data;
                    const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
                    resolve(data || {});
                }
                catch (e) {
                    reject(e instanceof Error ? e : new Error('解析上传结果失败'));
                }
            },
            fail(err) {
                reject(new Error(err.errMsg || '上传失败'));
            },
        });
    });
}
exports.uploadAvatar = uploadAvatar;
/** POST /users/:id — 与历史 Vue service.updateUserInfo 对齐 */
function updateUser(userId, body) {
    return request_1.default.post(`/users/${userId}`, body);
}
exports.updateUser = updateUser;
