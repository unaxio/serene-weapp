"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
/// <reference path="../typings/index.d.ts" />
const userinfo_1 = require("./stores/userinfo");
const common_1 = require("./utils/common");
App({
    globalData: {
        userInfoStore: userinfo_1.userInfoStore,
    },
    onLaunch() {
        (0, common_1.resetAuthLogSequence)();
        (0, common_1.authLog)('App.onLaunch');
        userinfo_1.userInfoStore.restoreUserInfo('app.onLaunch');
    },
});
