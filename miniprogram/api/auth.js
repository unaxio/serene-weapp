"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.submitQuestionnaire = exports.wxAuthCodeLogin = exports.checkAuthStatus = void 0;
const request_1 = __importDefault(require("../utils/request"));
/** GET /auth/status — 返回体可能是 { statusCode, data } 或直接为用户信息 */
function checkAuthStatus() {
    return request_1.default.get('/auth/status');
}
exports.checkAuthStatus = checkAuthStatus;
/** GET /auth/wx_login?code= — 小程序 wx.login 拿到的 code */
function wxAuthCodeLogin(code) {
    return request_1.default.get(`/auth/wx_login?code=${encodeURIComponent(code)}`);
}
exports.wxAuthCodeLogin = wxAuthCodeLogin;
function submitQuestionnaire(body) {
    return request_1.default.post('/auth/questionnaire', body);
}
exports.submitQuestionnaire = submitQuestionnaire;
