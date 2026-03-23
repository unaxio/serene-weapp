"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.scheduleStore = void 0;
const task_adapter_1 = require("../utils/task-adapter");
const schedule_date_1 = require("../utils/schedule-date");
const task_list_1 = require("../api/task-list");
const resource_1 = require("../api/resource");
const tag_1 = require("../api/tag");
const common_1 = require("../utils/common");
class ScheduleStore {
    constructor() {
        this.weekData = [];
        this.dateIndexedData = {};
        this.allResources = [];
        this.tag1List = [];
        this.isLoadingTasks = false;
        this.isLoadingResources = false;
        this.cachedFilteredResources = null;
        this.lastTag1Name = undefined;
    }
    getSchedulesForDate(date) {
        var _a;
        const key = (0, schedule_date_1.formatDateKey)(date);
        return (_a = this.dateIndexedData[key]) !== null && _a !== void 0 ? _a : [];
    }
    hasScheduleForDate(date) {
        var _a;
        const key = (0, schedule_date_1.formatDateKey)(date);
        return ((_a = this.dateIndexedData[key]) !== null && _a !== void 0 ? _a : []).length > 0;
    }
    filteredRelaxResources(tag1Name) {
        if (this.cachedFilteredResources !== null &&
            this.lastTag1Name === tag1Name &&
            this.allResources.length > 0) {
            return this.cachedFilteredResources;
        }
        let result;
        if (!tag1Name) {
            result = this.allResources;
        }
        else {
            const currentTag1 = this.tag1List.find((t) => t.name === tag1Name);
            if (!currentTag1 || !currentTag1.tag2List.length) {
                result = [];
            }
            else {
                const tag2Ids = new Set(currentTag1.tag2List.map((t2) => t2.id));
                result = this.allResources.filter((r) => r.tagLevel2Id && tag2Ids.has(r.tagLevel2Id));
            }
        }
        this.cachedFilteredResources = result;
        this.lastTag1Name = tag1Name;
        return result;
    }
    normalizeTaskListPayload(raw) {
        if (Array.isArray(raw))
            return raw;
        if (raw && typeof raw === 'object') {
            const o = raw;
            if (Array.isArray(o.items))
                return o.items;
            if (Array.isArray(o.list))
                return o.list;
            if (Array.isArray(o.data))
                return o.data;
            if (o.data && typeof o.data === 'object') {
                const inner = o.data;
                if (Array.isArray(inner.items))
                    return inner.items;
            }
        }
        return [];
    }
    async loadWeekData() {
        this.isLoadingTasks = true;
        try {
            const response = (await (0, task_list_1.getTaskList)());
            let tasks;
            if (Array.isArray(response)) {
                tasks = response;
            }
            else if (response && typeof response === 'object') {
                const r = response;
                tasks = this.normalizeTaskListPayload(r.data !== undefined ? r.data : r);
            }
            else {
                tasks = [];
            }
            const weekData = task_adapter_1.TaskAdapter.fromTaskList(tasks);
            const indexed = {};
            for (const schedule of weekData) {
                const dk = (0, schedule_date_1.formatDateKey)(new Date(schedule.dateTime));
                if (!indexed[dk])
                    indexed[dk] = [];
                indexed[dk].push(schedule);
            }
            this.weekData = weekData;
            this.dateIndexedData = indexed;
        }
        catch (e) {
            (0, common_1.printError)('[scheduleStore] loadWeekData', e);
            this.weekData = [];
            this.dateIndexedData = {};
        }
        finally {
            this.isLoadingTasks = false;
        }
    }
    async loadResources() {
        this.isLoadingResources = true;
        try {
            const [tag1Response, resourceResponse] = await Promise.all([(0, tag_1.getTag1List)(), (0, resource_1.getResourceList)({ pageSize: 100 })]);
            const tagRaw = tag1Response;
            const resRaw = resourceResponse;
            this.tag1List = tagRaw.data || [];
            this.allResources = (resRaw.data && resRaw.data.items) || [];
            this.cachedFilteredResources = null;
            this.lastTag1Name = undefined;
        }
        catch (e) {
            (0, common_1.printError)('[scheduleStore] loadResources', e);
            this.tag1List = [];
            this.allResources = [];
            this.cachedFilteredResources = null;
            this.lastTag1Name = undefined;
        }
        finally {
            this.isLoadingResources = false;
        }
    }
    async createTask(params) {
        try {
            const body = {
                taskType: params.taskType,
                title: params.title,
                description: params.description,
                isHabit: params.isHabit,
                habitDay: params.habitDay,
                score: params.score,
                checkinTime: params.checkinTime,
            };
            if (params.resourceId)
                body.resourceId = params.resourceId;
            if (params.chatType)
                body.chatType = params.chatType;
            if (params.alarm)
                body.alarm = params.alarm;
            const res = await (0, task_list_1.createTaskTemplateApi)(body);
            if ((0, task_list_1.isApiSuccess)(res)) {
                await this.loadWeekData();
                return true;
            }
            return false;
        }
        catch (e) {
            (0, common_1.printError)('[scheduleStore] createTask', e);
            return false;
        }
    }
    async updateTask(taskTemplateId, params) {
        try {
            const body = {
                taskType: params.taskType,
                title: params.title,
                description: params.description,
                isHabit: params.isHabit,
                habitDay: params.habitDay,
                score: params.score,
                checkinTime: params.checkinTime,
            };
            if (params.resourceId)
                body.resourceId = params.resourceId;
            if (params.chatType)
                body.chatType = params.chatType;
            if (params.alarm)
                body.alarm = params.alarm;
            const res = await (0, task_list_1.updateTaskTemplateApi)(taskTemplateId, body);
            if ((0, task_list_1.isApiSuccess)(res)) {
                await this.loadWeekData();
                return true;
            }
            return false;
        }
        catch (e) {
            (0, common_1.printError)('[scheduleStore] updateTask', e);
            return false;
        }
    }
    async deleteTaskById(taskId) {
        const ok = await (0, task_list_1.deleteTaskSafe)(taskId);
        if (ok) {
            this.weekData = this.weekData.filter((item) => item.taskId !== taskId);
            for (const dateKey of Object.keys(this.dateIndexedData)) {
                this.dateIndexedData[dateKey] = this.dateIndexedData[dateKey].filter((item) => item.taskId !== taskId);
                if (this.dateIndexedData[dateKey].length === 0)
                    delete this.dateIndexedData[dateKey];
            }
        }
        return ok;
    }
    async checkinTaskById(taskId) {
        try {
            const checkinAt = new Date().toISOString();
            const res = await (0, task_list_1.checkinTaskApi)(taskId, checkinAt);
            if ((0, task_list_1.isApiSuccess)(res)) {
                await this.loadWeekData();
                return true;
            }
            return false;
        }
        catch (e) {
            (0, common_1.printError)('[scheduleStore] checkin', e);
            return false;
        }
    }
    async setTaskAlarmById(taskId, time) {
        const ok = await (0, task_list_1.setTaskAlarmSafe)(taskId, time);
        if (ok)
            await this.loadWeekData();
        return ok;
    }
}
exports.scheduleStore = new ScheduleStore();
