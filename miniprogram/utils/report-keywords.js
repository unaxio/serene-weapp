"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getKeywordListFromString = void 0;
/** 与 vue3 chat-api getKeywordList 一致 */
function getKeywordListFromString(keywords) {
    if (!keywords || keywords.length === 0)
        return [];
    const normalized = keywords.replace(/、/g, ',');
    return normalized
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
}
exports.getKeywordListFromString = getKeywordListFromString;
