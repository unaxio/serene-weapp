"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatVipStatusForDisplay = exports.isVipMemberByExpiresAt = void 0;
/**
 * 会员有效期判断（与 /auth/status 的 vipExpiresAt ISO 字符串对齐）。
 * 缺失、无法解析、或已过期（含 Unix 纪元占位）均视为非会员。
 */
function isVipMemberByExpiresAt(vipExpiresAt) {
    if (vipExpiresAt == null)
        return false;
    const s = String(vipExpiresAt).trim();
    if (!s)
        return false;
    const t = Date.parse(s);
    if (!Number.isFinite(t))
        return false;
    return t > Date.now();
}
exports.isVipMemberByExpiresAt = isVipMemberByExpiresAt;
/** 兑换页、个人中心等展示用 */
function formatVipStatusForDisplay(vipExpiresAt) {
    if (vipExpiresAt == null)
        return '当前非会员';
    const s = String(vipExpiresAt).trim();
    if (!s)
        return '当前非会员';
    const t = Date.parse(s);
    if (!Number.isFinite(t))
        return '当前非会员';
    if (t <= Date.now())
        return '会员已过期';
    const d = new Date(t);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    const day = d.getDate();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `会员有效期至 ${y}年${m}月${day}日 ${hh}:${mm}`;
}
exports.formatVipStatusForDisplay = formatVipStatusForDisplay;
