/// <reference path="../typings/index.d.ts" />
import { userInfoStore } from './stores/userinfo'
import { authLog, resetAuthLogSequence } from './utils/common'

App<IAppOption>({
  globalData: {
    userInfoStore: userInfoStore as unknown,
  },
  onLaunch() {
    resetAuthLogSequence()
    authLog('App.onLaunch')
    userInfoStore.restoreUserInfo('app.onLaunch')
  },
})
