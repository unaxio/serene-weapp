"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAgentPersonaById = exports.getAgentPersonaList = exports.getDigitalPersonaList = void 0;
const request_1 = __importDefault(require("../utils/request"));
const AGENT_PERSONA_PRODUCT_CODE = 'MP_ENTERPRISE';
function getDigitalPersonaList() {
    return request_1.default.get('/digital-persona');
}
exports.getDigitalPersonaList = getDigitalPersonaList;
function getAgentPersonaList(productCode = AGENT_PERSONA_PRODUCT_CODE) {
    const code = productCode || AGENT_PERSONA_PRODUCT_CODE;
    return request_1.default.get(`/agent-persona?productCode=${encodeURIComponent(code)}`);
}
exports.getAgentPersonaList = getAgentPersonaList;
async function getAgentPersonaById(id) {
    const r = await request_1.default.get(`/agent-persona/${id}`);
    return r && typeof r === 'object' && 'data' in r && r.data ? r.data : r;
}
exports.getAgentPersonaById = getAgentPersonaById;
