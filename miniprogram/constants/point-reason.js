"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pointReasonLabel = exports.POINT_REASON_LABELS = void 0;
/** 与 vue3-src/enums PointReason 值一致 */
exports.POINT_REASON_LABELS = {
    daily: '每日签到',
    task_checkin: '任务打卡',
    mood_record: '记录心情',
    checkin_streak: '连续打卡奖励',
};
function pointReasonLabel(reason) {
    var _a;
    return (_a = exports.POINT_REASON_LABELS[reason]) !== null && _a !== void 0 ? _a : reason;
}
exports.pointReasonLabel = pointReasonLabel;
