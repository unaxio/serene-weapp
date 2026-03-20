export interface PersonaSelection {
  agentPersonaId: string | null
  digitalPersonaId: string | null
  digitalPersonaNameEn: string | null
  digitalPersonaPhoto: string | null
}

type Listener = () => void

function keyAgent(mode: string) {
  return `selected_agent_persona_id_${mode}`
}
function keyDigitalId(mode: string) {
  return `selected_digital_persona_id_${mode}`
}
function keyDigitalName(mode: string) {
  return `selected_digital_persona_name_en_${mode}`
}
function keyDigitalPhoto(mode: string) {
  return `selected_digital_persona_photo_${mode}`
}

class PersonaStore {
  selections: Record<string, PersonaSelection> = {}
  initialized: Record<string, boolean> = {}
  private listeners = new Set<Listener>()

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  private notify() {
    this.listeners.forEach((f) => {
      try {
        f()
      } catch {
        /* ignore */
      }
    })
  }

  getSelectionByMode(mode: string): PersonaSelection {
    return (
      this.selections[mode] || {
        agentPersonaId: null,
        digitalPersonaId: null,
        digitalPersonaNameEn: null,
        digitalPersonaPhoto: null,
      }
    )
  }

  getAgentPersonaId(mode: string): string | null {
    return this.selections[mode]?.agentPersonaId || null
  }

  getDigitalPersonaNameEn(mode: string): string | null {
    return this.selections[mode]?.digitalPersonaNameEn || null
  }

  initializeMode(mode: string) {
    if (this.initialized[mode]) return
    const agentPersonaId = wx.getStorageSync(keyAgent(mode)) || null
    const digitalPersonaId = wx.getStorageSync(keyDigitalId(mode)) || null
    const digitalPersonaNameEn = wx.getStorageSync(keyDigitalName(mode)) || null
    const digitalPersonaPhoto = wx.getStorageSync(keyDigitalPhoto(mode)) || null
    this.selections[mode] = {
      agentPersonaId,
      digitalPersonaId,
      digitalPersonaNameEn,
      digitalPersonaPhoto,
    }
    this.initialized[mode] = true
    this.notify()
  }

  setAgentPersonaId(mode: string, id: string | null) {
    if (!this.selections[mode]) {
      this.selections[mode] = {
        agentPersonaId: null,
        digitalPersonaId: null,
        digitalPersonaNameEn: null,
        digitalPersonaPhoto: null,
      }
    }
    this.selections[mode].agentPersonaId = id
    if (id) wx.setStorageSync(keyAgent(mode), id)
    else wx.removeStorageSync(keyAgent(mode))
    this.notify()
  }

  setDigitalPersona(mode: string, id: string | null, nameEn: string | null, photo: string | null) {
    if (!this.selections[mode]) {
      this.selections[mode] = {
        agentPersonaId: null,
        digitalPersonaId: null,
        digitalPersonaNameEn: null,
        digitalPersonaPhoto: null,
      }
    }
    const s = this.selections[mode]
    s.digitalPersonaId = id
    s.digitalPersonaNameEn = nameEn
    s.digitalPersonaPhoto = photo
    if (id) wx.setStorageSync(keyDigitalId(mode), id)
    else wx.removeStorageSync(keyDigitalId(mode))
    if (nameEn) wx.setStorageSync(keyDigitalName(mode), nameEn)
    else wx.removeStorageSync(keyDigitalName(mode))
    if (photo) wx.setStorageSync(keyDigitalPhoto(mode), photo)
    else wx.removeStorageSync(keyDigitalPhoto(mode))
    this.notify()
  }
}

export const personaStore = new PersonaStore()
