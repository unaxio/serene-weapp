"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
Component({
    properties: {
        visible: { type: Boolean, value: false },
        report: { type: Object, value: {} },
    },
    data: {
        title: '',
        subtitle: '',
        summary: '',
        emotionScore: '',
    },
    observers: {
        report(r) {
            if (!r) {
                this.setData({ title: '', subtitle: '', summary: '', emotionScore: '' });
                return;
            }
            this.setData({
                title: r.reportTitle || '对话报告',
                subtitle: r.reportSubtitle || '',
                summary: r.summary || r.personalityType || '',
                emotionScore: r.emotionScore || '',
            });
        },
    },
    methods: {
        onDownloadTap() {
            wx.showToast({ title: '敬请期待', icon: 'none' });
        },
        onConfirm() {
            this.triggerEvent('confirm');
        },
    },
});
