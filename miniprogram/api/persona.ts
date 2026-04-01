import request from '../utils/request'
import type { AgentPersona, AgentPersonaResponse, DigitalPersonaResponse } from '../types/persona'

const AGENT_PERSONA_PRODUCT_CODE = 'MP_ENTERPRISE'

export function getDigitalPersonaList(): Promise<DigitalPersonaResponse> {
  return request.get<DigitalPersonaResponse>('/digital-persona')
}

export function getAgentPersonaList(productCode: string = AGENT_PERSONA_PRODUCT_CODE): Promise<AgentPersonaResponse> {
  const code = productCode || AGENT_PERSONA_PRODUCT_CODE
  return request.get<AgentPersonaResponse>(
    `/agent-persona?productCode=${encodeURIComponent(code)}`
  )
}

export async function getAgentPersonaById(id: string): Promise<AgentPersona> {
  const r = await request.get<AgentPersona & { data?: AgentPersona }>(`/agent-persona/${id}`)
  return r && typeof r === 'object' && 'data' in r && r.data ? r.data : r
}
