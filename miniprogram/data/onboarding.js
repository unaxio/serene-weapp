"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.onboardingQuestionnaire = void 0;
/** 与 vue3-src/data/onboardingQuestionnaire 一致（仅中文） */
exports.onboardingQuestionnaire = {
    id: 'onboarding_v1',
    questions: [
        {
            id: 'recent_feeling',
            title: '最近主要的情绪感受是？',
            type: 'single',
            layout: 'singleColumn',
            options: [
                { id: 'happy', text: '心情愉悦，充满能量', leadingEmoji: '😊' },
                { id: 'sad', text: '情绪低落，莫名想哭', leadingEmoji: '😢' },
                { id: 'angry', text: '感到烦躁，容易愤怒', leadingEmoji: '😠' },
                { id: 'anxious', text: '担心紧张，心神不宁', leadingEmoji: '😰' },
                { id: 'regret', text: '心存遗憾，自我责备', leadingEmoji: '😔' },
                { id: 'surprised', text: '感到吃惊，难以平静', leadingEmoji: '😲' },
                { id: 'peaceful', text: '心态放松，情绪稳定', leadingEmoji: '😌' },
            ],
        },
        {
            id: 'problems',
            title: '有哪些问题在困扰你？',
            hint: '（可多选）',
            type: 'multiple',
            layout: 'doubleColumn',
            options: [
                { id: 'work_pressure', text: '工作压力' },
                { id: 'health', text: '身体健康' },
                { id: 'relationship', text: '人际矛盾' },
                { id: 'love', text: '情感困扰' },
                { id: 'self_doubt', text: '自我怀疑' },
                { id: 'future', text: '未来迷茫' },
                { id: 'sleep_issue', text: '睡眠不佳' },
                { id: 'social_anxiety', text: '社交焦虑' },
                { id: 'past_trauma', text: '过往心结' },
                { id: 'other_things', text: '其他心事' },
            ],
        },
        {
            id: 'expectations',
            title: '你希望在这里收获什么呢？',
            hint: '（可多选）',
            type: 'multiple',
            layout: 'doubleColumn',
            options: [
                { id: 'relieve_anxiety', text: '缓解焦虑' },
                { id: 'emotion_guide', text: '情绪疏导' },
                { id: 'relax', text: '解压放松' },
                { id: 'self_explore', text: '自我探索' },
                { id: 'sleep', text: '睡眠改善' },
                { id: 'relationship', text: '关系修复' },
                { id: 'growth', text: '个人成长' },
                { id: 'others', text: '其他期待' },
            ],
        },
    ],
};
