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
const report_storage_1 = require("../../utils/report-storage");
const MODE = 'Chat';
/** 与 vue3-src/views/ChatPage.vue dialogHeight 计算一致 */
const DIALOG_DIGITAL_RESERVE_PX = 294;
const DIALOG_BOTTOM_SPACING_PX = 20;
const DIALOG_EXTRA_SPACING_PX = 40;
/** 与 ChatDialog.vue .expanded-content 默认 280px 一致，避免消息少时框体缩成一条气泡高 */
const DIALOG_MIN_PX = 280;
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
        digitalPortraitUrl: '/assets/images/portrait.png',
        showPhoneBindSheet: false,
        phoneBindRestoreOfflineOnly: false,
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
        self.hasReportedChatDuration = false;
        self._layoutTimer = null;
        self._winResizeHandler = () => {
            this.scheduleUpdateTextLayout();
        };
        wx.onWindowResize(self._winResizeHandler);
    },
    onReady() {
        this.scheduleUpdateTextLayout();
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
                this.scheduleUpdateTextLayout();
                setTimeout(() => this.scheduleUpdateTextLayout(), 200);
            }
        });
    },
    onUnload() {
        var _a;
        const self = this;
        if (self._layoutTimer) {
            clearTimeout(self._layoutTimer);
            self._layoutTimer = null;
        }
        if (self._winResizeHandler) {
            wx.offWindowResize(self._winResizeHandler);
            self._winResizeHandler = undefined;
        }
        (_a = self.engine) === null || _a === void 0 ? void 0 : _a.cleanup();
        this.clearDurationTimer();
    },
    scheduleUpdateTextLayout() {
        const self = this;
        if (self._layoutTimer)
            clearTimeout(self._layoutTimer);
        self._layoutTimer = setTimeout(() => {
            self._layoutTimer = null;
            this.updateTextLayout();
        }, 48);
    },
    updateTextLayout() {
        var _a;
        if (this.data.chatMode !== 'text')
            return;
        const win = typeof wx.getWindowInfo === 'function' ? wx.getWindowInfo() : wx.getSystemInfoSync();
        const windowHeight = (_a = win.windowHeight) !== null && _a !== void 0 ? _a : 667;
        wx.createSelectorQuery()
            .select('.middle-section--text')
            .boundingClientRect((rect) => {
            const mh = rect && typeof rect.height === 'number' && rect.height > 0 ? rect.height : 0;
            const h = computeDialogHeightPx(mh, windowHeight);
            if (h !== this.data.dialogHeightPx) {
                this.setData({ dialogHeightPx: h });
            }
        })
            .exec();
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
        return valid.length >= 2;
    },
    onSheetTouchMove() {
        /* 阻止蒙层滑动穿透底层页面 */
    },
    async loadAgentList() {
        this.setData({ agentListLoading: true, agentListError: '' });
        try {
            const res = await (0, persona_2.getAgentPersonaList)('Chat');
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
        (0, default_digital_persona_1.applyDefaultDigitalPersonaForChat)();
        this.syncDigitalPortraitUrl();
        this.setData({ showAgentModal: true, agentSelected: '' });
        await this.loadAgentList();
    },
    async enterChatText() {
        var _a, _b;
        rootTab_1.rootTabStore.hideTabs();
        this.setData({ chatMode: 'text', inputValue: '', canSend: false });
        const uid = ((_a = userinfo_1.userInfoStore.userInfo) === null || _a === void 0 ? void 0 : _a.id) || '';
        this.setData({ userId: uid });
        const self = this;
        self.hasReportedChatDuration = false;
        self.timerStartMs = Date.now();
        this.clearDurationTimer();
        self.durationTimer = setInterval(() => {
            const ms = Date.now() - self.timerStartMs;
            if (!self.hasReportedChatDuration && ms > 5 * 60 * 1000) {
                self.hasReportedChatDuration = true;
                (0, task_1.reportCheckinEvent)({ type: 'chat' }).catch(() => { });
            }
        }, 3000);
        (_b = self.engine) === null || _b === void 0 ? void 0 : _b.resetConversation();
        await this.addWelcomeMessage();
        this.scheduleUpdateTextLayout();
        setTimeout(() => this.scheduleUpdateTextLayout(), 120);
        setTimeout(() => this.scheduleUpdateTextLayout(), 360);
    },
    clearDurationTimer() {
        const self = this;
        if (self.durationTimer) {
            clearInterval(self.durationTimer);
            self.durationTimer = null;
        }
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
        const agentPersonaId = persona_1.personaStore.getAgentPersonaId(MODE) || undefined;
        try {
            await eng.callChatReply(t, uid, agentPersonaId, MODE);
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
        const chatList = eng.convertMessagesToChatList();
        if (chatList.length < 2) {
            wx.showToast({ title: '对话过短，无法生成报告', icon: 'none' });
            return;
        }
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
        });
    },
});
