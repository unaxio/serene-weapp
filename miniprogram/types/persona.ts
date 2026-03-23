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
  /** 静态资源路径，与 Web 端一致 */
  icon?: string
}

export interface AgentPersonaResponse {
  statusCode?: number
  data?: AgentPersona[]
}
