import request from '../utils/request'
import type { AgentPersona, AgentPersonaResponse, DigitalPersonaResponse } from '../types/persona'

export function getDigitalPersonaList(): Promise<DigitalPersonaResponse> {
  return request.get<DigitalPersonaResponse>('/digital-persona')
}

export function getAgentPersonaList(channel?: string): Promise<AgentPersonaResponse> {
  const channelParam = channel || ''
  return request.get<AgentPersonaResponse>(`/agent-persona?channel=${encodeURIComponent(channelParam)}`)
}

export async function getAgentPersonaById(id: string): Promise<AgentPersona> {
  const r = await request.get<AgentPersona & { data?: AgentPersona }>(`/agent-persona/${id}`)
  return r && typeof r === 'object' && 'data' in r && r.data ? r.data : r
}
