"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const chat_engine_1 = require("../../services/chat-engine");
const userinfo_1 = require("../../stores/userinfo");
const persona_1 = require("../../stores/persona");
const rootTab_1 = require("../../stores/rootTab");
const auth_guard_1 = require("../../utils/auth-guard");
const persona_2 = require("../../api/persona");
const resource_1 = require("../../utils/resource");
const default_digital_persona_1 = require("../../constants/default-digital-persona");
const chat_1 = require("../../api/chat");
const task_1 = require("../../api/task");
const common_1 = require("../../utils/common");
const phone_guard_1 = require("../../utils/phone-guard");
const vip_guard_1 = require("../../utils/vip-guard");
const report_storage_1 = require("../../utils/report-storage");
const default_share_app_message_1 = require("../../utils/default-share-app-message");
const MODE = 'Chat';
/** 与 vue3-src/views/ChatPage.vue dialogHeight 计算一致 */
const DIALOG_DIGITAL_RESERVE_PX = 294;
const DIALOG_BOTTOM_SPACING_PX = 20;
const DIALOG_EXTRA_SPACING_PX = 40;
/** 与 ChatDialog.vue .expanded-content 默认 280px 一致，避免消息少时框体缩成一条气泡高 */
const DIALOG_MIN_PX = 280;
/** 与 chat.wxss 中 .ai-tip--overlay 高度、.chat-dialog-outer 的 bottom 一致（rpx） */
const DIALOG_BOTTOM_GAP_RPX = 60;
/** 消息框底距中间区底再多留一点像素，避免贴死 */
const DIALOG_BOTTOM_EXTRA_PX = 6;
/** 含 1 条欢迎语 + 3 轮用户/助手各 3 条，非 pending 消息 ≥7 后可结束对话并生成报告 */
const MIN_VIEW_MESSAGES_FOR_REPORT = 7;
/** 键盘/布局上移结束后，再等一帧防抖再滚到底，避免消息框变矮后仍停在旧滚动位置 */
const SCROLL_AFTER_LAYOUT_DEBOUNCE_MS = 280;
function getWindowWidthPx() {
    try {
        if (typeof wx.getWindowInfo === 'function') {
            const w = wx.getWindowInfo().windowWidth;
            if (typeof w === 'number' && w > 0)
                return w;
        }
    }
    catch (_a) {
        /* ignore */
    }
    try {
        const w = wx.getSystemInfoSync().windowWidth;
        if (typeof w === 'number' && w > 0)
            return w;
    }
    catch (_b) {
        /* ignore */
    }
    return 375;
}
function rpxToPx(rpx) {
    return (rpx * getWindowWidthPx()) / 750;
}
function getSafeBottomPx() {
    var _a, _b, _c, _d;
    try {
        if (typeof wx.getWindowInfo === 'function') {
            const w = wx.getWindowInfo();
            const b = (_a = w.safeAreaInsets) === null || _a === void 0 ? void 0 : _a.bottom;
            if (typeof b === 'number' && b >= 0)
                return b;
        }
    }
    catch (_e) {
        /* ignore */
    }
    const s = wx.getSystemInfoSync();
    const sb = (_b = s.safeAreaInsets) === null || _b === void 0 ? void 0 : _b.bottom;
    if (typeof sb === 'number' && sb >= 0)
        return sb;
    const sh = (_c = s.screenHeight) !== null && _c !== void 0 ? _c : 0;
    const sab = (_d = s.safeArea) === null || _d === void 0 ? void 0 : _d.bottom;
    if (typeof sab === 'number' && sh > 0)
        return Math.max(0, sh - sab);
    return 0;
}
/** 与 wx 原 footer 的 24rpx + safe-bottom 一致，再加键盘高度 */
function computeFooterPaddingBottomPx(keyboardHeightPx) {
    return rpxToPx(24) + getSafeBottomPx() + Math.max(0, keyboardHeightPx);
}
function getWindowHeightPx() {
    try {
        if (typeof wx.getWindowInfo === 'function') {
            const h = wx.getWindowInfo().windowHeight;
            if (typeof h === 'number' && h > 0)
                return h;
        }
    }
    catch (_a) {
        /* ignore */
    }
    try {
        const h = wx.getSystemInfoSync().windowHeight;
        if (typeof h === 'number' && h > 0)
            return h;
    }
    catch (_b) {
        /* ignore */
    }
    return 667;
}
/**
 * 真机布局（安全区、rpx）组合复杂，不在 JS 里手搓 header/footer。
 * 测量前用屏高比例粗估中间区，避免首帧过矮；随后以 .middle-section--text 实测高度一次校正。
 */
function dialogHeightBeforeMeasurePx() {
    const wh = getWindowHeightPx();
    const guessedMiddle = Math.max(220, Math.round(wh * 0.62));
    return computeDialogHeightPx(guessedMiddle, wh);
}
function computeDialogHeightPx(middleSectionHeight, windowHeight) {
    const wh = Number.isFinite(windowHeight) && windowHeight > 0 ? windowHeight : 667;
    const fallback = Math.max(DIALOG_MIN_PX, Math.round(wh * 0.52));
    if (!Number.isFinite(middleSectionHeight) || middleSectionHeight <= 0)
        return fallback;
    const byHuman = middleSectionHeight -
        DIALOG_DIGITAL_RESERVE_PX -
        DIALOG_BOTTOM_SPACING_PX -
        DIALOG_EXTRA_SPACING_PX;
    const byPct = middleSectionHeight * 0.7;
    return Math.max(DIALOG_MIN_PX, Math.round(Math.max(byHuman, byPct)));
}
Page({
    data: {
        /** 与 vue3-src/views/ChatPage.vue defaultWelcomeWords 一致，idle 态固定展示 */
        defaultWelcomeMessage: '在这里，你的每一份心事都将被温柔倾听，每一份困扰都能被悉心疏解。点击「聊愈」，选择你的专属 AI 伙伴吧~',
        chatMode: 'idle',
        messages: [],
        inputValue: '',
        userId: '',
        showAgentModal: false,
        agentList: [],
        agentListLoading: false,
        agentListError: '',
        agentSelected: '',
        isGeneratingReport: false,
        canGenerateReport: false,
        scrollIntoView: '',
        canSend: false,
        dialogHeightPx: 280,
        /** 软键盘高度（px），来自 bindkeyboardheightchange */
        keyboardHeightPx: 0,
        /** 与 wxss 24rpx + 安全区 + 键盘 一致，单位 px */
        footerPaddingBottomPx: 0,
        digitalPortraitUrl: '/assets/images/portrait.png',
        showPhoneBindSheet: false,
        phoneBindRestoreOfflineOnly: false,
    },
    onShareAppMessage() {
        return (0, default_share_app_message_1.defaultShareAppMessage)();
    },
    syncDigitalPortraitUrl() {
        const photo = persona_1.personaStore.getSelectionByMode(MODE).digitalPersonaPhoto;
        this.setData({
            digitalPortraitUrl: photo ? (0, resource_1.getImageUrl)(photo) : '/assets/images/portrait.png',
        });
    },
    onLoad() {
        (0, default_digital_persona_1.applyDefaultDigitalPersonaForChat)();
        this.syncDigitalPortraitUrl();
        const self = this;
        self.engine = new chat_engine_1.ChatEngine(() => this.flushMessages());
        self.durationTimer = null;
        self.timerStartMs = 0;
        self.hasReportedChatCheckin = false;
        self.userMessageCountThisSession = 0;
    },
    onShow() {
        try {
            if (wx.getStorageSync(report_storage_1.REPORT_FLOW_DONE_KEY)) {
                wx.removeStorageSync(report_storage_1.REPORT_FLOW_DONE_KEY);
                this.finishReportAfterView();
            }
        }
        catch (_a) {
            /* ignore */
        }
        (0, auth_guard_1.ensureSessionOnShow)().then((ok) => {
            var _a;
            if (!ok)
                return;
            const uid = ((_a = userinfo_1.userInfoStore.userInfo) === null || _a === void 0 ? void 0 : _a.id) || '';
            this.setData({ userId: uid });
            if (this.data.chatMode === 'text') {
                this.queueSyncDialogToMiddle();
            }
        });
    },
    onUnload() {
        var _a;
        const self = this;
        if (self._scrollAfterLayoutTimer) {
            clearTimeout(self._scrollAfterLayoutTimer);
            self._scrollAfterLayoutTimer = null;
        }
        (_a = self.engine) === null || _a === void 0 ? void 0 : _a.cleanup();
        this.clearDurationTimer();
    },
    /** 键盘引起上移、消息框变矮后，防抖滚到底部 */
    scheduleScrollMessagesAfterLayout() {
        const self = this;
        if (self._scrollAfterLayoutTimer) {
            clearTimeout(self._scrollAfterLayoutTimer);
        }
        self._scrollAfterLayoutTimer = setTimeout(() => {
            self._scrollAfterLayoutTimer = null;
            this.flushScrollMessagesToBottom();
        }, SCROLL_AFTER_LAYOUT_DEBOUNCE_MS);
    },
    /** 先清空 scroll-into-view 再指向末条，确保高度变化后仍能触发滚动 */
    flushScrollMessagesToBottom() {
        if (this.data.chatMode !== 'text')
            return;
        const n = this.data.messages.length;
        if (n <= 0)
            return;
        const id = `m${n - 1}`;
        this.setData({ scrollIntoView: '' }, () => {
            wx.nextTick(() => {
                if (this.data.chatMode !== 'text')
                    return;
                this.setData({ scrollIntoView: id });
            });
        });
    },
    /**
     * 根据当前 .middle-section--text 实测高度算消息框高度，并限制不超过中间区剩余空间（底栏 60rpx + AI 提示条），避免顶穿 header 以上区域。
     * 无键盘时会写入 _baseDialogHeightPx，收起键盘后可恢复参考。
     */
    syncDialogHeightToMeasuredMiddle() {
        if (this.data.chatMode !== 'text')
            return;
        const windowHeight = getWindowHeightPx();
        const kb = this.data.keyboardHeightPx;
        wx.createSelectorQuery()
            .in(this)
            .select('.middle-section--text')
            .boundingClientRect((rect) => {
            if (!rect || typeof rect.height !== 'number' || rect.height <= 0)
                return;
            const midH = rect.height;
            const bottomReserve = rpxToPx(DIALOG_BOTTOM_GAP_RPX) + DIALOG_BOTTOM_EXTRA_PX;
            const maxByMiddle = Math.max(0, midH - bottomReserve);
            const raw = computeDialogHeightPx(midH, windowHeight);
            let dialogH = Math.min(Math.max(DIALOG_MIN_PX, raw), maxByMiddle);
            dialogH = Math.min(Math.max(80, dialogH), maxByMiddle);
            const self = this;
            if (kb <= 0) {
                self._baseDialogHeightPx = dialogH;
            }
            if (dialogH !== this.data.dialogHeightPx) {
                this.setData({ dialogHeightPx: dialogH });
            }
        })
            .exec();
    },
    queueSyncDialogToMiddle() {
        wx.nextTick(() => {
            this.syncDialogHeightToMeasuredMiddle();
        });
        setTimeout(() => this.syncDialogHeightToMeasuredMiddle(), 48);
    },
    flushMessages() {
        const eng = this.engine;
        if (!eng)
            return;
        const messages = eng.getMessagesForView();
        const canGenerateReport = this.computeCanGenerateReport(messages);
        const scrollIntoView = messages.length ? `m${messages.length - 1}` : '';
        this.setData({ messages, canGenerateReport, scrollIntoView });
    },
    computeCanGenerateReport(messages) {
        const valid = messages.filter((m) => !m.isPending);
        return valid.length >= MIN_VIEW_MESSAGES_FOR_REPORT;
    },
    onSheetTouchMove() {
        /* 阻止蒙层滑动穿透底层页面 */
    },
    async loadAgentList() {
        this.setData({ agentListLoading: true, agentListError: '' });
        try {
            const res = await (0, persona_2.getAgentPersonaList)();
            const raw = (res && res.data) || [];
            const list = raw.map((p) => ({
                ...p,
                _iconUrl: p.icon ? (0, resource_1.getImageUrl)(p.icon) : '',
            }));
            let sel = persona_1.personaStore.getAgentPersonaId(MODE) || '';
            if (sel && !list.some((x) => x.id === sel))
                sel = '';
            if (!sel && list.length > 0)
                sel = list[0].id;
            this.setData({
                agentList: list,
                agentSelected: sel,
                agentListLoading: false,
                agentListError: '',
            });
        }
        catch (e) {
            (0, common_1.printError)('[chat] agent list', e);
            this.setData({
                agentList: [],
                agentListLoading: false,
                agentListError: '加载失败，请重试',
            });
        }
    },
    onRetryAgentList() {
        void this.loadAgentList();
    },
    onPickAgent(e) {
        const d = e.currentTarget.dataset;
        this.setData({ agentSelected: d.id || '' });
    },
    onAgentBack() {
        this.setData({ showAgentModal: false });
    },
    async onConfirmAgent() {
        const { agentSelected } = this.data;
        if (!agentSelected)
            return;
        persona_1.personaStore.setAgentPersonaId(MODE, agentSelected);
        this.setData({ showAgentModal: false });
        await this.enterChatText();
    },
    onPhoneBindSheetClose() {
        this.setData({ showPhoneBindSheet: false, phoneBindRestoreOfflineOnly: false });
    },
    onPhoneBindSheetBound() {
        this.setData({ showPhoneBindSheet: false, phoneBindRestoreOfflineOnly: false });
    },
    async onStartChat() {
        const ok = await (0, phone_guard_1.openPhoneGuardPromise)(() => this.setData({
            showPhoneBindSheet: true,
            phoneBindRestoreOfflineOnly: (0, phone_guard_1.isRestoreOfflineLoginOnly)(),
        }), () => this.setData({ showPhoneBindSheet: false, phoneBindRestoreOfflineOnly: false }));
        if (!ok)
            return;
        const vipOk = await (0, vip_guard_1.openVipGuardPromise)({
            content: '使用聊愈需开通会员，请先兑换会员码。',
        });
        if (!vipOk)
            return;
        (0, default_digital_persona_1.applyDefaultDigitalPersonaForChat)();
        this.syncDigitalPortraitUrl();
        this.setData({ showAgentModal: true, agentSelected: '' });
        await this.loadAgentList();
    },
    async enterChatText() {
        var _a, _b;
        rootTab_1.rootTabStore.hideTabs();
        const self = this;
        const dialogH = dialogHeightBeforeMeasurePx();
        const footerPad = computeFooterPaddingBottomPx(0);
        this.setData({
            chatMode: 'text',
            inputValue: '',
            canSend: false,
            dialogHeightPx: dialogH,
            keyboardHeightPx: 0,
            footerPaddingBottomPx: footerPad,
        });
        this.queueSyncDialogToMiddle();
        const uid = ((_a = userinfo_1.userInfoStore.userInfo) === null || _a === void 0 ? void 0 : _a.id) || '';
        this.setData({ userId: uid });
        self.hasReportedChatCheckin = false;
        self.userMessageCountThisSession = 0;
        self.timerStartMs = Date.now();
        this.clearDurationTimer();
        self.durationTimer = setInterval(() => {
            const ms = Date.now() - self.timerStartMs;
            if (ms > 5 * 60 * 1000) {
                this.tryReportChatCheckinOnce();
            }
        }, 3000);
        (_b = self.engine) === null || _b === void 0 ? void 0 : _b.resetConversation();
        await this.addWelcomeMessage();
    },
    clearDurationTimer() {
        const self = this;
        if (self.durationTimer) {
            clearInterval(self.durationTimer);
            self.durationTimer = null;
        }
    },
    /** 同一轮对话只上报一次：满 5 分钟或累计 3 次成功发出并得到回复的用户消息，先到先触发 */
    tryReportChatCheckinOnce() {
        const self = this;
        if (self.hasReportedChatCheckin)
            return;
        self.hasReportedChatCheckin = true;
        (0, task_1.reportCheckinEvent)({ type: 'chat' }).catch(() => { });
    },
    async addWelcomeMessage() {
        const eng = this.engine;
        if (!eng)
            return;
        try {
            const agentPersonaId = persona_1.personaStore.getAgentPersonaId(MODE);
            if (!agentPersonaId)
                return;
            const agentPersona = await (0, persona_2.getAgentPersonaById)(agentPersonaId);
            const welcomeTemplate = agentPersona.welcomeMessage;
            if (!welcomeTemplate)
                return;
            const nameEn = persona_1.personaStore.getDigitalPersonaNameEn(MODE) || '';
            if (!nameEn)
                return;
            const welcomeMessage = welcomeTemplate.replace(/{NAME}/g, nameEn);
            eng.addAiMessage(welcomeMessage);
            this.flushMessages();
        }
        catch (e) {
            (0, common_1.debugPrint)('[chat] welcome', e);
        }
    },
    onInput(e) {
        const v = e.detail.value;
        this.setData({
            inputValue: v,
            canSend: v.trim().length > 0,
        });
    },
    onFooterInputKeyboardHeightChange(e) {
        var _a;
        const h = typeof ((_a = e.detail) === null || _a === void 0 ? void 0 : _a.height) === 'number' ? e.detail.height : 0;
        const footerPad = computeFooterPaddingBottomPx(h);
        this.setData({ keyboardHeightPx: h, footerPaddingBottomPx: footerPad });
        this.queueSyncDialogToMiddle();
        this.scheduleScrollMessagesAfterLayout();
    },
    async onSend() {
        await this.sendText(this.data.inputValue);
    },
    async onSendTap() {
        if (!this.data.canSend)
            return;
        await this.sendText(this.data.inputValue);
    },
    async sendText(text) {
        const t = (text || '').trim();
        const eng = this.engine;
        if (!t || !eng)
            return;
        const uid = this.data.userId;
        if (!uid) {
            wx.showToast({ title: '用户未登录', icon: 'none' });
            return;
        }
        this.setData({ inputValue: '', canSend: false });
        eng.addUserMessage(t);
        this.flushMessages();
        const self = this;
        const agentPersonaId = persona_1.personaStore.getAgentPersonaId(MODE) || undefined;
        try {
            await eng.callChatReply(t, uid, agentPersonaId);
            self.userMessageCountThisSession += 1;
            if (self.userMessageCountThisSession >= 3) {
                this.tryReportChatCheckinOnce();
            }
        }
        catch (e) {
            (0, common_1.printError)('[chat] send', e);
            wx.showToast({ title: '发送失败', icon: 'none' });
        }
        this.flushMessages();
    },
    onBack() {
        if (!this.data.canGenerateReport) {
            this.resetIdle();
            return;
        }
        wx.showModal({
            title: '结束对话？',
            content: '点击「确认」将结束本次对话并生成您的评估报告。',
            confirmText: '确认',
            cancelText: '取消',
            success: (res) => {
                if (res.confirm)
                    void this.generateReport();
            },
        });
    },
    async generateReport() {
        var _a;
        const eng = this.engine;
        if (!eng)
            return;
        if (!this.computeCanGenerateReport(eng.getMessagesForView())) {
            wx.showToast({ title: '请至少完成 3 轮对话后再生成报告', icon: 'none' });
            return;
        }
        const chatList = eng.convertMessagesToChatList();
        const uid = this.data.userId;
        if (!uid)
            return;
        this.setData({ isGeneratingReport: true });
        try {
            const self = this;
            const agentPersonaId = persona_1.personaStore.getAgentPersonaId(MODE) || undefined;
            const durationInSeconds = Math.max(1, Math.round((Date.now() - self.timerStartMs) / 1000));
            const raw = await (0, chat_1.onceAssessReport)({
                userId: uid,
                conversationId: eng.conversationId || '',
                withinConversation: true,
                chatList,
                durationInSeconds,
                agentPersonaId,
            });
            const reportResponse = (_a = raw.data) !== null && _a !== void 0 ? _a : raw;
            eng.cleanup();
            this.setData({ isGeneratingReport: false });
            (0, report_storage_1.writeReportDetailPayload)({ report: reportResponse, from: 'chat' });
            wx.navigateTo({ url: '/pages/report-detail/report-detail?from=chat' });
        }
        catch (e) {
            (0, common_1.printError)('[chat] report', e);
            this.setData({ isGeneratingReport: false });
            wx.showToast({ title: '生成报告失败', icon: 'none' });
        }
    },
    finishReportAfterView() {
        var _a;
        ;
        (_a = this.engine) === null || _a === void 0 ? void 0 : _a.resetConversation();
        this.clearDurationTimer();
        rootTab_1.rootTabStore.showTabs();
        this.setData({
            chatMode: 'idle',
            messages: [],
            canGenerateReport: false,
            inputValue: '',
            canSend: false,
            keyboardHeightPx: 0,
            footerPaddingBottomPx: 0,
        });
    },
    resetIdle() {
        const eng = this.engine;
        eng === null || eng === void 0 ? void 0 : eng.cleanup();
        this.clearDurationTimer();
        rootTab_1.rootTabStore.showTabs();
        eng === null || eng === void 0 ? void 0 : eng.resetConversation();
        this.setData({
            chatMode: 'idle',
            messages: [],
            canGenerateReport: false,
            inputValue: '',
            canSend: false,
            keyboardHeightPx: 0,
            footerPaddingBottomPx: 0,
        });
    },
});
