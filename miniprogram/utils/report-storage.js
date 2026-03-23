"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.clearReportDetailPayload = exports.writeReportDetailPayload = exports.readReportDetailPayload = exports.REPORT_FLOW_DONE_KEY = exports.REPORT_DETAIL_PAYLOAD_KEY = void 0;
exports.REPORT_DETAIL_PAYLOAD_KEY = 'SERENE_REPORT_DETAIL_V1';
exports.REPORT_FLOW_DONE_KEY = 'SERENE_REPORT_FLOW_DONE_V1';
function readReportDetailPayload() {
    try {
        const raw = wx.getStorageSync(exports.REPORT_DETAIL_PAYLOAD_KEY);
        if (!raw || !raw.report)
            return null;
        return raw;
    }
    catch (_a) {
        return null;
    }
}
exports.readReportDetailPayload = readReportDetailPayload;
function writeReportDetailPayload(payload) {
    wx.setStorageSync(exports.REPORT_DETAIL_PAYLOAD_KEY, payload);
}
exports.writeReportDetailPayload = writeReportDetailPayload;
function clearReportDetailPayload() {
    try {
        wx.removeStorageSync(exports.REPORT_DETAIL_PAYLOAD_KEY);
    }
    catch (_a) {
        /* ignore */
    }
}
exports.clearReportDetailPayload = clearReportDetailPayload;
