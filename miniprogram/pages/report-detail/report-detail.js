"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const userinfo_1 = require("../../stores/userinfo");
const report_ui_1 = require("../../constants/report-ui");
const report_keywords_1 = require("../../utils/report-keywords");
const word_cloud_1 = require("../../utils/word-cloud");
const report_storage_1 = require("../../utils/report-storage");
const album_auth_1 = require("../../utils/album-auth");
const report_canvas_export_1 = require("../../utils/report-canvas-export");
const common_1 = require("../../utils/common");
const default_share_app_message_1 = require("../../utils/default-share-app-message");
function getStrLenVisual(text) {
    let len = 0;
    for (let i = 0; i < text.length; i++) {
        len += /[\u4e00-\u9fa5]/.test(text[i]) ? 2 : 1;
    }
    return len;
}
function scoreValueClass(text) {
    const L = getStrLenVisual(text || '');
    if (L > 50)
        return 'score-value--vlong';
    if (L > 28)
        return 'score-value--long';
    if (L > 10)
        return 'score-value--medium';
    return '';
}
function resolveKeywords(report) {
    var _a;
    const kw = (_a = report.keywordList) !== null && _a !== void 0 ? _a : report.keywords;
    if (kw == null)
        return [];
    if (Array.isArray(kw))
        return kw.map((s) => String(s).trim()).filter(Boolean);
    return (0, report_keywords_1.getKeywordListFromString)(String(kw));
}
function normalizeAdvice(v, fallback) {
    if (Array.isArray(v)) {
        const lines = v.map(String).filter(Boolean);
        return lines.length ? lines : [fallback];
    }
    if (typeof v === 'string' && v.trim())
        return [v.trim()];
    return [fallback];
}
function buildSummaryBlocks(report, labels) {
    const keys = [
        'coreTraits',
        'observableBehaviors',
        'underlyingMotivations',
        'distinctAdvantages',
        'potentialBlindSpots',
    ];
    const titleKeys = [
        labels.coreTraitsTitle,
        labels.observableBehaviorsTitle,
        labels.underlyingMotivationsTitle,
        labels.distinctAdvantagesTitle,
        labels.potentialBlindSpotsTitle,
    ];
    const out = [];
    keys.forEach((k, i) => {
        const text = report[k];
        if (typeof text === 'string' && text.trim()) {
            out.push({ title: titleKeys[i], text: text.trim() });
        }
    });
    return out;
}
const DEFAULT_AVATAR = '/assets/images/default_avatar.png';
function resolveDisplayAvatarUrl() {
    var _a;
    const av = (((_a = userinfo_1.userInfoStore.userInfo) === null || _a === void 0 ? void 0 : _a.avatarUrl) || '').trim();
    return av || DEFAULT_AVATAR;
}
function mergeLabels(report) {
    const labels = { ...report_ui_1.REPORT_UI };
    if (report.reportType && report.reportType !== 'normal') {
        ;
        labels.keywordsTitle = report_ui_1.REPORT_UI.keywordsTitleAlt;
        labels.recommendationsTitle =
            report_ui_1.REPORT_UI.recommendationsTitleAlt;
    }
    if (report.reportTitle)
        labels.title = report.reportTitle;
    if (report.reportSubtitle)
        labels.subtitle = report.reportSubtitle;
    return labels;
}
function hydrate(report, from) {
    var _a, _b;
    const labels = mergeLabels(report);
    const conversationCount = (_a = report.reportCount) !== null && _a !== void 0 ? _a : 1;
    const sec = (_b = report.durationInSeconds) !== null && _b !== void 0 ? _b : 0;
    const durationMinutes = sec > 0 ? Math.max(1, Math.round(sec / 60)) : 1;
    const isNormal = !report.reportType || report.reportType === 'normal';
    const displayValue = isNormal
        ? report.emotionScore || ''
        : report.personalityType || report.emotionScore || '';
    const displayValueClass = scoreValueClass(String(displayValue));
    const keywords = resolveKeywords(report);
    const wordCloud = (0, word_cloud_1.buildSimpleWordCloud)(keywords);
    const wordCloudItems = wordCloud.items;
    const wordCloudBoxHeight = wordCloud.boxHeightRpx;
    const hasNewSummary = Boolean(report.reportType && report.reportType !== 'normal' && !report.summary);
    const summaryText = (report.summary && report.summary.trim()) || '暂无总结';
    const showSummaryNormal = Boolean(report.summary && report.summary.trim()) && !hasNewSummary;
    const summaryBlocks = hasNewSummary ? buildSummaryBlocks(report, labels) : [];
    const customSummaries = report.customSummaryList || [];
    const cognitionLines = normalizeAdvice(report.cognitionAdvice, report_ui_1.REPORT_UI.defaultCognitionAdvice);
    const behaviorLines = normalizeAdvice(report.behaviorAdvice, report_ui_1.REPORT_UI.defaultBehaviorAdvice);
    const showRecommendations = Boolean(report.behaviorAdvice || report.cognitionAdvice);
    return {
        from,
        labels,
        conversationCount,
        durationMinutes,
        displayValue,
        displayValueClass,
        isNormal,
        keywordTitle: labels.keywordsTitle,
        noKeywordsText: labels.noKeywordsText,
        hasKeywordCloud: wordCloudItems.length > 0,
        wordCloudItems,
        wordCloudBoxHeight,
        showSummaryNormal,
        summaryText,
        showSummaryMulti: hasNewSummary && summaryBlocks.length > 0,
        summaryBlocks,
        customSummaries,
        showRecommendations,
        summaryPanelTitle: labels.summaryTitle,
        recTitle: labels.recommendationsTitle,
        cognitionLines,
        behaviorLines,
    };
}
Page({
    data: {
        from: 'list',
        labels: report_ui_1.REPORT_UI,
        conversationCount: 1,
        durationMinutes: 1,
        displayValue: '',
        displayValueClass: '',
        isNormal: true,
        keywordTitle: '',
        noKeywordsText: '',
        hasKeywordCloud: false,
        wordCloudItems: [],
        wordCloudBoxHeight: 220,
        showSummaryNormal: false,
        summaryText: '',
        showSummaryMulti: false,
        summaryBlocks: [],
        customSummaries: [],
        showRecommendations: false,
        summaryPanelTitle: '',
        recTitle: '',
        cognitionLines: [],
        behaviorLines: [],
        displayAvatarUrl: DEFAULT_AVATAR,
    },
    onShareAppMessage() {
        return (0, default_share_app_message_1.defaultShareAppMessage)();
    },
    onShow() {
        this.setData({ displayAvatarUrl: resolveDisplayAvatarUrl() });
    },
    onLoad(query) {
        const from = query.from === 'list' ? 'list' : 'chat';
        const payload = (0, report_storage_1.readReportDetailPayload)();
        if (!payload || !payload.report) {
            wx.showToast({ title: '报告数据无效', icon: 'none' });
            setTimeout(() => {
                wx.navigateBack({ fail: () => { } });
            }, 400);
            return;
        }
        (0, report_storage_1.clearReportDetailPayload)();
        const mergedFrom = payload.from || from;
        this.setData(hydrate(payload.report, mergedFrom));
    },
    onUnload() {
        if (this.data.from === 'chat') {
            try {
                wx.setStorageSync(report_storage_1.REPORT_FLOW_DONE_KEY, '1');
            }
            catch (_a) {
                /* ignore */
            }
        }
    },
    async onDownloadTap() {
        const self = this;
        if (self._reportExporting)
            return;
        self._reportExporting = true;
        wx.showLoading({ title: '生成图片…', mask: true });
        try {
            const ok = await (0, album_auth_1.ensureWritePhotosAlbum)();
            if (!ok) {
                wx.hideLoading();
                return;
            }
            const snap = this.data;
            const tempPath = await (0, report_canvas_export_1.exportReportToTempFilePath)(self, snap);
            await new Promise((resolve, reject) => {
                wx.saveImageToPhotosAlbum({
                    filePath: tempPath,
                    success: () => resolve(),
                    fail: (e) => reject(e),
                });
            });
            wx.showToast({ title: '已保存到相册', icon: 'success' });
        }
        catch (e) {
            (0, common_1.printError)('[report-detail] download', e);
            wx.showToast({ title: '保存失败', icon: 'none' });
        }
        finally {
            wx.hideLoading();
            self._reportExporting = false;
        }
    },
    onDoneTap() {
        wx.navigateBack({
            fail: () => {
                wx.switchTab({ url: '/pages/chat/chat' });
            },
        });
    },
});
