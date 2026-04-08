"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.redeemVipCode = exports.wxBindPhone = exports.submitQuestionnaire = exports.wxAuthCodeLogin = exports.checkAuthStatus = void 0;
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
/** POST /auth/wx_bind_phone — body: 微信 getPhoneNumber 返回的 code（需登录 JWT） */
function wxBindPhone(code) {
    return request_1.default.post('/auth/wx_bind_phone', { code });
}
exports.wxBindPhone = wxBindPhone;
/** GET /auth/vip/redeem?code= — 兑换会员码，成功后需再拉 /auth/status */
function redeemVipCode(code) {
    return request_1.default.get('/auth/vip/redeem', { params: { code } });
}
exports.redeemVipCode = redeemVipCode;
