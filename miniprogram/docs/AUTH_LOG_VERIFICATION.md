# 鉴权日志 `[auth#NN]` 验证说明

- 序号在 **`App.onLaunch` 里 `resetAuthLogSequence()`** 后从 1 递增。
- 控制台过滤：`auth#` 或 `[auth#`。
- **Network** 应对齐带 `→ 发起 GET /auth/status` 的那条日志（仅当「体内」判断有 token 时才会出现）。

---

## 场景 A：冷启动、本地无 token、微信登录成功

从 `App.onLaunch` 起，**连续 22 条** `authLog`（即 `[auth#01]` … `[auth#22]`），文案要点如下（序号与控制台 `auth#` 一致时可逐条核对）：

| `auth#` | 预期含有关键字 |
|---------|----------------|
| 01 | `App.onLaunch` |
| 02 | `restoreUserInfo` `app.onLaunch` … **无完整本地凭据** |
| 03 | `launcher Page.onLoad 开始` |
| 04 | `runInitialAuth 开始` |
| 05 | `restoreUserInfo` `runInitialAuth` … **无完整本地凭据** |
| 06 | `checkAuthStatus 新起一轮` |
| 07 | `checkAuthStatus 体内：读 storage` … **无 token，不请求 /auth/status** |
| 08 | `checkAuthStatus inFlight 已清除` |
| 09 | `runInitialAuth 结束` … **未登录，将走 doWxLogin** |
| 10 | `launcher 分支：runInitialAuth=false → doWxLogin` |
| 11 | `doWxLogin 开始` |
| 12 | `wx.login 成功` → `/auth/wx_login` |
| 13 | `/auth/wx_login 已返回 token` → `setToken` → `checkAuthStatus` |
| 14 | `checkAuthStatus 新起一轮`（**第二轮**，应对齐 **Network 里唯一一次** `/auth/status`） |
| 15 | `体内：读 storage` … **有 token** |
| 16 | `→ 发起 GET /auth/status` |
| 17 | `← /auth/status 响应已到达，开始解析` |
| 18 | `解析用户成功`（失败则为 `解析用户失败` + 下一行 `console.log` 原始体） |
| 19 | `checkAuthStatus inFlight 已清除` |
| 20 | `doWxLogin 成功` |
| 21 | `launcher doWxLogin 成功 → afterAuth` |
| 22 | `launcher afterAuth` |

若 **`auth#16` 从未出现** 却 Toast「获取用户信息失败」，说明第二次 `checkAuthStatus` 未真正发起请求（或 token 仍未写入 storage）。

> 注：若你在 `onLaunch` 之后、清空前又触发了其它 `authLog`（例如热重载），`auth#` 数字会整体偏移，请以**关键字顺序**为主、`#` 为辅。

---

## 场景 B：冷启动、本地已有有效 token（无需 wx_login）

从 `App.onLaunch` 起约 **14 条** `authLog`：`auth#01`～`02` 同场景 A；`auth#05` 的 `restoreUserInfo` 为 **有本地 token+userId**；随后仅 **一轮** `checkAuthStatus` 且 **一条** `→ 发起 GET /auth/status`；接着 `runInitialAuth 结束` 为 **已登录（跳过 wx 登录）** → `launcher 分支：runInitialAuth=true` → `afterAuth`。

**不应出现** `doWxLogin`、`/auth/wx_login`。

---

## 场景 C：进入带 `ensureSessionOnShow` 的 Tab（如从 chat 返回）

在场景 B 之后切到 Tab，会额外出现：

- `ensureSessionOnShow（Tab onShow）`
- `restoreUserInfo ensureSessionOnShow` …
- 可能再一次 `checkAuthStatus 新起一轮` → `→ 发起 GET /auth/status`（这是**第二次** status，属预期）

若希望减少重复请求，需单独做「距上次校验节流」类优化（当前未做）。

---

## 场景 D：并发两次 `checkAuthStatus`（仅 inFlight 合并时）

先看到 `checkAuthStatus 新起一轮`，再立刻出现：

- `checkAuthStatus 合并到 inFlight（同一次网络请求…）`

随后只有 **一条** `→ 发起 GET /auth/status`，两条调用链共享结果。
