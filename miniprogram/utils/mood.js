"use strict";
/** 与 vue3-src/composables/useMoods.ts 一致：分数档位与图标 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.getMoodIconPathForScore = exports.getMoodOptionByScore = exports.MOOD_OPTIONS = exports.MOOD_OPTION_SCORES = void 0;
exports.MOOD_OPTION_SCORES = [30, 50, 70, 90];
exports.MOOD_OPTIONS = [
    { src: '/assets/images/mood_bad.png', label: '不开心', score: 30 },
    { src: '/assets/images/mood_neutral.png', label: '一般', score: 50 },
    { src: '/assets/images/mood_good.png', label: '不错', score: 70 },
    { src: '/assets/images/mood_happy.png', label: '非常好', score: 90 },
];
function getMoodOptionByScore(score) {
    const s = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
    if (s < 45)
        return exports.MOOD_OPTIONS[0];
    if (s < 60)
        return exports.MOOD_OPTIONS[1];
    if (s < 80)
        return exports.MOOD_OPTIONS[2];
    return exports.MOOD_OPTIONS[3];
}
exports.getMoodOptionByScore = getMoodOptionByScore;
function getMoodIconPathForScore(score) {
    return getMoodOptionByScore(score !== null && score !== void 0 ? score : 50).src;
}
exports.getMoodIconPathForScore = getMoodIconPathForScore;
