"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildSimpleWordCloud = void 0;
const COLORS = ['#F57C00', '#1976D2', '#D32F2F', '#7B1FA2', '#86909c', '#388E3C', '#6962ff'];
function visualWeight(s) {
    let w = 0;
    for (let i = 0; i < s.length; i++) {
        w += /[\u4e00-\u9fa5]/.test(s[i]) ? 2 : 1;
    }
    return Math.max(w, 1);
}
/** 词块「占用半径」（百分比坐标）：略放大，碰撞时多留空隙，避免挤成一坨 */
function collisionRadiusPct(fontSize, text) {
    const v = visualWeight(text);
    return fontSize * v * 0.0108 + fontSize * 0.047 + 4.0;
}
/** 纵向略压扁：视觉上字偏高，碰撞判定稍严 */
function distPct(ax, ay, bx, by) {
    const dx = ax - bx;
    const dy = (ay - by) * 1.28;
    return Math.hypot(dx, dy);
}
/** 两词心间额外留白（百分比），减轻视觉挤在一起 */
const COLLISION_EXTRA_GAP = 0.55;
function fontRangeForCount(n) {
    if (n <= 1)
        return [58, 58];
    if (n === 2)
        return [52, 36];
    if (n <= 3)
        return [50, 32];
    if (n <= 5)
        return [46, 28];
    if (n <= 8)
        return [42, 26];
    if (n <= 12)
        return [38, 24];
    if (n <= 18)
        return [36, 24];
    return [34, 22];
}
function lengthFontScale(vLen) {
    if (vLen <= 8)
        return 1;
    if (vLen <= 12)
        return 0.9;
    if (vLen <= 16)
        return 0.8;
    if (vLen <= 22)
        return 0.72;
    return 0.64;
}
function spiralSpreadForCount(n) {
    if (n <= 3)
        return 9.8;
    if (n <= 6)
        return 11.6;
    if (n <= 10)
        return 13.4;
    if (n <= 15)
        return 15.2;
    return 16.8;
}
/** 词云容器：按实际纵向分布算高，少词时变矮；全局限幅 */
const WORDCLOUD_MIN_HEIGHT_RPX = 200;
const WORDCLOUD_MAX_HEIGHT_RPX = 520;
/** 垂直归一化：介于「全铺满」与「挤在中间」之间，略松一点 */
const V_BAND_LO = 26;
const V_BAND_HI = 74;
/**
 * 碰撞阶段仍以中部为锚点；结束后把各词 top 线性映射到 [V_BAND_LO, V_BAND_HI]。
 */
function normalizeVerticalTops(items) {
    const n = items.length;
    if (n === 0)
        return;
    if (n === 1) {
        items[0].top = 50;
        return;
    }
    const lo = Math.min(...items.map((i) => i.top));
    const hi = Math.max(...items.map((i) => i.top));
    const span = hi - lo;
    const band = V_BAND_HI - V_BAND_LO;
    if (span < 0.85) {
        items.forEach((it, idx) => {
            it.top = V_BAND_LO + (idx / (n - 1)) * band;
        });
    }
    else {
        for (const it of items) {
            it.top = V_BAND_LO + ((it.top - lo) / span) * band;
        }
    }
    for (const it of items) {
        it.top = Math.max(5, Math.min(95, Math.round(it.top * 10) / 10));
    }
}
/** 高度按词数 + 最大字号估算（归一化后不再用「百分比跨度」乘算，避免虚高） */
function computeBoxHeightRpx(items) {
    if (items.length === 0)
        return WORDCLOUD_MIN_HEIGHT_RPX;
    const n = items.length;
    const maxFs = Math.max(...items.map((i) => i.fontSize));
    const h = Math.round(122 + n * 18 + maxFs * 1.02);
    return Math.max(WORDCLOUD_MIN_HEIGHT_RPX, Math.min(WORDCLOUD_MAX_HEIGHT_RPX, h));
}
function buildSimpleWordCloud(words) {
    const uniq = [...new Set(words.map((w) => w.trim()).filter(Boolean))];
    if (uniq.length === 0) {
        return { items: [], boxHeightRpx: WORDCLOUD_MIN_HEIGHT_RPX };
    }
    const sorted = [...uniq].sort((a, b) => b.length - a.length);
    const n = sorted.length;
    const [maxPx, minPx] = fontRangeForCount(n);
    const spread = spiralSpreadForCount(n);
    const maxReach = n <= 4 ? 47 : n <= 10 ? 51 : 55;
    const items = [];
    const bubbles = [];
    for (let i = 0; i < n; i++) {
        const text = sorted[i];
        const t = n <= 1 ? 0 : i / (n - 1);
        const vLen = visualWeight(text);
        let fontSize = Math.round(maxPx - t * (maxPx - minPx));
        fontSize = Math.round(fontSize * lengthFontScale(vLen));
        fontSize = Math.max(minPx, Math.min(maxPx + 8, fontSize));
        let left = 50;
        let top = 48;
        if (i === 0) {
            const r0 = collisionRadiusPct(fontSize, text);
            bubbles.push({ left, top, r: r0 });
        }
        else {
            const myR = collisionRadiusPct(fontSize, text);
            const baseAngle = i * 2.399963229728653;
            let r = Math.min(maxReach, 6 + Math.sqrt(i) * spread * 1.04);
            let angle = baseAngle;
            const stepR = 2.35;
            let placed = false;
            for (let attempt = 0; attempt < 100; attempt++) {
                left = 50 + r * Math.cos(angle);
                top = 48 + r * Math.sin(angle) * 0.72;
                left = Math.max(6, Math.min(94, left));
                top = Math.max(8, Math.min(90, top));
                let ok = true;
                for (const b of bubbles) {
                    if (distPct(left, top, b.left, b.top) < myR + b.r + COLLISION_EXTRA_GAP) {
                        ok = false;
                        break;
                    }
                }
                if (ok) {
                    bubbles.push({ left, top, r: myR });
                    placed = true;
                    break;
                }
                r += stepR;
                if (r > maxReach + 8) {
                    r = 5 + Math.sqrt(i) * spread * 0.75;
                    angle += 0.55;
                }
                else if (attempt % 6 === 5) {
                    angle += 0.35;
                }
            }
            if (!placed) {
                r = maxReach + 4 + (i % 5) * 3;
                angle = baseAngle + i * 0.31;
                left = 50 + r * Math.cos(angle);
                top = 48 + r * Math.sin(angle) * 0.72;
                left = Math.max(6, Math.min(94, left));
                top = Math.max(8, Math.min(90, top));
                bubbles.push({ left, top, r: myR });
            }
        }
        items.push({
            text,
            left: Math.round(left * 10) / 10,
            top: Math.round(top * 10) / 10,
            fontSize,
            color: COLORS[i % COLORS.length],
            zIndex: 40 - i,
        });
    }
    normalizeVerticalTops(items);
    return { items, boxHeightRpx: computeBoxHeightRpx(items) };
}
exports.buildSimpleWordCloud = buildSimpleWordCloud;
