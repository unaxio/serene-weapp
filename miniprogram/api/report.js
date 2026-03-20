"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getConversationReport = void 0;
const request_1 = __importDefault(require("../utils/request"));
const common_1 = require("../utils/common");
async function getConversationReport(page, pageSize) {
    try {
        const res = await request_1.default.get(`/conversation-report?page=${page}&pageSize=${pageSize}`);
        if (res.statusCode !== undefined && res.statusCode !== 200) {
            return { success: false };
        }
        return { success: true, data: res.data };
    }
    catch (error) {
        (0, common_1.printError)('[API] getConversationReport', error);
        return { success: false };
    }
}
exports.getConversationReport = getConversationReport;
