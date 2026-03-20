export enum MessageType {
  user = 'user',
  ai = 'ai',
}

export interface Message {
  content: string
  type: MessageType
  timestamp: number
  isPending?: boolean
  isStopped?: boolean
}

export interface ChatItem {
  role: 'assistant' | 'user'
  content: string
}

export interface ChatReplyRequest {
  userId: string
  textValue: string
  agentPersonaId?: string
  conversationId?: string | null
  lang?: string
  personaChannel?: string
  chatList?: ChatItem[]
}

export interface SSEEvent {
  event?: string
  answer?: string
  conversation_id?: string
  [key: string]: unknown
}
