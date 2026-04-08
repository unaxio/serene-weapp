"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const rootTab_1 = require("../../stores/rootTab");
const auth_guard_1 = require("../../utils/auth-guard");
const tag_1 = require("../../api/tag");
const resource_1 = require("../../api/resource");
const resource_2 = require("../../utils/resource");
const common_1 = require("../../utils/common");
const phone_guard_1 = require("../../utils/phone-guard");
const vip_guard_1 = require("../../utils/vip-guard");
const default_share_app_message_1 = require("../../utils/default-share-app-message");
function durationLabel(r) {
    if (r.mediaDuration != null && r.mediaDuration > 0) {
        return `${Math.ceil(r.mediaDuration / 60)}分钟`;
    }
    return '未知';
}
Page({
    data: {
        isLoading: true,
        errorMessage: '',
        primaryTitles: ['音疗', '冥想'],
        primaryIcons: ['/assets/images/i_relax_music.png', '/assets/images/i_relax_meditation.png'],
        activePrimary: 0,
        selectedTag2Id: null,
        tag1List: [],
        allResources: [],
        currentTag2List: [],
        filteredResources: [],
        showPhoneBindSheet: false,
        phoneBindRestoreOfflineOnly: false,
    },
    onShareAppMessage() {
        return (0, default_share_app_message_1.defaultShareAppMessage)();
    },
    onShow() {
        rootTab_1.rootTabStore.showTabs();
        (0, auth_guard_1.ensureSessionOnShow)().then((ok) => {
            if (ok && this.data.tag1List.length === 0)
                this.loadData();
            else if (ok)
                this.recompute();
        });
    },
    coverOf(r) {
        if (r.coverPath)
            return (0, resource_2.getImageUrl)(r.coverPath);
        return '/assets/images/item_sample.png';
    },
    async loadData() {
        this.setData({ isLoading: true, errorMessage: '' });
        try {
            const [tag1Response, resourceResponse] = await Promise.all([(0, tag_1.getTag1List)(), (0, resource_1.getResourceList)()]);
            const tagRaw = tag1Response;
            const resRaw = resourceResponse;
            const tag1List = tagRaw.data || [];
            const items = (resRaw.data && resRaw.data.items) || [];
            const allResources = items.map((r) => ({
                ...r,
                _cover: this.coverOf(r),
                _durationText: durationLabel(r),
            }));
            this.setData({ tag1List, allResources, isLoading: false }, () => this.recompute());
        }
        catch (e) {
            (0, common_1.printError)('[relax]', e);
            this.setData({
                isLoading: false,
                errorMessage: e instanceof Error ? e.message : '加载失败',
            });
        }
    },
    recompute() {
        const { tag1List, primaryTitles, activePrimary, allResources, selectedTag2Id } = this.data;
        const uiTag1Name = primaryTitles[activePrimary];
        const matched = tag1List.find((t) => t.name === uiTag1Name);
        const currentTag2List = (matched === null || matched === void 0 ? void 0 : matched.tag2List) || [];
        let filtered = [];
        if (matched && matched.tag2List.length) {
            if (selectedTag2Id === null) {
                const tag2Ids = new Set(matched.tag2List.map((t) => t.id));
                filtered = allResources.filter((r) => r.tagLevel2Id && tag2Ids.has(r.tagLevel2Id));
            }
            else {
                filtered = allResources.filter((r) => r.tagLevel2Id === selectedTag2Id);
            }
        }
        filtered = filtered.map((r) => ({
            ...r,
            _cover: this.coverOf(r),
            _durationText: durationLabel(r),
        }));
        this.setData({ currentTag2List, filteredResources: filtered });
    },
    onPrimaryTap(e) {
        const index = Number(e.currentTarget.dataset.index || 0);
        this.setData({ activePrimary: index, selectedTag2Id: null }, () => this.recompute());
    },
    onSecondaryTap(e) {
        const ds = e.currentTarget.dataset;
        if (ds.all)
            this.setData({ selectedTag2Id: null }, () => this.recompute());
        else
            this.setData({ selectedTag2Id: ds.id || null }, () => this.recompute());
    },
    onPhoneBindSheetClose() {
        this.setData({ showPhoneBindSheet: false, phoneBindRestoreOfflineOnly: false });
    },
    onPhoneBindSheetBound() {
        this.setData({ showPhoneBindSheet: false, phoneBindRestoreOfflineOnly: false });
    },
    async onResourceTap(e) {
        const id = e.currentTarget.dataset.id;
        if (!id)
            return;
        const ok = await (0, phone_guard_1.openPhoneGuardPromise)(() => this.setData({
            showPhoneBindSheet: true,
            phoneBindRestoreOfflineOnly: (0, phone_guard_1.isRestoreOfflineLoginOnly)(),
        }), () => this.setData({ showPhoneBindSheet: false, phoneBindRestoreOfflineOnly: false }));
        if (!ok)
            return;
        const vipOk = await (0, vip_guard_1.openVipGuardPromise)({
            content: '疗愈内容需开通会员后方可收听，请先兑换会员码。',
        });
        if (!vipOk)
            return;
        wx.navigateTo({ url: `/pages/relax-detail/relax-detail?id=${encodeURIComponent(id)}` });
    },
});
