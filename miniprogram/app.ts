/// <reference path="../typings/index.d.ts" />
import { userInfoStore } from './stores/userinfo'

App<IAppOption>({
  globalData: {
    userInfoStore: userInfoStore as unknown,
  },
  onLaunch() {
    userInfoStore.restoreUserInfo()
  },
})
