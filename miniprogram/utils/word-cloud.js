"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildSimpleWordCloud = void 0;
const COLORS = ['#F57C00', '#1976D2', '#D32F2F', '#7B1FA2', '#86909c', '#388E3C', '#6962ff'];
function buildSimpleWordCloud(words) {
    const uniq = [...new Set(words.map((w) => w.trim()).filter(Boolean))];
    if (uniq.length === 0)
        return [];
    const sorted = [...uniq].sort((a, b) => b.length - a.length);
    const n = sorted.length;
    const items = [];
    for (let i = 0; i < n; i++) {
        const t = n <= 1 ? 0 : i / (n - 1);
        let fontSize = Math.round(42 - t * 20);
        let left = 50;
        let top = 46;
        if (i > 0) {
            const angle = i * 2.399963229728653; // ~137.5° 黄金角（弧度）
            const r = Math.min(40, 8 + Math.sqrt(i) * 10);
            left = 50 + r * Math.cos(angle);
            top = 46 + r * Math.sin(angle) * 0.72;
            left = Math.max(6, Math.min(94, left));
            top = Math.max(8, Math.min(84, top));
            fontSize = Math.max(22, fontSize - 6);
        }
        else {
            fontSize = Math.min(48, Math.max(36, fontSize));
        }
        items.push({
            text: sorted[i],
            left: Math.round(left * 10) / 10,
            top: Math.round(top * 10) / 10,
            fontSize,
            color: COLORS[i % COLORS.length],
            zIndex: 30 - i,
        });
    }
    return items;
}
exports.buildSimpleWordCloud = buildSimpleWordCloud;
