"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const chat_engine_1 = require("../../services/chat-engine");
const userinfo_1 = require("../../stores/userinfo");
const persona_1 = require("../../stores/persona");
const rootTab_1 = require("../../stores/rootTab");
const auth_guard_1 = require("../../utils/auth-guard");
const persona_2 = require("../../api/persona");
const chat_1 = require("../../api/chat");
const task_1 = require("../../api/task");
const common_1 = require("../../utils/common");
const MODE = 'Chat';
Page({
    data: {
        defaultWelcomeMessage: '在这里，你的每一份心事都将被温柔倾听，每一份困扰都能被悉心疏解。点击「聊愈」，选择你的专属 AI 伙伴吧~',
        chatMode: 'idle',
        messages: [],
        inputValue: '',
        userId: '',
        showDigitalModal: false,
        showAgentModal: false,
        digitalList: [],
        agentList: [],
        digitalSelected: '',
        digitalPickName: '',
        digitalPickPhoto: '',
        agentSelected: '',
        isGeneratingReport: false,
        showReportModal: false,
        reportPayload: null,
        canGenerateReport: false,
        scrollIntoView: '',
    },
    onLoad() {
        persona_1.personaStore.initializeMode(MODE);
        this.engine = new chat_engine_1.ChatEngine(() => this.flushMessages());
        this.durationTimer = null;
        this.timerStartMs = 0;
        this.hasReportedChatDuration = false;
    },
    onShow() {
        (0, auth_guard_1.ensureSessionOnShow)().then((ok) => {
            var _a;
            if (!ok)
                return;
            const uid = ((_a = userinfo_1.userInfoStore.userInfo) === null || _a === void 0 ? void 0 : _a.id) || '';
            this.setData({ userId: uid });
            const hasDigital = !!persona_1.personaStore.getSelectionByMode(MODE).digitalPersonaId;
            this.setData({ showDigitalModal: !hasDigital });
            if (!hasDigital) {
                this.loadDigitalList();
            }
        });
    },
    onUnload() {
        var _a;
        ;
        (_a = this.engine) === null || _a === void 0 ? void 0 : _a.cleanup();
        this.clearDurationTimer();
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
    async loadDigitalList() {
        try {
            const res = await (0, persona_2.getDigitalPersonaList)();
            const list = (res && res.data) || [];
            this.setData({ digitalList: list });
        }
        catch (e) {
            (0, common_1.printError)('[chat] digital list', e);
            wx.showToast({ title: '加载形象失败', icon: 'none' });
        }
    },
    async loadAgentList() {
        try {
            const res = await (0, persona_2.getAgentPersonaList)('Chat');
            const list = (res && res.data) || [];
            this.setData({ agentList: list });
        }
        catch (e) {
            (0, common_1.printError)('[chat] agent list', e);
            wx.showToast({ title: '加载风格失败', icon: 'none' });
        }
    },
    onPickDigital(e) {
        const d = e.currentTarget.dataset;
        this.setData({
            digitalSelected: d.id || '',
            digitalPickName: d.name || '',
            digitalPickPhoto: d.photo || '',
        });
    },
    onConfirmDigital() {
        const { digitalSelected, digitalPickName, digitalPickPhoto } = this.data;
        if (!digitalSelected)
            return;
        persona_1.personaStore.setDigitalPersona(MODE, digitalSelected, digitalPickName || null, digitalPickPhoto || null);
        this.setData({ showDigitalModal: false });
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
    async onStartChat() {
        if (!persona_1.personaStore.getSelectionByMode(MODE).digitalPersonaId) {
            wx.showToast({ title: '请先选择数字人形象', icon: 'none' });
            this.setData({ showDigitalModal: true });
            await this.loadDigitalList();
            return;
        }
        const agentId = persona_1.personaStore.getAgentPersonaId(MODE);
        if (agentId) {
            await this.enterChatText();
            return;
        }
        this.setData({ showAgentModal: true, agentSelected: '' });
        await this.loadAgentList();
    },
    async enterChatText() {
        var _a, _b;
        rootTab_1.rootTabStore.hideTabs();
        this.setData({ chatMode: 'text' });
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
        this.setData({ inputValue: e.detail.value });
    },
    async onSend() {
        await this.sendText(this.data.inputValue);
    },
    async onSendTap() {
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
        this.setData({ inputValue: '' });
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
            content: '确认后将结束会话并生成情绪洞察报告。',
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
            this.setData({
                isGeneratingReport: false,
                reportPayload: reportResponse,
                showReportModal: true,
            });
        }
        catch (e) {
            (0, common_1.printError)('[chat] report', e);
            this.setData({ isGeneratingReport: false });
            wx.showToast({ title: '生成报告失败', icon: 'none' });
        }
    },
    onReportConfirm() {
        var _a;
        ;
        (_a = this.engine) === null || _a === void 0 ? void 0 : _a.resetConversation();
        this.clearDurationTimer();
        rootTab_1.rootTabStore.showTabs();
        this.setData({
            showReportModal: false,
            reportPayload: null,
            chatMode: 'idle',
            messages: [],
            canGenerateReport: false,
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
        });
    },
});
