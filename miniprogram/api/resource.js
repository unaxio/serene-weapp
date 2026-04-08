"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getResourceDetail = exports.getResourceList = void 0;
const request_1 = __importDefault(require("../utils/request"));
function getResourceList(params) {
    const q = {};
    if (params === null || params === void 0 ? void 0 : params.page)
        q.page = String(params.page);
    if (params === null || params === void 0 ? void 0 : params.pageSize)
        q.pageSize = String(params.pageSize);
    if (params === null || params === void 0 ? void 0 : params.keyword)
        q.keyword = params.keyword;
    const qs = Object.keys(q)
        .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(q[k])}`)
        .join('&');
    const groupUrl = '/resource/group/default';
    return request_1.default.get(qs ? `${groupUrl}?${qs}` : groupUrl);
}
exports.getResourceList = getResourceList;
function getResourceDetail(resourceId, query) {
    let url = `/resource/${resourceId}`;
    if ((query === null || query === void 0 ? void 0 : query.long) !== undefined) {
        url += `?long=${query.long}`;
    }
    return request_1.default.get(url);
}
exports.getResourceDetail = getResourceDetail;
