# Serene 微信小程序（vue3-src → 原生迁移）

本文档供新开 Cursor 对话或其它协作者快速了解迁移范围、目录约定与后续可做细节，便于逐页调整 UI/交互。

## 目标与范围

- 从 **`vue3-src/`**（Vue3 + Pinia + Router + Naive UI）迁到 **`miniprogram/`** 微信**原生**（WXML/WXSS/TS/JSON），**不用** uni-app/Taro。
- **逻辑**：Pinia → 无框架 **TS 单例**；网络 → **`wx.request`**；鉴权存储 → **`token` / `user_id`**（`wx.setStorageSync`）。
- **本期已做**：微信登录（`wx.login` → `/auth/wx_login` → `/auth/status`）+ 问卷壳、原生 **tabBar** 四页、聊愈（SSE）、报告列表 + 简化报告弹层（下载仅占位）、知行/疗愈/我的/子页的**可用骨架**。

## 目录与关键文件

| 区域 | 路径 | 说明 |
|------|------|------|
| 入口 | `miniprogram/app.ts`、`miniprogram/app.json` | 首屏 `launcher`，tab 四页，`libVersion` 等 |
| 环境 | `miniprogram/config/env.ts` | 模拟器：`localhost` + `cdn.../dev`；真机/体验版：线上 API + `cdn.../prod`；`USE_LOCAL_API_IN_DEVTOOLS` |
| 请求 | `miniprogram/utils/request.ts` | Bearer、业务 `statusCode`/`code` 与 Vue 版对齐 |
| SSE | `miniprogram/utils/sse-wx.ts` | `enableChunked` + `onChunkReceived`，协议对齐原 `useSSE` |
| 存储 | `miniprogram/constants/storage-keys.ts`、`utils/storage.ts` | `token`、`user_id` |
| 用户态 | `miniprogram/stores/userinfo.ts` | `doWxLogin`、`checkAuthStatus`、订阅通知 |
| 人设 | `miniprogram/stores/persona.ts`、`stores/rootTab.ts` | 本地 wx.storage；底栏显隐 |
| 鉴权 | `miniprogram/utils/auth-guard.ts` | 启动鉴权、各页 `onShow` 防假登录 |
| 聊天核心 | `miniprogram/services/chat-engine.ts` | 从 `useChat` 抽的状态机 + SSE |
| API | `miniprogram/api/*.ts` | auth/chat/persona/report/resource/tag/task-list/points/mood 等 |
| 组件 | `questionnaire-modal/*`、`report-modal/*` | 问卷、报告弹层 |
| 数据 | `miniprogram/data/onboarding.ts` | 问卷题目（中文） |
| 页面 | `pages/launcher`、`chat`、`schedule`、`relax`、`profile`、`report-list`、`point-records`、`relax-detail` | 见下节 |
| 资源 | `miniprogram/assets/images/`、`assets/tab/` | 图、tab 占位 PNG |
| TS 构建 | `miniprogram/tsconfig.json`、`package.json` → **`npm run build:mp`** | **源码以 `.ts` 为准**；`.js` 只应由 **tsc** 或 **微信开发者工具自带的 TS 编译** 生成，**不要**在仓库里手抄维护与 TS 重复的 `.js` |

## 页面与导航

- **`pages/launcher/launcher`**：恢复 token → `checkAuthStatus`；失败则静默 `wx.login` → `/auth/wx_login` → `/auth/status`；需问卷则 `questionnaire-modal`；否则 `wx.switchTab` 到聊愈。
- **Tab（`app.json` tabBar）**：`chat` / `schedule` / `relax` / `profile`。
- **子页**：`report-list`、`point-records`、`relax-detail`（`?id=`）。
- **RootTabs.vue**：未迁 DOM，用 **原生 tabBar** 替代。

## 约定与注意点

- **严禁** `window` / `document` / `location`；改页时继续遵守。
- **JWT**：登录成功写 **`token`**；请求头 `Authorization: Bearer …`。
- **中文**：未接 i18n，文案硬编码或来自 `data/onboarding.ts`。
- **CDN**：`utils/resource.ts` 使用 `env.ts` 的 `CDN_STATIC_PREFIX`（模拟器 `/dev`，正式与体验版 `/prod`）。
- **改 TS 后**：在本机执行 **`npm run build:mp`**，或在开发者工具中开启/使用 **TypeScript 编译**，让 `.js` 由工具生成；不要手写与 `.ts` 并行的业务 `.js`。

## 与 Vue 版的差异 / 适合逐页细化的方向

- **Chat**：已具备 idle、选人设、SSE、结束对话、生成报告、简化 UI；原 `ChatDialog`/`DigitalHuman`/复杂样式可逐页对齐 `vue3-src`。
- **Report**：`report-modal` 仅摘要级展示 + 下载 Toast；完整报告块、图表、样式可对齐 `vue3-src/components/report/*`。
- **Schedule（知行）**：已按 `ScheduleComponent` + 添加/提醒/重复底部弹窗重写；细节仍可继续对齐 Vue。
- **Profile**：无 Calendar/KeywordsPanel/Mood 图标等复杂块；设置、改密、疗愈值入口已有。
- **Relax**：标签 + 网格 + 详情 + 音频；滚动恢复、更细交互可对齐 `RelaxPage.vue`。
- **Point records**：当前为 **JSON 文本** 方便联调，可改成正式列表 UI。

## 源码对照（调某页时在 vue3-src 中打开）

- 壳与登录：`vue3-src/App.vue`、`components/LoginModal.vue`、`QuestionnaireModal.vue`
- 聊天：`views/ChatPage.vue`、`composables/useChat.ts`、`composables/useSSE.ts`、`api/chat.ts`
- 报告：`views/ReportListPage.vue`、`components/report/*`、`api/report.ts`
- 其它 Tab：`views/SchedulePage.vue`、`RelaxPage.vue`、`ProfilePage.vue`、`router/index.ts`

## 本地开发

```bash
npm install
npm run build:mp   # 可选：用 tsc 将 miniprogram 下 .ts 编译为同目录 .js（若你只用开发者工具自动编 TS，可按项目习惯不跑）
```

在微信开发者工具中：**项目根目录**（含 `project.config.json`），`miniprogramRoot` 指向 `miniprogram/`。模拟器连本地 API 时需勾选「不校验合法域名」；真机与体验版自动请求 `https://serene.org.cn/api`。若要在工具内也打线上，将 `env.ts` 里 `USE_LOCAL_API_IN_DEVTOOLS` 设为 `false`。

---

新开 Cursor 对话时，可说明：**当前要改的小程序页面路径 + 对应的 `vue3-src` 文件**，便于对齐细节。
