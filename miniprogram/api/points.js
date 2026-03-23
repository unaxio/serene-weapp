"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getPointRecords = void 0;
const request_1 = __importDefault(require("../utils/request"));
const common_1 = require("../utils/common");
/**
 * GET /points/records?page=&pageSize=
 */
async function getPointRecords(page, pageSize) {
    try {
        const res = await request_1.default.get(`/points/records?page=${page}&pageSize=${pageSize}`);
        if (res.statusCode !== undefined && res.statusCode !== 200) {
            return { success: false };
        }
        return { success: true, data: res.data };
    }
    catch (error) {
        (0, common_1.printError)('[API] getPointRecords', error);
        return { success: false };
    }
}
exports.getPointRecords = getPointRecords;
