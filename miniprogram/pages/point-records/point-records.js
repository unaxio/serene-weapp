"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const points_1 = require("../../api/points");
const auth_guard_1 = require("../../utils/auth-guard");
const point_reason_1 = require("../../constants/point-reason");
const default_share_app_message_1 = require("../../utils/default-share-app-message");
const PAGE_SIZE = 10;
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
function mapItems(items) {
    return items.map((it) => ({
        ...it,
        reasonLabel: (0, point_reason_1.pointReasonLabel)(String(it.reason || '')),
        createdAtText: formatDate(it.createdAt),
    }));
}
Page({
    data: {
        items: [],
        page: 1,
        total: 0,
        loading: true,
        loadingMore: false,
    },
    onShareAppMessage() {
        return (0, default_share_app_message_1.defaultShareAppMessage)();
    },
    onLoad() {
        (0, auth_guard_1.ensureSessionOnShow)().then((ok) => {
            if (ok)
                void this.loadPage(1, true);
        });
    },
    async loadPage(nextPage, reset) {
        const { loadingMore, items, total } = this.data;
        if (nextPage > 1) {
            if (loadingMore)
                return;
            if (items.length >= total && total > 0)
                return;
        }
        if (nextPage === 1) {
            this.setData({ loading: true });
        }
        else {
            this.setData({ loadingMore: true });
        }
        const { success, data } = await (0, points_1.getPointRecords)(nextPage, PAGE_SIZE);
        if (!success || !data) {
            this.setData({ loading: false, loadingMore: false });
            if (nextPage === 1) {
                wx.showToast({ title: '加载失败', icon: 'none' });
            }
            return;
        }
        const chunk = mapItems(data.items);
        const merged = reset || nextPage === 1 ? chunk : [...items, ...chunk];
        this.setData({
            items: merged,
            page: nextPage,
            total: data.total,
            loading: false,
            loadingMore: false,
        });
    },
    onReachEnd() {
        const { page, total, items, loading, loadingMore } = this.data;
        if (loading || loadingMore)
            return;
        if (items.length >= total)
            return;
        void this.loadPage(page + 1, false);
    },
});
