"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.setTaskAlarmSafe = exports.deleteTaskSafe = exports.isApiSuccess = exports.setTaskAlarmApi = exports.updateTaskTemplateApi = exports.createTaskTemplateApi = exports.checkinTaskApi = exports.deleteTaskById = exports.getTaskList = void 0;
const request_1 = __importDefault(require("../utils/request"));
const common_1 = require("../utils/common");
function getTaskList() {
    return request_1.default.get('/tasks/my');
}
exports.getTaskList = getTaskList;
function deleteTaskById(taskId) {
    return request_1.default.delete(`/tasks/${taskId}`);
}
exports.deleteTaskById = deleteTaskById;
function checkinTaskApi(taskId, checkinAt) {
    return request_1.default.post(`/tasks/${taskId}/checkin`, { checkinAt });
}
exports.checkinTaskApi = checkinTaskApi;
function createTaskTemplateApi(body) {
    return request_1.default.post('/task-templates', body);
}
exports.createTaskTemplateApi = createTaskTemplateApi;
function updateTaskTemplateApi(taskTemplateId, body) {
    return request_1.default.put(`/task-templates/${taskTemplateId}`, body);
}
exports.updateTaskTemplateApi = updateTaskTemplateApi;
function setTaskAlarmApi(taskId, time) {
    return request_1.default.post(`/tasks/${taskId}/setAlarm`, { time });
}
exports.setTaskAlarmApi = setTaskAlarmApi;
function isApiSuccess(res) {
    if (res == null)
        return true;
    if (typeof res !== 'object')
        return true;
    const o = res;
    if (o.statusCode !== undefined)
        return Number(o.statusCode) === 200;
    if (o.success === true)
        return true;
    if (o.code !== undefined)
        return Number(o.code) === 200;
    return true;
}
exports.isApiSuccess = isApiSuccess;
async function deleteTaskSafe(taskId) {
    try {
        const res = await deleteTaskById(taskId);
        return isApiSuccess(res);
    }
    catch (e) {
        (0, common_1.printError)('[task-list] delete', e);
        return false;
    }
}
exports.deleteTaskSafe = deleteTaskSafe;
async function setTaskAlarmSafe(taskId, time) {
    try {
        const res = await setTaskAlarmApi(taskId, time);
        return isApiSuccess(res);
    }
    catch (e) {
        (0, common_1.printError)('[task-list] setAlarm', e);
        return false;
    }
}
exports.setTaskAlarmSafe = setTaskAlarmSafe;
