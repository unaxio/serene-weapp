"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const resource_1 = require("../../api/resource");
const resource_2 = require("../../utils/resource");
const auth_guard_1 = require("../../utils/auth-guard");
Page({
    data: {
        loading: true,
        error: '',
        title: '',
        description: '',
        cover: '',
        audioUrl: '',
        playing: false,
    },
    onLoad(q) {
        const id = q.id;
        if (!id) {
            this.setData({ loading: false, error: '缺少资源 ID' });
            return;
        }
        (0, auth_guard_1.ensureSessionOnShow)().then((ok) => {
            if (ok)
                this.load(id);
        });
    },
    onUnload() {
        var _a, _b;
        const ext = this;
        (_a = ext.innerAudio) === null || _a === void 0 ? void 0 : _a.stop();
        (_b = ext.innerAudio) === null || _b === void 0 ? void 0 : _b.destroy();
        ext.innerAudio = undefined;
    },
    async load(id) {
        try {
            const raw = await (0, resource_1.getResourceDetail)(id, { long: true });
            const res = raw;
            const d = res.data || res;
            let cover = '';
            if (d.coverPath)
                cover = (0, resource_2.getImageUrl)(d.coverPath);
            let audioUrl = '';
            if (d.mediaUrl)
                audioUrl = d.mediaUrl.startsWith('http') ? d.mediaUrl : (0, resource_2.getMediaUrl)(d.mediaUrl);
            else if (d.mediaPath)
                audioUrl = (0, resource_2.getMediaUrl)(d.mediaPath);
            this.setData({
                loading: false,
                title: d.title || '资源',
                description: d.description || '',
                cover,
                audioUrl,
            });
        }
        catch (e) {
            this.setData({
                loading: false,
                error: e instanceof Error ? e.message : '加载失败',
            });
        }
    },
    toggleAudio() {
        const url = this.data.audioUrl;
        if (!url)
            return;
        const ext = this;
        if (!ext.innerAudio) {
            const ctx = wx.createInnerAudioContext();
            ctx.src = url;
            ctx.onEnded(() => this.setData({ playing: false }));
            ext.innerAudio = ctx;
        }
        const ctx = ext.innerAudio;
        if (this.data.playing) {
            ctx.pause();
            this.setData({ playing: false });
        }
        else {
            ctx.play();
            this.setData({ playing: true });
        }
    },
});
