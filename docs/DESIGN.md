# LiteLedger-uniapp 需求与设计文档

> 对应《移动应用开发期末项目报告》**一、需求与设计（A1～A4）**与**三、数据与权限（C1）**。

---

## A1 需求与任务约束明确

### 1. 应用背景与目标
面向高校在校生日常收支记录场景，开发一款轻量、跨端、私有数据严格隔离的个人云记账本 **极简云记账（LiteLedger）**。用户可在手机浏览器（H5）或微信小程序中随时完成注册登录、快速记账、多条件检索、账单维护及收支分类占比统计。

### 2. 用户角色与任务约束
- **用户角色**：已注册个人普通用户（支持多账号独立使用，账号间数据严格隔离）；未登录访客（仅允许访问登录、注册及协议页面，禁止读写受限业务数据）。
- **目标运行端**：**H5 动态网页端**（Chrome 浏览器）与 **微信小程序端**（微信开发者工具）。
- **技术与安全约束**：
  - 前端使用 uni-app（Vue 3 `<script setup>`），布局采用 Flex + `rpx` 响应式适配；
  - 后端使用 uniCloud（支付宝云），身份体系基于 `uni-id-pages` / `uni-id-co`，数据读写采用 clientDB（JQL）+ DB Schema 权限与服务端规则双重校验；
  - 严格遵循个人信息最小必要原则，不强制采集手机号/定位/通讯录等非必要敏感信息，页面账号脱敏展示，源码与仓库严禁提交明文密钥。

### 3. 需求与可检验验收条件清单

| 需求编号 | 用户与场景 | 需求和约束 | 可检验的验收条件（关联 TC） |
| --- | --- | --- | --- |
| R01 | 未登录访客首次使用 | 支持用户名、选填昵称、8~16 位中强度密码及图形验证码注册账号，并同意协议 | 合法输入提交成功并自动进入首页；弱密码/重复用户名/错误验证码拦截提示（TC01） |
| R02 | 已注册用户登录与退出 | 支持账号密码登录、持久化 Token 校验及安全退出（同步撤销服务端会话并清理缓存） | 登录成功拉取本人数据；退出后跳转登录页且本地缓存清空，无法继续访问私有数据（TC02） |
| R03 | 已登录用户页面切换 | 支持 TabBar 切换（账单明细 / 统计与我的）及点击账单携带 `_id` 跳转编辑页与返回 | 路由跳转正常、编辑页正确读取 `options.id` 并回填原记录（TC03） |
| R04 | 已登录用户新增记账 | 支持选择支出/收入、输入金额（0.01~99999.99）、选择分类及填写备注（≤30字） | 提交后写入 `bus_bills`（服务端绑定 `user_id`），返回首页列表及顶部概览同步更新（TC04） |
| R05 | 已登录用户查看账单 | 按创建时间倒序动态展示本人账单列表，支持下拉刷新及空数据友好提示 | 列表正确渲染分类、备注、时间与正负金额；无记录时显示空状态引导（TC05） |
| R06 | 已登录用户修改账单 | 点击历史账单回填类型、金额、分类与备注，修改提交后云端与首页列表同步更新 | 修改后返回首页金额/备注/统计实时更新，且无法篡改 `user_id`/`create_date`（TC06） |
| R07 | 已登录用户删除账单 | 编辑页点击删除弹出二次确认框，点击“取消”保留记录，点击“确定”删除并刷新 | 取消后记录保留；确认后云端删除且列表移除该项（TC07） |
| R08 | 已登录用户搜索与统计 | 支持按收支类型（全部/支出/收入）和备注/分类关键词筛选；统计页展示收支总览与分类占比 | 搜索匹配准确且支持特殊符号安全转义；统计页分类汇总与占比进度条正确展示（TC08） |
| R09 | 异常/边界输入防护 | 前端与 Schema 双重校验：拦截空金额、0、负数、超额（>99999.99）、3位小数及备注超长（>30字） | 所有非法边界输入给出明确提示并阻止无效入库；合法边界（0.01/99999.99/30字）正常入库（TC09） |
| R10 | 网络异常与越权防护 | 断网/请求失败时捕获异常、展示错误提示与“点击重试”恢复；未登录及跨用户越权请求被服务端拒绝 | 断网提示可恢复；未登录或用户 A 访问/改/删用户 B 账单被 DB Schema 拒绝（TC10、TC11、TC12） |

---

## A2 页面结构与布局适配

### 1. 页面层级与导航结构图

```mermaid
flowchart TD
    Launch["应用启动 App.vue (uniIdPageInit)"] --> Index["pages/index/index (TabBar: 账单明细)"]
    Launch --> Stats["pages/stats/stats (TabBar: 统计与我的)"]

    Index -->|"未登录点击登录"| Login["uni-id-pages/pages/login/login-withpwd"]
    Index -->|"未登录点击注册"| Register["uni-id-pages/pages/register/register"]
    Login <-->|"注册/返回"| Register
    Login -->|"查看协议"| Agreement["pages/common/agreement (用户协议/隐私政策)"]
    Register -->|"查看协议"| Agreement
    Login -->|"登录成功 reLaunch"| Index

    Index -->|"点击 +记一笔"| EditAdd["pages/bill/edit (新增模式)"]
    Index -->|"点击账单项 ?id=xxx"| EditMod["pages/bill/edit (编辑/删除模式)"]
    EditAdd -->|"保存成功 navigateBack"| Index
    EditMod -->|"保存/删除 navigateBack"| Index

    Stats -->|"点击协议与隐私入口"| Agreement
    Stats -->|"点击退出登录 safeLogout"| Login
```

### 2. 路由与适配策略说明
- **`pages.json` 与 TabBar**：注册 6 个页面，底部 TabBar 包含「账单明细」与「统计与我的」两个高频入口；配置 `uniIdRouter` 对 `pages/bill/edit` 进行前置登录拦截，并启用 `resToLogin: true` 自动处理 Token 过期。
- **Flex 与 `rpx` 适配**：全站卡片、列表项、概览四宫格、搜索栏与表单行均基于 Flex 弹性布局，尺寸与间距使用 `rpx` 单位以自适应不同屏幕宽度。
- **跨端 TabBar 安全距离**：首页悬浮按钮 `.fab-btn` 使用 `bottom: calc(var(--window-bottom, 0px) + 40rpx)`，自动适配 H5 端固定底部 TabBar（50px）与微信小程序原生 TabBar 的坐标差异。

---

## A3 核心交互流程与状态机

```mermaid
flowchart LR
    Start["进入账单首页 onShow"] --> AuthCheck{"校验登录态 getAuthState()"}
    AuthCheck -->|"未登录/Token过期"| Guard["展示未登录引导卡 (登录/注册按钮)"]
    AuthCheck -->|"已登录"| Loading["加载中状态 loading=true"]
    Loading --> Query["JQL 查询 bus_bills (where user_id==$cloudEnv_uid)"]
    Query -->|"网络/接口异常"| ErrorState["展示错误提示 + 点击重试按钮"]
    ErrorState -->|"点击重试"| Loading
    Query -->|"Token失效"| ClearAuth["清理本地登录态并提示重新登录"]
    Query -->|"返回 data.length == 0"| EmptyState["展示空状态 (区分无数据/无搜索匹配)"]
    Query -->|"返回 data.length > 0"| ListState["渲染收支概览 + 账单列表"]
    ListState -->|"点击某项"| EditPage["跳转 edit.vue?id=_id 回填表单"]
    EditPage -->|"提交表单"| Validate{"validateBillForm() 前端校验"}
    Validate -->|"非法输入"| ToastErr["Toast 提示并阻止提交"]
    Validate -->|"校验通过"| CloudWrite["add / update 写入 uniCloud (Schema 二次校验)"]
    CloudWrite -->|"成功"| BackRefresh["navigateBack 返回首页触发 onShow 刷新"]
    CloudWrite -->|"失败"| RecoverBtn["Toast 报错并恢复提交按钮状态"]
```

---

## A4 功能模块与数据接口映射

| 需求编号 | 模块职责与关键流程 | 数据集合及接口 | 设计与实现位置 |
| --- | --- | --- | --- |
| R01 / R02 | 账号注册、登录、会话维持与退出销毁 | `uni-id-users`、`opendb-verify-codes`；`uni-id-co.registerUser / login / logout`、`uni-captcha-co.getImageCaptcha` | `src/src/App.vue`、`src/src/uni_modules/uni-id-pages/config.js`、`src/src/utils/auth.js` |
| R03 / R05 / R08 / R10 | 账单首页明细查询、类型筛选、关键词搜索、收支汇总及断网重试 | `bus_bills`；`db.collection('bus_bills').where(...).orderBy('create_date','desc').limit(500).get()` | `src/src/pages/index/index.vue`、`src/src/utils/format.js` |
| R04 / R06 / R07 / R09 | 记账表单校验、编辑回填、新增/更新/二次确认删除及越权保护 | `bus_bills`；`doc(id).get()`、`add()`、`doc(id).update()`、`doc(id).remove()` | `src/src/pages/bill/edit.vue`、`src/src/uniCloud-alipay/database/bus_bills.schema.json`、`bus_bills.schema.ext.js` |
| R02 / R08 / R10 | 账号脱敏展示、收支总览与分类占比统计、退出登录及协议入口 | `bus_bills`、`uni-id-users`；`db.collection('bus_bills').where('user_id == $cloudEnv_uid').field(...).limit(500).get()` | `src/src/pages/stats/stats.vue`、`src/src/pages/common/agreement.vue` |

---

## C1 核心数据模型字典（`bus_bills`）

| 字段名 | 类型（bsonType） | 必填与规则 | 校验位置 | 必要性与敏感性说明 |
| --- | --- | --- | --- | --- |
| `_id` | `string` | 系统自动生成主键 | 数据库层 | 业务主键，仅在本人上下文传参定位 |
| `user_id` | `string` | 必填；`foreignKey: uni-id-users._id`；`forceDefaultValue: { "$env": "uid" }`；更新前由触发器禁止修改 | Schema + Trigger | 归属隔离必需字段，客户端无法伪造 |
| `type` | `int` | 必填；枚举 `[1, 2]`（1-支出，2-收入） | 前端 + Schema | 业务核心分类维度，非敏感 |
| `amount` | `double` | 必填；范围 `0.01 ~ 99999.99`，最多两位小数 | 前端 + Schema | 个人私有财务数据，仅限本人读写 |
| `category` | `string` | 必填；长度 `1 ~ 10`，去首尾空格 | 前端 + Schema | 业务分类统计维度，非敏感 |
| `remark` | `string` | 选填；默认 `""`，最大长度 `L=30` | 前端 + Schema | 个人私有备注，仅限本人读写 |
| `create_date` | `timestamp` | 服务端强制写入 `forceDefaultValue: { "$env": "now" }`，更新前禁止篡改 | Schema + Trigger | 排序与审计必需字段，非敏感 |
| `update_date` | `timestamp` | 选填；更新时由 `bus_bills.schema.ext.js` 自动写入服务器时间 | Trigger | 记录最后修改时间，非敏感 |
