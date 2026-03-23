"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.applyDefaultDigitalPersonaForChat = exports.DEFAULT_DIGITAL_PERSONA_MEI = void 0;
const persona_1 = require("../stores/persona");
/** 聊愈页固定使用 Mei 数字人形象（与产品约定写死） */
exports.DEFAULT_DIGITAL_PERSONA_MEI = {
    id: '6924351e0082d74392c3f50b',
    name: 'Mei',
    nameEn: 'Mei',
    photo: 'digital-persona-photo/2025/11/24/28b716.c697cac29b146fe364f3da47.png.webp',
};
const CHAT_MODE = 'Chat';
function applyDefaultDigitalPersonaForChat() {
    persona_1.personaStore.initializeMode(CHAT_MODE);
    persona_1.personaStore.setDigitalPersona(CHAT_MODE, exports.DEFAULT_DIGITAL_PERSONA_MEI.id, exports.DEFAULT_DIGITAL_PERSONA_MEI.nameEn, exports.DEFAULT_DIGITAL_PERSONA_MEI.photo);
}
exports.applyDefaultDigitalPersonaForChat = applyDefaultDigitalPersonaForChat;
