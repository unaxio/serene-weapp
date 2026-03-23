"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TaskType = exports.ScheduleType = void 0;
/** 日程类型（与 vue3-src/types/schedule 一致） */
var ScheduleType;
(function (ScheduleType) {
    ScheduleType["relax"] = "relax";
    ScheduleType["custom"] = "custom";
    ScheduleType["chat"] = "chat";
})(ScheduleType || (exports.ScheduleType = ScheduleType = {}));
var TaskType;
(function (TaskType) {
    TaskType["chat"] = "chat";
    TaskType["relax"] = "relax";
    TaskType["custom"] = "custom";
})(TaskType || (exports.TaskType = TaskType = {}));
