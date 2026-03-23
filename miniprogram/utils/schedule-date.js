"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toCheckinTimeString = exports.sameLocalDay = exports.getMondayWeekDates = exports.startOfLocalDay = exports.formatDateKey = void 0;
/** 日期 key yyyyMMdd，与 Vue schedule store 一致 */
function formatDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}${m}${d}`;
}
exports.formatDateKey = formatDateKey;
function startOfLocalDay(d) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
exports.startOfLocalDay = startOfLocalDay;
function getMondayWeekDates(base) {
    const day = new Date(base.getFullYear(), base.getMonth(), base.getDate());
    const dow = day.getDay();
    const daysToMonday = dow === 0 ? 6 : dow - 1;
    const monday = new Date(day);
    monday.setDate(day.getDate() - daysToMonday);
    return Array.from({ length: 7 }, (_, i) => {
        const x = new Date(monday);
        x.setDate(monday.getDate() + i);
        return x;
    });
}
exports.getMondayWeekDates = getMondayWeekDates;
function sameLocalDay(a, b) {
    return formatDateKey(a) === formatDateKey(b);
}
exports.sameLocalDay = sameLocalDay;
function toCheckinTimeString(selectedDay) {
    const d = startOfLocalDay(selectedDay);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}T00:00:00.000+08:00`;
}
exports.toCheckinTimeString = toCheckinTimeString;
