"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const resource_1 = require("../../api/resource");
const task_1 = require("../../api/task");
const userinfo_1 = require("../../stores/userinfo");
const resource_2 = require("../../utils/resource");
const auth_guard_1 = require("../../utils/auth-guard");
const common_1 = require("../../utils/common");
const vip_guard_1 = require("../../utils/vip-guard");
const default_share_app_message_1 = require("../../utils/default-share-app-message");
const storage_1 = require("../../utils/storage");
function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0)
        return '00:00';
    const s = Math.floor(seconds);
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
/** 与右上角胶囊垂直居中对齐：padding-top = capsuleMidY - backBtnHalfHeight */
function computeAppBarPaddingTopPx(backButtonRpx = 64) {
    var _a;
    try {
        const sys = typeof wx.getWindowInfo === 'function'
            ? wx.getWindowInfo()
            : wx.getSystemInfoSync();
        const ww = sys.windowWidth || 375;
        const menu = wx.getMenuButtonBoundingClientRect();
        const backPx = (backButtonRpx * ww) / 750;
        if (menu.height > 0) {
            return Math.round(menu.top + menu.height / 2 - backPx / 2);
        }
        const sb = (_a = sys.statusBarHeight) !== null && _a !== void 0 ? _a : 20;
        return Math.round(sb + 4);
    }
    catch (_b) {
        return 0;
    }
}
Page({
    data: {
        loading: true,
        error: '',
        title: '',
        bgUrl: '',
        audioUrl: '',
        playing: false,
        progress: 0,
        currentTimeStr: '00:00',
        totalTimeStr: '00:00',
        totalDuration: 0,
        appBarPadStyle: '',
    },
    onShareAppMessage() {
        return (0, default_share_app_message_1.defaultShareAppMessage)();
    },
    onLoad(q) {
        const id = q.id;
        if (!id) {
            this.setData({ loading: false, error: '缺少资源 ID' });
            return;
        }
        const ext = this;
        ext._resourceId = id;
        ext._seekDragging = false;
        (0, auth_guard_1.ensureSessionOnShow)().then(async (ok) => {
            if (!ok)
                return;
            if (!userinfo_1.userInfoStore.isVipMember) {
                await (0, vip_guard_1.openVipGuardPromise)({
                    content: '疗愈内容需开通会员后方可收听，请先兑换会员码。',
                });
                this.setData({ loading: false });
                wx.navigateBack({ fail: () => { } });
                return;
            }
            void this.load(id);
        });
    },
    alignAppBarWithCapsule() {
        const pt = computeAppBarPaddingTopPx();
        if (pt > 0) {
            this.setData({ appBarPadStyle: `padding-top:${pt}px` });
        }
    },
    onReady() {
        this.alignAppBarWithCapsule();
    },
    onShow() {
        this.alignAppBarWithCapsule();
    },
    onUnload() {
        this.destroyAudio();
    },
    stopRelaxPlayTimeTracking() {
        const ext = this;
        if (ext._playTimeTimer != null) {
            clearInterval(ext._playTimeTimer);
            ext._playTimeTimer = undefined;
        }
    },
    startRelaxPlayTimeTracking() {
        const ext = this;
        if (ext._playTimeTimer != null)
            return;
        ext._playTimeTimer = setInterval(() => {
            var _a;
            ext._actualPlayTime = ((_a = ext._actualPlayTime) !== null && _a !== void 0 ? _a : 0) + 1;
            this.maybeReportRelaxCheckinComplete();
        }, 1000);
    },
    /** 与 AudioPlayer.vue：actualPlayTime >= floor(mediaDuration * 0.7) 时触发一次 */
    maybeReportRelaxCheckinComplete() {
        var _a, _b;
        const ext = this;
        if (ext._checkinRelaxReported)
            return;
        const target = (_a = ext._targetCheckinSeconds) !== null && _a !== void 0 ? _a : 0;
        if (target <= 0)
            return;
        if (((_b = ext._actualPlayTime) !== null && _b !== void 0 ? _b : 0) < target)
            return;
        const resourceId = ext._resourceId;
        if (!resourceId)
            return;
        ext._checkinRelaxReported = true;
        void (0, task_1.reportCheckinEvent)({ type: 'relax', resourceId }).catch((err) => {
            (0, common_1.printError)('[relax-detail] 上报 relax 打卡事件失败', err);
        });
    },
    resetRelaxCheckinState(apiDurationSec) {
        const ext = this;
        this.stopRelaxPlayTimeTracking();
        ext._relaxApiDuration = apiDurationSec;
        ext._actualPlayTime = 0;
        ext._checkinRelaxReported = false;
        ext._targetCheckinSeconds =
            apiDurationSec > 0 ? Math.floor(apiDurationSec * 0.7) : 0;
    },
    updateRelaxCheckinTargetFromPlayer(ctxDurationSec) {
        var _a;
        const ext = this;
        if (ext._checkinRelaxReported)
            return;
        const apiD = (_a = ext._relaxApiDuration) !== null && _a !== void 0 ? _a : 0;
        const ref = apiD > 0 ? apiD : ctxDurationSec > 0 ? ctxDurationSec : 0;
        ext._targetCheckinSeconds = ref > 0 ? Math.floor(ref * 0.7) : 0;
    },
    applyBackgroundAudioSource(ctx, startFrom = 0) {
        const title = this.data.title || '疗愈音频';
        ctx.title = title;
        ctx.epname = title;
        if (this.data.bgUrl)
            ctx.coverImgUrl = this.data.bgUrl;
        ctx.startTime = startFrom;
        if (this.data.audioUrl)
            ctx.src = this.data.audioUrl;
    },
    unbindBackgroundAudioEvents(ctx) {
        var _a, _b, _c, _d, _e, _f, _g;
        (_a = ctx.offCanplay) === null || _a === void 0 ? void 0 : _a.call(ctx);
        (_b = ctx.offTimeUpdate) === null || _b === void 0 ? void 0 : _b.call(ctx);
        (_c = ctx.offPlay) === null || _c === void 0 ? void 0 : _c.call(ctx);
        (_d = ctx.offPause) === null || _d === void 0 ? void 0 : _d.call(ctx);
        (_e = ctx.offStop) === null || _e === void 0 ? void 0 : _e.call(ctx);
        (_f = ctx.offEnded) === null || _f === void 0 ? void 0 : _f.call(ctx);
        (_g = ctx.offError) === null || _g === void 0 ? void 0 : _g.call(ctx);
    },
    destroyAudio() {
        var _a, _b, _c;
        const ext = this;
        this.stopRelaxPlayTimeTracking();
        this.setData({ playing: false });
        try {
            (_a = ext.innerAudio) === null || _a === void 0 ? void 0 : _a.stop();
            (_b = ext.innerAudio) === null || _b === void 0 ? void 0 : _b.destroy();
        }
        catch (_d) {
            /* ignore */
        }
        ext.innerAudio = undefined;
        try {
            if (ext.bgAudio)
                this.unbindBackgroundAudioEvents(ext.bgAudio);
            (_c = ext.bgAudio) === null || _c === void 0 ? void 0 : _c.stop();
        }
        catch (_e) {
            /* ignore */
        }
        ext.bgAudio = undefined;
    },
    onBack() {
        this.destroyAudio();
        wx.navigateBack({ delta: 1 });
    },
    onRetry() {
        const id = this._resourceId;
        if (!id)
            return;
        this.setData({ loading: true, error: '' });
        void this.load(id);
    },
    async load(id) {
        this.destroyAudio();
        this._seekDragging = false;
        try {
            const raw = await (0, resource_1.getResourceDetail)(id, { long: true });
            const res = raw;
            const d = res.data || res;
            let bgUrl = '';
            if (d.backgroundImagePath)
                bgUrl = (0, resource_2.getImageUrl)(d.backgroundImagePath);
            else if (d.coverPath)
                bgUrl = (0, resource_2.getImageUrl)(d.coverPath);
            let audioUrl = '';
            if (d.mediaUrl)
                audioUrl = d.mediaUrl.startsWith('http') ? d.mediaUrl : (0, resource_2.getMediaUrl)(d.mediaUrl);
            else if (d.mediaPath)
                audioUrl = (0, resource_2.getMediaUrl)(d.mediaPath);
            const totalFromApi = typeof d.mediaDuration === 'number' && d.mediaDuration > 0 ? d.mediaDuration : 0;
            this.resetRelaxCheckinState(totalFromApi);
            this.setData({
                loading: false,
                error: '',
                title: d.title || '资源',
                bgUrl,
                audioUrl,
                totalDuration: totalFromApi,
                totalTimeStr: formatTime(totalFromApi),
                progress: 0,
                currentTimeStr: '00:00',
                playing: false,
            });
            if (audioUrl) {
                this.initAudio(audioUrl, totalFromApi);
            }
        }
        catch (e) {
            this.setData({
                loading: false,
                error: e instanceof Error ? e.message : '加载失败',
            });
        }
    },
    initAudio(url, fallbackDuration) {
        this.destroyAudio();
        const ext = this;
        const useBackgroundAudio = (0, storage_1.isLockScreenContinuePlayEnabled)();
        ext.useBackgroundAudio = useBackgroundAudio;
        ext._bgManuallyStopped = false;
        if (useBackgroundAudio) {
            const ctx = wx.getBackgroundAudioManager();
            ext.bgAudio = ctx;
            this.unbindBackgroundAudioEvents(ctx);
            this.applyBackgroundAudioSource(ctx);
            ctx.onCanplay(() => {
                const dur = ctx.duration;
                if (dur && dur > 0) {
                    this.setData({ totalDuration: dur, totalTimeStr: formatTime(dur) });
                    this.updateRelaxCheckinTargetFromPlayer(dur);
                }
                else if (fallbackDuration > 0) {
                    this.setData({
                        totalDuration: fallbackDuration,
                        totalTimeStr: formatTime(fallbackDuration),
                    });
                }
            });
            ctx.onTimeUpdate(() => {
                if (this._seekDragging)
                    return;
                const dur = this.data.totalDuration || ctx.duration || 0;
                if (dur <= 0)
                    return;
                const t = ctx.currentTime;
                const p = Math.min(100, Math.max(0, (t / dur) * 100));
                this.setData({
                    currentTimeStr: formatTime(t),
                    progress: p,
                });
            });
            ctx.onPlay(() => {
                this.setData({ playing: true });
                this.startRelaxPlayTimeTracking();
            });
            ctx.onPause(() => {
                this.setData({ playing: false });
                this.stopRelaxPlayTimeTracking();
            });
            ctx.onStop(() => {
                ext._bgManuallyStopped = true;
                this.setData({ playing: false });
                this.stopRelaxPlayTimeTracking();
            });
            ctx.onEnded(() => {
                this.setData({ playing: false, progress: 0, currentTimeStr: '00:00' });
                this.stopRelaxPlayTimeTracking();
                if (ext.useBackgroundAudio && !ext._bgManuallyStopped && this.data.audioUrl) {
                    this.applyBackgroundAudioSource(ctx);
                }
            });
            ctx.onError((err) => {
                console.error('[relax-detail] background audio', err);
            });
            return;
        }
        wx.setInnerAudioOption({ obeyMuteSwitch: false });
        const ctx = wx.createInnerAudioContext();
        ext.innerAudio = ctx;
        ctx.loop = true;
        ctx.autoplay = true;
        ctx.src = url;
        ctx.onCanplay(() => {
            const dur = ctx.duration;
            if (dur && dur > 0) {
                this.setData({ totalDuration: dur, totalTimeStr: formatTime(dur) });
                this.updateRelaxCheckinTargetFromPlayer(dur);
            }
            else if (fallbackDuration > 0) {
                this.setData({
                    totalDuration: fallbackDuration,
                    totalTimeStr: formatTime(fallbackDuration),
                });
            }
        });
        ctx.onTimeUpdate(() => {
            if (this._seekDragging)
                return;
            const dur = this.data.totalDuration || ctx.duration || 0;
            if (dur <= 0)
                return;
            const t = ctx.currentTime;
            const p = Math.min(100, Math.max(0, (t / dur) * 100));
            this.setData({
                currentTimeStr: formatTime(t),
                progress: p,
            });
        });
        ctx.onPlay(() => {
            this.setData({ playing: true });
            this.startRelaxPlayTimeTracking();
        });
        ctx.onPause(() => {
            this.setData({ playing: false });
            this.stopRelaxPlayTimeTracking();
        });
        ctx.onStop(() => {
            this.setData({ playing: false });
            this.stopRelaxPlayTimeTracking();
        });
        ctx.onError((err) => {
            console.error('[relax-detail] audio', err);
        });
    },
    toggleAudio() {
        const ext = this;
        const ctx = ext.useBackgroundAudio ? ext.bgAudio : ext.innerAudio;
        if (!ctx)
            return;
        if (this.data.playing) {
            ext._bgManuallyStopped = false;
            ctx.pause();
        }
        else {
            if (ext.useBackgroundAudio) {
                const bg = ctx;
                ext._bgManuallyStopped = false;
                if (!bg.src && this.data.audioUrl) {
                    this.applyBackgroundAudioSource(bg);
                    return;
                }
                bg.play();
                setTimeout(() => {
                    if (!this.data.playing && this.data.audioUrl) {
                        this.applyBackgroundAudioSource(bg, 0);
                    }
                }, 120);
                return;
            }
            ctx.play();
        }
    },
    onSliderChanging(e) {
        const p = Number(e.detail.value);
        this._seekDragging = true;
        const dur = this.data.totalDuration;
        const t = dur > 0 ? (p / 100) * dur : 0;
        this.setData({
            progress: p,
            currentTimeStr: formatTime(t),
        });
    },
    onSliderChange(e) {
        const p = Number(e.detail.value);
        const dur = this.data.totalDuration;
        const t = dur > 0 ? (p / 100) * dur : 0;
        const ext = this;
        const ctx = ext.useBackgroundAudio ? ext.bgAudio : ext.innerAudio;
        if (ctx && dur > 0) {
            try {
                ctx.seek(t);
            }
            catch (_a) {
                /* ignore */
            }
        }
        ext._seekDragging = false;
        this.setData({
            progress: p,
            currentTimeStr: formatTime(t),
        });
    },
});
