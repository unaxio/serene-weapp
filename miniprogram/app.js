"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
/// <reference path="../typings/index.d.ts" />
const userinfo_1 = require("./stores/userinfo");
App({
    globalData: {
        userInfoStore: userinfo_1.userInfoStore,
    },
    onLaunch() {
        userinfo_1.userInfoStore.restoreUserInfo();
    },
});
