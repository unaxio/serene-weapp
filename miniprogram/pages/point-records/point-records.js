"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const points_1 = require("../../api/points");
const auth_guard_1 = require("../../utils/auth-guard");
Page({
    data: {
        loading: true,
        textDump: '',
    },
    onLoad() {
        (0, auth_guard_1.ensureSessionOnShow)().then((ok) => {
            if (ok)
                this.load();
        });
    },
    async load() {
        try {
            const res = await (0, points_1.getPointRecords)(1, 30);
            this.setData({
                loading: false,
                textDump: JSON.stringify(res, null, 2),
            });
        }
        catch (e) {
            this.setData({
                loading: false,
                textDump: e instanceof Error ? e.message : '加载失败',
            });
        }
    },
});
