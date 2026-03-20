export interface DigitalPersona {
  id: string
  name?: string
  nameEn?: string
  photo?: string
}

export interface DigitalPersonaResponse {
  statusCode?: number
  data?: DigitalPersona[]
}

export interface AgentPersona {
  id: string
  name?: string
  description?: string
  welcomeMessage?: string
}

export interface AgentPersonaResponse {
  statusCode?: number
  data?: AgentPersona[]
}
