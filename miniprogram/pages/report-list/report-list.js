"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const report_1 = require("../../api/report");
const auth_guard_1 = require("../../utils/auth-guard");
const report_storage_1 = require("../../utils/report-storage");
const default_share_app_message_1 = require("../../utils/default-share-app-message");
function formatDate(iso) {
    if (!iso)
        return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime()))
        return iso;
    const y = d.getFullYear();
    const m = `${d.getMonth() + 1}`.padStart(2, '0');
    const day = `${d.getDate()}`.padStart(2, '0');
    const h = `${d.getHours()}`.padStart(2, '0');
    const min = `${d.getMinutes()}`.padStart(2, '0');
    return `${y}-${m}-${day} ${h}:${min}`;
}
function itemToReport(item) {
    const r = item.result || {};
    return {
        ...r,
        emotionScore: r.emotionScore != null ? String(r.emotionScore) : undefined,
        reportTitle: '历史报告',
        reportSubtitle: formatDate(item.createdAt),
        summary: r.summary,
    };
}
Page({
    data: {
        items: [],
        page: 1,
        total: 0,
        pageSize: 10,
        loading: true,
        loadingMore: false,
        showModal: false,
        modalReport: null,
    },
    onShareAppMessage() {
        return (0, default_share_app_message_1.defaultShareAppMessage)();
    },
    onLoad() {
        (0, auth_guard_1.ensureSessionOnShow)().then((ok) => {
            if (ok)
                this.loadPage(1);
        });
    },
    async loadPage(nextPage) {
        const { pageSize, items } = this.data;
        if (nextPage > 1)
            this.setData({ loadingMore: true });
        else
            this.setData({ loading: true });
        const { success, data } = await (0, report_1.getConversationReport)(nextPage, pageSize);
        if (!success || !data) {
            this.setData({ loading: false, loadingMore: false });
            return;
        }
        const mapped = data.items.map((it) => {
            var _a;
            const summary = ((_a = it.result) === null || _a === void 0 ? void 0 : _a.summary) || '暂无总结';
            const preview = summary.length > 80 ? `${summary.slice(0, 80)}…` : summary;
            return {
                ...it,
                createdAt: formatDate(it.createdAt),
                summaryPreview: preview,
            };
        });
        const merged = nextPage === 1 ? mapped : [...items, ...mapped];
        this.setData({
            items: merged,
            page: nextPage,
            total: data.total,
            loading: false,
            loadingMore: false,
        });
    },
    onReachEnd() {
        const { page, total, pageSize, loadingMore, loading } = this.data;
        if (loading || loadingMore)
            return;
        if (page * pageSize >= total)
            return;
        this.loadPage(page + 1);
    },
    openItem(e) {
        const index = Number(e.currentTarget.dataset.index);
        const item = this.data.items[index];
        if (!item)
            return;
        (0, report_storage_1.writeReportDetailPayload)({ report: itemToReport(item), from: 'list' });
        wx.navigateTo({ url: '/pages/report-detail/report-detail?from=list' });
    },
});
