"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.changePassword = exports.submitQuestionnaire = exports.register = exports.login = exports.checkAuthStatus = void 0;
const request_1 = __importDefault(require("../utils/request"));
function checkAuthStatus() {
    return request_1.default.get('/auth/status');
}
exports.checkAuthStatus = checkAuthStatus;
function login(username, password) {
    const data = { username, password };
    return request_1.default.post('/auth/login', data);
}
exports.login = login;
function register(params) {
    return request_1.default.post('/users/create', params);
}
exports.register = register;
function submitQuestionnaire(body) {
    return request_1.default.post('/auth/questionnaire', body);
}
exports.submitQuestionnaire = submitQuestionnaire;
function changePassword(params) {
    return request_1.default.post('/auth/change-password', params);
}
exports.changePassword = changePassword;
