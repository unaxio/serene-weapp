"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getTag1List = void 0;
const request_1 = __importDefault(require("../utils/request"));
function getTag1List() {
    return request_1.default.get('/resource-tag1');
}
exports.getTag1List = getTag1List;
