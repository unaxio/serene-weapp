"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getChatHistory = exports.onceAssessReport = exports.chatReplyStream = void 0;
const request_1 = __importDefault(require("../utils/request"));
const sse_wx_1 = require("../utils/sse-wx");
function chatReplyStream(body, onEvent, onError, onDone) {
    return (0, sse_wx_1.createSSEConnection)('/assistant/chat', body, onEvent, onError, onDone);
}
exports.chatReplyStream = chatReplyStream;
function onceAssessReport(data) {
    return request_1.default.post('/assistant/report', data, { timeout: 300000 });
}
exports.onceAssessReport = onceAssessReport;
function getChatHistory(conversationId, limit = 20, firstId) {
    const params = { conversationId, limit };
    if (firstId)
        params.firstId = firstId;
    return request_1.default.get('/assistant/history', { params });
}
exports.getChatHistory = getChatHistory;
