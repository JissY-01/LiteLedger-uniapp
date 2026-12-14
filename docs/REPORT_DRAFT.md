# 移动应用开发期末项目报告（填写草稿）

> **使用说明**：本草稿严格按照《阳光学院移动应用开发期末项目报告（2026-2027 学年第一学期）》模板结构整理，已补全设计、代码位置、已修复缺陷及规范说明。**带有【待填写】/【待实测后填写】的字段（个人信息、双端实测结果、截图编号、通过数 P/Q、手写签名）必须由你完成实际运行测试后如实补充，切勿预填“通过”结论。**

---

## 封面基本信息

- **项目名称**：极简个人云记账本（LiteLedger-uniapp）
- **项目版本**：`v1.0.0`
- **专业班级**：【填写】
- **学生姓名**：【填写】
- **学号**：【填写】
- **任课教师**：蒋廷锋
- **目标运行端**：H5 动态网页端（Chrome）+ 微信小程序端（微信开发者工具）
- **后端/云端方案**：uniCloud（支付宝云）+ `uni-id-pages` / clientDB (JQL)
- **演示方式**：【从课堂演示 / 录屏讲解 / GitHub 代码仓库 / 图文说明中勾选】
- **完成日期**：2026 年 12 月 __ 日

---

## 一、需求与设计

- **A1 需求与任务约束明确**：见 [docs/DESIGN.md](DESIGN.md) 第一节（需求清单 R01～R10，关联 TC01～TC12）。
- **A2 页面结构合理**：见 [docs/DESIGN.md](DESIGN.md) 第二节（含 Mermaid 页面层级与导航结构图源文件，页面注册见 `src/src/pages.json`）。
- **A3 交互流程完整**：见 [docs/DESIGN.md](DESIGN.md) 第三节（含登录拦截、加载、空数据、输入错误、请求异常恢复完整流程图）。
- **A4 功能模块与数据设计对应需求**：见 [docs/DESIGN.md](DESIGN.md) 第四节映射表，数据字典引用第三部分 C1。

---

## 二、核心功能实现与验收

### B1 开发环境与技术方案

| 项目 | 实际使用情况 | 选择理由或适用限制 |
| --- | --- | --- |
| 开发工具与框架 | HBuilderX `【填写实际版本号】`、uni-app、Vue 3 (`<script setup>`) | 一套代码编译 H5 与微信小程序双端，内置 `uni_modules` 生态与云开发联调 |
| 后端与数据服务 | uniCloud（支付宝云）、clientDB (JQL)、DB Schema、`uni-id-co`、`uni-captcha-co` | 免运维 Serverless 架构，通过 DB Schema 声明式配置实现字段校验与行级权限隔离 |
| 运行环境 | 目标端一：Chrome `【填写版本】`（H5）；目标端二：微信开发者工具 `【填写版本】`（微信小程序）；OS：Windows | 覆盖 Web 动态页面与移动终端小程序两类必做目标端 |

### B2 核心功能及代码位置

| 功能编号与名称 | 需求与实现知识点 | 代码/配置位置 | 运行证据与用例 |
| --- | --- | --- | --- |
| F01 账号注册与图形验证码 | R01；`uni-forms` 表单校验、`uni-captcha`、`uni-id-co.registerUser`、协议勾选 | `src/src/uni_modules/uni-id-pages/pages/register/register.vue`、`config.js`、`uni-id/config.json` | 【图号、TC01】 |
| F02 账号登录与安全退出 | R02；Token 有效期校验、`uni-id-co.login/logout`、`store` 响应式同步与缓存清理 | `src/src/uni_modules/uni-id-pages/pages/login/login-withpwd.vue`、`src/src/utils/auth.js` (`getAuthState`/`safeLogout`) | 【图号、TC02】 |
| F03 页面导航与路由传参 | R03；`pages.json` TabBar 与 `uniIdRouter`、`uni.navigateTo` 传参、`onLoad(options)` 读取 | `src/src/pages.json`、`src/src/pages/index/index.vue` (`goEdit`)、`src/src/pages/bill/edit.vue` (`onLoad`) | 【图号、TC03】 |
| F04 账单新增与边界校验 | R04/R09；Vue 3 `reactive` 双向绑定、金额与备注 `L=30` 双重校验、`db.collection('bus_bills').add()` | `src/src/pages/bill/edit.vue` (`handleSubmit`)、`src/src/utils/format.js` (`validateBillForm`)、`bus_bills.schema.json` | 【图号、TC04、TC09】 |
| F05 账单列表查询与异常恢复 | R05/R10；JQL 条件查询、下拉刷新、空数据态、异常捕获与“点击重试”恢复 | `src/src/pages/index/index.vue` (`loadBills`)、`src/src/utils/auth.js` (`parseCloudError`) | 【图号、TC05、TC10】 |
| F06 账单回填修改与二次确认删除 | R06/R07；`doc(id).get()` 回填、`picker` 索引绑定、`doc(id).update()`、`uni.showModal` 确认 `remove()` | `src/src/pages/bill/edit.vue` (`fetchDetail`/`handleSubmit`/`handleDelete`) | 【图号、TC06、TC07】 |
| F07 条件筛选、搜索与分类统计 | R08；类型切换、JQL 正则转义搜索（备注/分类）、`computed` 聚合占比与进度条渲染 | `src/src/pages/index/index.vue`、`src/src/pages/stats/stats.vue`、`src/src/utils/format.js` (`escapeJqlRegExp`/`computeCategoryStats`) | 【图号、TC08】 |

### B4 各类开发成果位置
- **H5 动态页面与 WEB 框架代码**：`src/src/pages/`、`src/src/utils/`、`src/src/App.vue`、`src/src/pages.json`；运行证据见 `docs/screenshots/h5/`【实测后补图号】。
- **移动终端应用**：未实施（本次按跨端必做要求验证 H5 与微信小程序两端）。
- **移动终端小程序**：`src/src/manifest.json` (`mp-weixin`) 及全套 uni-app 跨端源码；运行与业务流程证据见 `docs/screenshots/mp-weixin/`【实测后补图号】。

### D1 / D2 核心功能验收记录
- 完整测试用例设计见 [docs/TEST_CASES.md](TEST_CASES.md)。
- 本地静态配置与纯函数边界单元测试：`node scripts/verify-project.mjs`（验证配置文件、Schema、触发器、等价类边界值、正则转义、账号脱敏与统计聚合）。
- **双端执行统计（实测完成后填写）**：通过数 `P = 【待填】`；总数 `N = 10`（核心功能 TC01～TC10）；`Q = P/N = 【待填】%`；核心功能得分 `= 40×Q = 【待填】` 分。

---

## 三、数据与权限

- **C1 数据模型与校验合理**：集合 `bus_bills` 完整定义见 `src/src/uniCloud-alipay/database/bus_bills.schema.json` 与 `bus_bills.schema.ext.js`，字段表见 [docs/DESIGN.md](DESIGN.md) C1 节；绕过前端直接入库拦截测试脚本见 [docs/TEST_CASES.md](TEST_CASES.md) 第三节【实测后补截图】。
- **C2 数据操作结果正确**：增（`add`）、查（`where` + `orderBy` + `limit(500)`）、改（`doc(id).update`）、删（`doc(id).remove`）全部配备异步 `try/catch/finally` 状态恢复与防重复提交锁。
- **C3 身份与访问权限有效**：
  - 可信身份来源：`uni-id-co` 签发并验证 JWT，服务端自动注入可信 `auth.uid`；
  - 记录归属与最小权限：`bus_bills.schema.json` 配置 `user_id.forceDefaultValue = { "$env": "uid" }`，读写改删均限定 `doc.user_id == auth.uid`，并在 `bus_bills.schema.ext.js` 的 `beforeUpdate` 中删除客户端可能夹带的 `user_id`/`create_date`，客户端无法伪造或篡改他人身份；
  - 三类权限实测记录（未登录 / 本人 / 跨用户越权）：见 TC11、TC12【实测后填入请求与响应截图】。
- **C4 个人信息处理适当**：
  - 最小必要收集：仅收集用户名、密码（服务端 HMAC-SHA256 加盐哈希）及选填昵称，移除 Android/第三方无关权限与未启用 OAuth 入口；
  - 脱敏展示：`src/src/utils/format.js` 中 `maskUsername()` 隐藏账号中间字符；
  - 源码与仓库安全检查：真实 `uni-id/config.json` 已加入 `.gitignore`，仓库仅保留脱敏模板 `config.example.json`；日志不打印密码与 Token。

---

## 四、测试调试与跨端分析

### D3 真实缺陷定位与修复记录

#### BUG-01：缺少 `uni-id` 服务端配置文件导致注册/登录直接报错
- **缺陷与复现**：初次联调点击登录或注册调用 `uni-id-co` 时失败，无法签发 Token。
- **原因与定位证据**：排查 `uni-id-co/lib/utils/config.js` 第 51 行及 `uni-id-common/index.js`，发现 `uni_modules/uni-config-center/.../uni-id/config.json` 文件缺失，`App.vue` 亦未调用 `uniIdPageInit()`，且 `pages.json` 未配置 `uniIdRouter`。
- **修改与复测**：新增 `uni-id/config.json`（并配置 `.gitignore` + `config.example.json` 模板），在 `App.vue` 接入 `uniIdPageInit()`，在 `pages.json` 配置 `uniIdRouter` 并精简 `uni-id-pages/config.js` 的 `loginTypes` 为 `['username']`。【复测后补截图】

#### BUG-02：首页 JQL 搜索拼接未转义正则特殊字符且受默认 `limit(20)` 截断
- **缺陷与复现**：在首页搜索框输入 `+`、`(`、`/` 等符号时查询异常；当账单超过 20 条时，列表及统计结果缺失旧记录。
- **原因与定位证据**：原 `pages/index/index.vue` 第 96 行直接拼接 ``/${keyword.value}/.test(remark)``，未对正则元字符转义；且 `index.vue` 与 `stats.vue` 均未指定 `.limit()`，触发 uniCloud 默认 20 条返回限制。
- **修改与复测**：在 `utils/format.js` 新增 `escapeJqlRegExp()` 转义正则元字符并支持备注/分类双字段不区分大小写检索；查询显式补充 `.limit(500)`。单元测试 `node scripts/verify-project.mjs` 已通过。【双端复测后补截图】

#### BUG-03：统计页假用户名兜底、退出未撤销服务端会话及编辑页分类 `picker` 回填复位
- **缺陷与复现**：1) 未登录切换至「统计与我的」时误显示硬编码 `'User2026'`（脱敏为 `Us***26`）；2) 退出仅清本地 storage 未调 `uniIdCo.logout()`；3) 编辑非首项分类账单时打开 `picker` 仍停留在第 0 项。
- **原因与定位证据**：原 `stats.vue` 第 45 行写死 fallback `'User2026'`、第 75 行直接删缓存未同步 `store` 与服务端；原 `edit.vue` 第 34 行 `<picker>` 未绑定 `:value`。
- **修改与复测**：`stats.vue` 接入响应式 `store` 与 `getAuthState()`，改用 `safeLogout()` 同步撤销服务端 Token；`edit.vue` 绑定 `:value="categoryIndex"` 并增加详情不存在/越权错误面板。【双端复测后补截图】

### D4 至少两种目标端验证
- 目标端一：H5 端（Chrome 浏览器，版本 `【填写】`）——执行 TC01～TC12【实测后填写结果与图号】。
- 目标端二：微信小程序端（微信开发者工具，基础库 `【填写】`）——执行 TC01～TC10【实测后填写结果与图号】。

### D5 主要跨端差异分析与处理

| 差异及影响 | 原因与处理方案 | 复测结果与证据 |
| --- | --- | --- |
| `picker` 下拉选择器在 H5 宽屏/桌面端弹窗呈现为空白气泡且贴近右边界被裁切，切换支出/收入动态变更选项后无法看见分类项 | uni-app H5 桌面模式将 `<picker>` 渲染为依赖触发元素定位的气泡弹层，动态 `:range` 与右对齐布局下易出现空白或越界。将 `pages/bill/edit.vue` 的分类选择重构为基于 Flex 换行的跨端分类标签网格（`.cat-grid` / `.cat-chip`），一键直选，H5 与微信小程序表现完全一致 | 双端复测通过（见 `h5/00_D5_bug_h5_picker_blank_before.png`、`h5/05_TC04_add_category_chips_fixed.png`、`mp-weixin/05_TC04_add_category_chips.png`） |
| 模板 `<text>` 标签内的字符 `>` 在 H5 端正常显示，在微信小程序 WXML 编译后显示为原始实体 `&gt;` | Vue 3 uni-app 编译至小程序 WXML 时会将 `>` 转义为 `&gt;`，而小程序 `<text>` 默认不解码 HTML 实体。将 `pages/index/index.vue` 与 `pages/stats/stats.vue` 中的箭头统一替换为 Unicode 字符 `›` | 已修复（修复前差异证据见 `mp-weixin/08_TC04_home_after_add.png`、`mp-weixin/12_TC08_C4_stats_expense_masked.png`） |
| 首页右下角悬浮按钮（`+ 记一笔`）在 H5 端与微信小程序端距底部高度不一致，H5 易与 TabBar 重叠 | H5 端 TabBar 为 CSS 固定层（占用 `--window-bottom`），微信小程序 TabBar 为原生组件（页面视口已扣除 TabBar 高度）。在 `pages/index/index.vue` 中将 `.fab-btn` 定位改为 `bottom: calc(var(--window-bottom, 0px) + 40rpx);` | 【双端复测后补对比截图】 |
| 协议条款链接使用 `<web-view>` 打开外部 URL 在微信小程序端受业务域名白名单限制且原配置为 `https://xxx` 死链 | 新建应用内置页面 `src/src/pages/common/agreement.vue` 并在 `pages.json` 注册；修改 `uni-id-pages-agreements.vue` 对 `/pages/` 路由直接调用 `uni.navigateTo`，双端一致离线可用 | 【双端复测后补截图】 |
| 未登录跳转若在首页 `onShow` 直接调用 `uni.navigateTo`，H5 与小程序点击返回键会触发反复跳转死循环 | 改为首页与统计页展示清晰“未登录引导卡”，同时由 `pages.json` 的 `uniIdRouter.needLogin` 保护 `pages/bill/edit`，登录成功后 `reLaunch` 回首页 | 【双端复测后补截图】 |

---

## 五、项目演示及工程伦理

- **F1 清楚演示核心流程**：演示顺序建议：`未登录拦截 → 新用户注册（含协议与验证码）→ 退出与重新登录 → 新增账单 → 边界输入拦截（空/超额/31字备注）→ 编辑回填与修改 → 删除取消与确认删除 → 条件筛选/搜索与分类统计 → 断网重试恢复 → 跨用户越权拦截`。
- **F2 准确解释个人完成内容**：【结合你实际编写与调试过程如实填写个人完成模块与设计取舍】。
- **F3 标注第三方或 AI 来源**：
  - 第三方开源组件：DCloud 官方 `uni-id-pages`、`uni-id-common`、`uni-captcha`、`uni-config-center`、`uni-forms`、`uni-easyinput`、`uni-popup`（来源：DCloud 插件市场，MIT/Apache 开源许可；用于账号体系与基础表单 UI，本人按需精简登录方式并改造协议跳转逻辑）。
  - AI 辅助工具：Antigravity（使用日期：2026-12-14；辅助用于排查半成品项目缺失配置与 Bug、重构公共工具模块、编写自动化校验脚本及整理设计/测试文档；本人已逐文件审阅理解并在 HBuilderX 中双端运行验证）。
- **F4 说明具体责任措施**：
  - **隐私保护与用户权益**：落实最小必要采集（仅用户名/密码）、密码服务端 HMAC-SHA256 哈希、页面账号脱敏展示（`maskUsername`）、账单归属强隔离（`bus_bills.schema.json` + `schema.ext.js`）及内置透明协议页（`pages/common/agreement.vue`）；退出登录主动注销服务端会话。
  - **信息安全与合规**：敏感配置文件 `uni-id/config.json` 纳入 `.gitignore` 防止密钥上传公开仓库。
