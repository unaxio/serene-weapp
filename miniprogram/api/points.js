"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getPointRecords = void 0;
const request_1 = __importDefault(require("../utils/request"));
function getPointRecords(page = 1, pageSize = 20) {
    return request_1.default.get(`/points/records?page=${page}&pageSize=${pageSize}`);
}
exports.getPointRecords = getPointRecords;
