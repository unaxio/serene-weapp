"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TaskAdapter = void 0;
const schedule_1 = require("../types/schedule");
const TaskStatusDone = 'done';
/**
 * 将 /tasks/my 单条 Task 转为 ScheduleCard（逻辑对齐 vue3-src/utils/taskAdapter）
 */
class TaskAdapter {
    static fromTask(task) {
        try {
            let taskTemplateId = '';
            let taskTemplate = null;
            const rawTtid = task.taskTemplateId;
            if (rawTtid && typeof rawTtid === 'object') {
                const o = rawTtid;
                taskTemplateId = String(o.id || o._id || '');
                taskTemplate = o;
            }
            else if (rawTtid) {
                taskTemplateId = String(rawTtid);
            }
            if (!taskTemplate && task.taskTemplate && typeof task.taskTemplate === 'object') {
                taskTemplate = task.taskTemplate;
                if (!taskTemplateId && taskTemplate) {
                    taskTemplateId = String(taskTemplate.id || taskTemplate._id || '');
                }
            }
            let taskType = 'custom';
            if (taskTemplate) {
                const tt = taskTemplate.taskType;
                taskType = typeof tt === 'string' ? tt : 'custom';
            }
            const taskTypeStr = String(taskType).toLowerCase();
            let scheduleType;
            if (taskTypeStr === 'chat')
                scheduleType = schedule_1.ScheduleType.chat;
            else if (taskTypeStr === 'relax')
                scheduleType = schedule_1.ScheduleType.relax;
            else
                scheduleType = schedule_1.ScheduleType.custom;
            const taskId = String(task.id || task._id || '');
            if (!task.checkinStartTime) {
                const taskDate = new Date();
                return {
                    type: schedule_1.ScheduleType.custom,
                    title: String(task.title || '任务'),
                    desc: String(task.description || ''),
                    score: Number(task.score) || 0,
                    status: false,
                    dateTime: taskDate.toISOString(),
                    taskId,
                    taskTemplateId,
                };
            }
            const taskDate = TaskAdapter.getTaskDate(String(task.checkinStartTime));
            let resourceId;
            const rid = taskTemplate === null || taskTemplate === void 0 ? void 0 : taskTemplate.resourceId;
            if (rid && typeof rid === 'object') {
                const o = rid;
                resourceId = String(o.id || o._id || '');
            }
            else if (rid) {
                resourceId = String(rid);
            }
            const statusStr = String(task.status || '').toLowerCase();
            const isDone = statusStr === TaskStatusDone || statusStr === 'done';
            return {
                type: scheduleType,
                resourceId,
                resourceTitle: taskTemplate === null || taskTemplate === void 0 ? void 0 : taskTemplate.title,
                title: String(task.title || ''),
                desc: String(task.description || ''),
                score: Number(task.score) || 0,
                status: isDone,
                dateTime: taskDate.toISOString(),
                payload: { task, taskTemplate: taskTemplate || undefined },
                taskId,
                taskTemplateId,
                checkinAt: task.checkinAt,
                checkinStartTime: task.checkinStartTime,
                checkinEndTime: task.checkinEndTime,
                alarm: task.alarm,
            };
        }
        catch (e) {
            return {
                type: schedule_1.ScheduleType.custom,
                title: '任务解析失败',
                desc: e instanceof Error ? e.message : '未知错误',
                score: 0,
                status: false,
                dateTime: new Date().toISOString(),
                taskId: String((task === null || task === void 0 ? void 0 : task.id) || (task === null || task === void 0 ? void 0 : task._id) || ''),
                taskTemplateId: '',
            };
        }
    }
    static fromTaskList(tasks) {
        if (!Array.isArray(tasks))
            return [];
        return tasks.map((t) => this.fromTask(t));
    }
    static getTaskDate(checkinStartTime) {
        const d = new Date(checkinStartTime);
        if (Number.isNaN(d.getTime()))
            return new Date();
        return new Date(d.getFullYear(), d.getMonth(), d.getDate());
    }
}
exports.TaskAdapter = TaskAdapter;
