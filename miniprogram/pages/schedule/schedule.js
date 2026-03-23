"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const rootTab_1 = require("../../stores/rootTab");
const schedule_1 = require("../../stores/schedule");
const auth_guard_1 = require("../../utils/auth-guard");
const schedule_date_1 = require("../../utils/schedule-date");
const schedule_2 = require("../../types/schedule");
const resource_1 = require("../../utils/resource");
const common_1 = require("../../utils/common");
const phone_guard_1 = require("../../utils/phone-guard");
const WD_LABELS = ['一', '二', '三', '四', '五', '六', '日'];
function weekdayText(d) {
    const day = d.getDay();
    return WD_LABELS[day === 0 ? 6 : day - 1];
}
function iconForType(t) {
    if (t === schedule_2.ScheduleType.chat)
        return '/assets/images/icon_task_chat.png';
    if (t === schedule_2.ScheduleType.relax)
        return '/assets/images/icon_task_relax.png';
    return '/assets/images/icon_task_custom.png';
}
function enrichPlan(s) {
    const taskId = s.taskId || '';
    const isDone = s.status === true;
    const now = new Date();
    let isExpired = false;
    if (!isDone && s.checkinEndTime) {
        try {
            isExpired = now > new Date(s.checkinEndTime);
        }
        catch (_a) {
            /* ignore */
        }
    }
    const isActive = !isDone && !isExpired;
    let isFutureTask = false;
    if (s.checkinStartTime) {
        try {
            isFutureTask = now < new Date(s.checkinStartTime);
        }
        catch (_b) {
            /* ignore */
        }
    }
    const canDelete = isActive;
    let canEdit = false;
    if (isActive && s.checkinEndTime) {
        try {
            canEdit = now < new Date(s.checkinEndTime);
        }
        catch (_c) {
            /* ignore */
        }
    }
    let actionText = '点击完成';
    if (isDone)
        actionText = '已完成';
    else if (isExpired)
        actionText = '已过期';
    else if (s.type === schedule_2.ScheduleType.relax)
        actionText = '立即完成';
    return {
        ...s,
        taskId,
        isDone,
        isExpired,
        isActive,
        canDelete,
        canEdit,
        isFutureTask,
        actionText,
        iconPath: iconForType(s.type),
    };
}
function coverOf(r) {
    if (r.coverPath)
        return (0, resource_1.getImageUrl)(r.coverPath);
    return '/assets/images/item_sample.png';
}
function repeatLabel(isRepeating, habitDay) {
    if (!isRepeating)
        return '不重复';
    const labels = ['一', '二', '三', '四', '五', '六', '日'];
    const parts = [];
    habitDay.forEach((on, i) => {
        if (on)
            parts.push(`周${labels[i]}`);
    });
    if (!parts.length)
        return '不重复';
    return `每${parts.join('、')}`;
}
function padHabit(arr) {
    const base = [false, false, false, false, false, false, false];
    if (Array.isArray(arr)) {
        for (let i = 0; i < 7; i++)
            base[i] = Boolean(arr[i]);
    }
    return base;
}
Page({
    data: {
        weekCards: [],
        selectedDayTs: 0,
        plansForDay: [],
        isLoadingTasks: true,
        showAddCard: true,
        sheetAdd: false,
        sheetAlarm: false,
        sheetRepeat: false,
        alarmContext: 'form',
        alarmTaskId: '',
        alarmPickerValue: '09:00',
        isEditMode: false,
        editingTemplateId: '',
        editTypeTitle: '',
        selectedTaskType: 'custom',
        selectedRelaxTag: '音疗',
        customDescription: '',
        customTaskError: '',
        selectedResourceId: '',
        filteredResources: [],
        isLoadingResources: false,
        selectedAlarm: null,
        alarmDisplayText: '未设置',
        isRepeating: false,
        habitDay: [false, false, false, false, false, false, false],
        repeatDisplayText: '不重复',
        repeatTempRepeating: false,
        repeatTempHabitDay: [false, false, false, false, false, false, false],
        weekRepeatLabels: ['每周一', '每周二', '每周三', '每周四', '每周五', '每周六', '每周日'],
        submitting: false,
        showPhoneBindSheet: false,
        phoneBindRestoreOfflineOnly: false,
    },
    onLoad() {
        const ts = (0, schedule_date_1.startOfLocalDay)(new Date()).getTime();
        this.setData({ selectedDayTs: ts });
    },
    onShow() {
        rootTab_1.rootTabStore.showTabs();
        (0, auth_guard_1.ensureSessionOnShow)().then((ok) => {
            if (ok)
                void this.reloadTasks();
        });
    },
    noop() { },
    preventMove() { },
    onPhoneBindSheetClose() {
        this.setData({ showPhoneBindSheet: false, phoneBindRestoreOfflineOnly: false });
    },
    onPhoneBindSheetBound() {
        this.setData({ showPhoneBindSheet: false, phoneBindRestoreOfflineOnly: false });
    },
    phoneGuardOpenSheet() {
        this.setData({
            showPhoneBindSheet: true,
            phoneBindRestoreOfflineOnly: (0, phone_guard_1.isRestoreOfflineLoginOnly)(),
        });
    },
    phoneGuardCloseSheet() {
        this.setData({ showPhoneBindSheet: false, phoneBindRestoreOfflineOnly: false });
    },
    async withPhoneGuard(fn) {
        const ok = await (0, phone_guard_1.openPhoneGuardPromise)(() => this.phoneGuardOpenSheet(), () => this.phoneGuardCloseSheet());
        if (!ok)
            return;
        return await fn();
    },
    async reloadTasks() {
        this.setData({ isLoadingTasks: true });
        try {
            await schedule_1.scheduleStore.loadWeekData();
        }
        catch (e) {
            (0, common_1.printError)('[schedule]', e);
        }
        this.applyDayUi();
    },
    buildWeekCards(selectedTs) {
        const selected = new Date(selectedTs);
        const days = (0, schedule_date_1.getMondayWeekDates)(new Date());
        return days.map((d) => ({
            dateKey: (0, schedule_date_1.formatDateKey)(d),
            ts: (0, schedule_date_1.startOfLocalDay)(d).getTime(),
            wd: weekdayText(d),
            num: d.getDate(),
            active: (0, schedule_date_1.sameLocalDay)(d, selected),
            hasPlan: schedule_1.scheduleStore.hasScheduleForDate(d),
        }));
    },
    applyDayUi() {
        const { selectedDayTs } = this.data;
        const d = new Date(selectedDayTs);
        const plans = schedule_1.scheduleStore.getSchedulesForDate(d).map((s) => enrichPlan(s));
        const weekCards = this.buildWeekCards(selectedDayTs);
        const today = (0, schedule_date_1.startOfLocalDay)(new Date());
        const showAdd = (0, schedule_date_1.formatDateKey)(d) >= (0, schedule_date_1.formatDateKey)(today);
        this.setData({
            weekCards,
            plansForDay: plans,
            isLoadingTasks: schedule_1.scheduleStore.isLoadingTasks,
            showAddCard: showAdd,
        });
    },
    onSelectDay(e) {
        const ts = Number(e.currentTarget.dataset.ts);
        if (!ts)
            return;
        this.setData({ selectedDayTs: ts });
        this.applyDayUi();
    },
    async onPlanCardTap(e) {
        const ds = e.currentTarget.dataset;
        const canEdit = ds.canEdit === true || ds.canEdit === 'true';
        if (!canEdit || !ds.id)
            return;
        const plan = schedule_1.scheduleStore.getSchedulesForDate(new Date(this.data.selectedDayTs)).find((x) => x.taskId === ds.id);
        if (!plan)
            return;
        await this.withPhoneGuard(async () => {
            await this.openEditModal(plan);
        });
    },
    async onDeletePlan(e) {
        const id = e.currentTarget.dataset.id;
        if (!id)
            return;
        await this.withPhoneGuard(async () => {
            wx.showModal({
                title: '确认删除',
                content: '确定要删除这个任务吗？',
                confirmText: '删除',
                success: async (res) => {
                    if (!res.confirm)
                        return;
                    const ok = await schedule_1.scheduleStore.deleteTaskById(id);
                    wx.showToast({ title: ok ? '已删除' : '删除失败', icon: ok ? 'success' : 'none' });
                    if (ok)
                        this.applyDayUi();
                },
            });
        });
    },
    async onOpenAlarmForTask(e) {
        const id = e.currentTarget.dataset.id;
        if (!id)
            return;
        await this.withPhoneGuard(async () => {
            const plan = this.data.plansForDay.find((p) => p.taskId === id);
            const initial = (plan === null || plan === void 0 ? void 0 : plan.alarm) || '09:00';
            const parts = initial.split(':');
            const alarmPickerValue = parts.length === 2
                ? `${String(parts[0]).padStart(2, '0')}:${String(parts[1]).padStart(2, '0')}`
                : '09:00';
            this.setData({
                sheetAlarm: true,
                alarmContext: 'task',
                alarmTaskId: id,
                alarmPickerValue,
            });
        });
    },
    async onActionTap(e) {
        const ds = e.currentTarget.dataset;
        const done = ds.done === true || ds.done === 'true';
        const expired = ds.expired === true || ds.expired === 'true';
        const future = ds.future === true || ds.future === 'true';
        if (done || expired || future || !ds.id)
            return;
        await this.withPhoneGuard(async () => {
            if (ds.type === schedule_2.ScheduleType.relax && ds.resourceId) {
                wx.navigateTo({ url: `/pages/relax-detail/relax-detail?id=${encodeURIComponent(ds.resourceId)}` });
                return;
            }
            if (ds.type === schedule_2.ScheduleType.chat) {
                wx.switchTab({ url: '/pages/chat/chat' });
                return;
            }
            const title = ds.title || '任务';
            const score = Number(ds.score) || 0;
            wx.showModal({
                title: '打卡确认',
                content: `确认完成「${title}」吗？完成后将获得 ${score} 积分`,
                confirmText: '确认',
                success: async (res) => {
                    if (!res.confirm)
                        return;
                    const ok = await schedule_1.scheduleStore.checkinTaskById(ds.id);
                    wx.showToast({ title: ok ? '打卡成功' : '打卡失败', icon: ok ? 'success' : 'none' });
                    if (ok)
                        this.applyDayUi();
                },
            });
        });
    },
    resetAddForm() {
        this.setData({
            isEditMode: false,
            editingTemplateId: '',
            editTypeTitle: '',
            selectedTaskType: 'custom',
            selectedRelaxTag: '音疗',
            customDescription: '',
            customTaskError: '',
            selectedResourceId: '',
            selectedAlarm: null,
            alarmDisplayText: '未设置',
            isRepeating: false,
            habitDay: [false, false, false, false, false, false, false],
            repeatDisplayText: '不重复',
            filteredResources: [],
        });
    },
    async onOpenAdd() {
        await this.withPhoneGuard(async () => {
            this.resetAddForm();
            this.setData({ sheetAdd: true });
        });
    },
    async openEditModal(schedule) {
        var _a;
        this.resetAddForm();
        const ttid = schedule.taskTemplateId || '';
        const tmpl = (((_a = schedule.payload) === null || _a === void 0 ? void 0 : _a.taskTemplate) || {});
        let taskType = 'custom';
        if (schedule.type === schedule_2.ScheduleType.chat)
            taskType = 'chat';
        else if (schedule.type === schedule_2.ScheduleType.relax)
            taskType = 'relax';
        const editTypeTitle = taskType === 'chat' ? 'AI聊愈' : taskType === 'relax' ? '放松' : '自定义';
        const isHabit = Boolean(tmpl.isHabit);
        const habitDay = padHabit(tmpl.habitDay);
        this.setData({
            sheetAdd: true,
            isEditMode: true,
            editingTemplateId: ttid,
            editTypeTitle,
            selectedTaskType: taskType,
            customDescription: taskType === 'custom' ? schedule.desc || '' : '',
            selectedAlarm: schedule.alarm || null,
            alarmDisplayText: schedule.alarm || '未设置',
            isRepeating: isHabit,
            habitDay,
            repeatDisplayText: repeatLabel(isHabit, habitDay),
        });
        if (taskType === 'relax') {
            this.setData({ isLoadingResources: true });
            if (schedule_1.scheduleStore.allResources.length === 0) {
                await schedule_1.scheduleStore.loadResources();
            }
            let tag = '音疗';
            let rid = schedule.resourceId || '';
            if (rid) {
                const found = schedule_1.scheduleStore.allResources.find((r) => r.id === rid);
                if (found === null || found === void 0 ? void 0 : found.tagLevel1Name)
                    tag = found.tagLevel1Name;
            }
            this.setData({ selectedRelaxTag: tag, selectedResourceId: rid, isLoadingResources: false });
            this.refreshFilteredResources();
        }
    },
    onCloseAdd() {
        this.setData({ sheetAdd: false, sheetAlarm: false, sheetRepeat: false });
        this.resetAddForm();
    },
    async onPickTaskType(e) {
        const t = e.currentTarget.dataset.type;
        if (!t)
            return;
        this.setData({ selectedTaskType: t, customTaskError: '', selectedResourceId: '' });
        if (t === 'relax') {
            this.setData({ isLoadingResources: true });
            if (schedule_1.scheduleStore.allResources.length === 0 && !schedule_1.scheduleStore.isLoadingResources) {
                await schedule_1.scheduleStore.loadResources();
            }
            this.setData({ isLoadingResources: false });
            this.refreshFilteredResources();
        }
    },
    onRelaxFilter(e) {
        const tag = e.currentTarget.dataset.tag || null;
        const cur = this.data.selectedRelaxTag;
        const next = cur === tag ? null : tag;
        this.setData({ selectedRelaxTag: next, selectedResourceId: '' });
        this.refreshFilteredResources();
    },
    refreshFilteredResources() {
        const list = schedule_1.scheduleStore.filteredRelaxResources(this.data.selectedRelaxTag).map((r) => ({
            ...r,
            _cover: coverOf(r),
        }));
        this.setData({ filteredResources: list });
    },
    onPickResource(e) {
        const id = e.currentTarget.dataset.id;
        if (id)
            this.setData({ selectedResourceId: id });
    },
    onCustomInput(e) {
        this.setData({ customDescription: e.detail.value, customTaskError: '' });
    },
    onOpenAlarmForm() {
        const v = this.data.selectedAlarm || '09:00';
        const parts = v.split(':');
        const alarmPickerValue = parts.length === 2
            ? `${String(parts[0]).padStart(2, '0')}:${String(parts[1]).padStart(2, '0')}`
            : '09:00';
        this.setData({
            sheetAlarm: true,
            alarmContext: 'form',
            alarmTaskId: '',
            alarmPickerValue,
        });
    },
    onOpenRepeatForm() {
        this.setData({
            sheetRepeat: true,
            repeatTempRepeating: this.data.isRepeating,
            repeatTempHabitDay: [...this.data.habitDay],
        });
    },
    onDismissRepeat() {
        this.setData({ sheetRepeat: false });
    },
    onAlarmPickerChange(e) {
        this.setData({ alarmPickerValue: e.detail.value });
    },
    onCloseAlarmOnly() {
        this.setData({ sheetAlarm: false });
    },
    async onAlarmConfirm() {
        const time = this.data.alarmPickerValue;
        if (this.data.alarmContext === 'task') {
            const id = this.data.alarmTaskId;
            if (!id) {
                this.setData({ sheetAlarm: false });
                return;
            }
            const ok = await schedule_1.scheduleStore.setTaskAlarmById(id, time);
            wx.showToast({ title: ok ? '提醒已更新' : '设置失败', icon: ok ? 'success' : 'none' });
            if (ok) {
                this.setData({ sheetAlarm: false });
                this.applyDayUi();
            }
            return;
        }
        this.setData({
            selectedAlarm: time,
            alarmDisplayText: time,
            sheetAlarm: false,
        });
    },
    async onAlarmRemove() {
        if (this.data.alarmContext === 'task') {
            const id = this.data.alarmTaskId;
            if (!id) {
                this.setData({ sheetAlarm: false });
                return;
            }
            const ok = await schedule_1.scheduleStore.setTaskAlarmById(id, null);
            wx.showToast({ title: ok ? '已关闭提醒' : '操作失败', icon: ok ? 'success' : 'none' });
            if (ok) {
                this.setData({ sheetAlarm: false });
                this.applyDayUi();
            }
            return;
        }
        this.setData({
            selectedAlarm: null,
            alarmDisplayText: '未设置',
            sheetAlarm: false,
        });
    },
    onToggleNoRepeat() {
        this.setData({
            repeatTempRepeating: false,
            repeatTempHabitDay: [false, false, false, false, false, false, false],
        });
    },
    onToggleWeekday(e) {
        const i = Number(e.currentTarget.dataset.i);
        if (Number.isNaN(i) || i < 0 || i > 6)
            return;
        const arr = [...this.data.repeatTempHabitDay];
        if (!this.data.repeatTempRepeating) {
            this.setData({ repeatTempRepeating: true });
        }
        arr[i] = !arr[i];
        this.setData({ repeatTempHabitDay: arr });
    },
    onRepeatDone() {
        const hasDay = this.data.repeatTempHabitDay.some(Boolean);
        const finalRepeating = hasDay ? this.data.repeatTempRepeating : false;
        const habit = hasDay ? [...this.data.repeatTempHabitDay] : [false, false, false, false, false, false, false];
        this.setData({
            isRepeating: finalRepeating,
            habitDay: habit,
            repeatDisplayText: repeatLabel(finalRepeating, habit),
            sheetRepeat: false,
        });
    },
    async onSubmitAdd() {
        if (this.data.submitting)
            return;
        const guarded = await (0, phone_guard_1.openPhoneGuardPromise)(() => this.phoneGuardOpenSheet(), () => this.phoneGuardCloseSheet());
        if (!guarded)
            return;
        const selectedDay = new Date(this.data.selectedDayTs);
        const checkinTime = (0, schedule_date_1.toCheckinTimeString)(selectedDay);
        let title = '';
        let description = '';
        let resourceId;
        let chatType;
        const t = this.data.selectedTaskType;
        if (t === 'chat') {
            title = 'AI心理助手';
            description = '与AI心理聊愈师进行对话';
            chatType = 'chat';
        }
        else if (t === 'relax') {
            const res = schedule_1.scheduleStore.allResources.find((r) => r.id === this.data.selectedResourceId);
            if (!res) {
                wx.showToast({ title: '请选择一个放松资源', icon: 'none' });
                return;
            }
            title = res.tagLevel2Name || res.title || '放松';
            description = res.title || '';
            resourceId = res.id;
        }
        else {
            const desc = this.data.customDescription.trim();
            if (!desc) {
                this.setData({ customTaskError: '请输入任务描述' });
                return;
            }
            title = '生活打卡';
            description = desc;
        }
        const params = {
            taskType: t,
            resourceId,
            chatType,
            title,
            description,
            isHabit: this.data.isRepeating,
            habitDay: this.data.habitDay,
            alarm: this.data.selectedAlarm || undefined,
            score: 10,
            checkinTime,
        };
        if (this.data.isEditMode && !this.data.editingTemplateId) {
            wx.showToast({ title: '无法更新：缺少模板ID', icon: 'none' });
            return;
        }
        this.setData({ submitting: true });
        try {
            let ok = false;
            if (this.data.isEditMode && this.data.editingTemplateId) {
                ok = await schedule_1.scheduleStore.updateTask(this.data.editingTemplateId, params);
            }
            else {
                ok = await schedule_1.scheduleStore.createTask(params);
            }
            wx.showToast({
                title: ok ? (this.data.isEditMode ? '更新成功' : '创建成功') : '操作失败',
                icon: ok ? 'success' : 'none',
            });
            if (ok) {
                this.onCloseAdd();
                await this.reloadTasks();
            }
        }
        catch (e) {
            (0, common_1.printError)('[schedule] submit', e);
            wx.showToast({ title: '提交失败', icon: 'none' });
        }
        finally {
            this.setData({ submitting: false });
        }
    },
});
