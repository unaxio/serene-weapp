import { personaStore } from '../stores/persona'

/** 聊愈页固定使用 Mei 数字人形象（与产品约定写死） */
export const DEFAULT_DIGITAL_PERSONA_MEI = {
  id: '6924351e0082d74392c3f50b',
  name: 'Mei',
  nameEn: 'Mei',
  photo: 'digital-persona-photo/2025/11/24/28b716.c697cac29b146fe364f3da47.png.webp',
} as const

const CHAT_MODE = 'Chat'

export function applyDefaultDigitalPersonaForChat() {
  personaStore.initializeMode(CHAT_MODE)
  personaStore.setDigitalPersona(
    CHAT_MODE,
    DEFAULT_DIGITAL_PERSONA_MEI.id,
    DEFAULT_DIGITAL_PERSONA_MEI.nameEn,
    DEFAULT_DIGITAL_PERSONA_MEI.photo
  )
}
