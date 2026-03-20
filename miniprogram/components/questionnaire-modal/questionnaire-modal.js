"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const onboarding_1 = require("../../data/onboarding");
Component({
    properties: {
        visible: { type: Boolean, value: false },
    },
    data: {
        currentIndex: 0,
        dots: [],
        currentQuestion: null,
        isLast: false,
        canNext: false,
        /** optionId -> true */
        selectedMap: {},
        /** questionId -> selected option ids */
        answers: {},
    },
    lifetimes: {
        attached() {
            const n = onboarding_1.onboardingQuestionnaire.questions.length;
            this.setData({ dots: Array.from({ length: n }, (_, i) => i) });
        },
    },
    observers: {
        visible(v) {
            if (v) {
                this.setData({
                    currentIndex: 0,
                    selectedMap: {},
                    answers: {},
                });
                this.refreshQuestion();
            }
        },
        currentIndex() {
            this.refreshQuestion();
        },
    },
    methods: {
        refreshQuestion() {
            const i = this.data.currentIndex;
            const q = onboarding_1.onboardingQuestionnaire.questions[i];
            const isLast = i === onboarding_1.onboardingQuestionnaire.questions.length - 1;
            const selected = this.data.answers[(q === null || q === void 0 ? void 0 : q.id) || ''] || [];
            const selectedMap = {};
            selected.forEach((id) => {
                selectedMap[id] = true;
            });
            let canNext = false;
            if (q) {
                if (q.type === 'single')
                    canNext = selected.length === 1;
                else
                    canNext = selected.length > 0;
            }
            this.setData({
                currentQuestion: q || null,
                isLast,
                selectedMap,
                canNext,
            });
        },
        onBack() {
            if (this.data.currentIndex <= 0)
                return;
            this.setData({ currentIndex: this.data.currentIndex - 1 });
        },
        onToggleOption(e) {
            const id = e.currentTarget.dataset.id;
            if (!id || !this.data.currentQuestion)
                return;
            const qid = this.data.currentQuestion.id;
            const q = this.data.currentQuestion;
            const prev = { ...(this.data.answers[qid] ? { [qid]: [...this.data.answers[qid]] } : {}) };
            let next = [...(prev[qid] || [])];
            if (q.type === 'single') {
                next = [id];
            }
            else {
                const idx = next.indexOf(id);
                if (idx >= 0)
                    next.splice(idx, 1);
                else
                    next.push(id);
            }
            const answers = { ...this.data.answers, [qid]: next };
            this.setData({ answers });
            this.refreshQuestion();
        },
        onNext() {
            if (!this.data.canNext)
                return;
            if (this.data.isLast) {
                const out = {};
                Object.keys(this.data.answers).forEach((k) => {
                    out[k] = [...this.data.answers[k]];
                });
                this.triggerEvent('complete', { answers: out });
                return;
            }
            this.setData({ currentIndex: this.data.currentIndex + 1 });
        },
    },
});
