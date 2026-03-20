"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAgentPersonaById = exports.getAgentPersonaList = exports.getDigitalPersonaList = void 0;
const request_1 = __importDefault(require("../utils/request"));
function getDigitalPersonaList() {
    return request_1.default.get('/digital-persona');
}
exports.getDigitalPersonaList = getDigitalPersonaList;
function getAgentPersonaList(channel) {
    const channelParam = channel || '';
    return request_1.default.get(`/agent-persona?channel=${encodeURIComponent(channelParam)}`);
}
exports.getAgentPersonaList = getAgentPersonaList;
async function getAgentPersonaById(id) {
    const r = await request_1.default.get(`/agent-persona/${id}`);
    return r && typeof r === 'object' && 'data' in r && r.data ? r.data : r;
}
exports.getAgentPersonaById = getAgentPersonaById;
