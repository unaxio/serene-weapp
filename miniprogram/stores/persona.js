"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.personaStore = void 0;
function keyAgent(mode) {
    return `selected_agent_persona_id_${mode}`;
}
function keyDigitalId(mode) {
    return `selected_digital_persona_id_${mode}`;
}
function keyDigitalName(mode) {
    return `selected_digital_persona_name_en_${mode}`;
}
function keyDigitalPhoto(mode) {
    return `selected_digital_persona_photo_${mode}`;
}
class PersonaStore {
    constructor() {
        this.selections = {};
        this.initialized = {};
        this.listeners = new Set();
    }
    subscribe(fn) {
        this.listeners.add(fn);
        return () => this.listeners.delete(fn);
    }
    notify() {
        this.listeners.forEach((f) => {
            try {
                f();
            }
            catch (_a) {
                /* ignore */
            }
        });
    }
    getSelectionByMode(mode) {
        return (this.selections[mode] || {
            agentPersonaId: null,
            digitalPersonaId: null,
            digitalPersonaNameEn: null,
            digitalPersonaPhoto: null,
        });
    }
    getAgentPersonaId(mode) {
        var _a;
        return ((_a = this.selections[mode]) === null || _a === void 0 ? void 0 : _a.agentPersonaId) || null;
    }
    getDigitalPersonaNameEn(mode) {
        var _a;
        return ((_a = this.selections[mode]) === null || _a === void 0 ? void 0 : _a.digitalPersonaNameEn) || null;
    }
    initializeMode(mode) {
        if (this.initialized[mode])
            return;
        const agentPersonaId = wx.getStorageSync(keyAgent(mode)) || null;
        const digitalPersonaId = wx.getStorageSync(keyDigitalId(mode)) || null;
        const digitalPersonaNameEn = wx.getStorageSync(keyDigitalName(mode)) || null;
        const digitalPersonaPhoto = wx.getStorageSync(keyDigitalPhoto(mode)) || null;
        this.selections[mode] = {
            agentPersonaId,
            digitalPersonaId,
            digitalPersonaNameEn,
            digitalPersonaPhoto,
        };
        this.initialized[mode] = true;
        this.notify();
    }
    setAgentPersonaId(mode, id) {
        if (!this.selections[mode]) {
            this.selections[mode] = {
                agentPersonaId: null,
                digitalPersonaId: null,
                digitalPersonaNameEn: null,
                digitalPersonaPhoto: null,
            };
        }
        this.selections[mode].agentPersonaId = id;
        if (id)
            wx.setStorageSync(keyAgent(mode), id);
        else
            wx.removeStorageSync(keyAgent(mode));
        this.notify();
    }
    setDigitalPersona(mode, id, nameEn, photo) {
        if (!this.selections[mode]) {
            this.selections[mode] = {
                agentPersonaId: null,
                digitalPersonaId: null,
                digitalPersonaNameEn: null,
                digitalPersonaPhoto: null,
            };
        }
        const s = this.selections[mode];
        s.digitalPersonaId = id;
        s.digitalPersonaNameEn = nameEn;
        s.digitalPersonaPhoto = photo;
        if (id)
            wx.setStorageSync(keyDigitalId(mode), id);
        else
            wx.removeStorageSync(keyDigitalId(mode));
        if (nameEn)
            wx.setStorageSync(keyDigitalName(mode), nameEn);
        else
            wx.removeStorageSync(keyDigitalName(mode));
        if (photo)
            wx.setStorageSync(keyDigitalPhoto(mode), photo);
        else
            wx.removeStorageSync(keyDigitalPhoto(mode));
        this.notify();
    }
}
exports.personaStore = new PersonaStore();
