# LiteLedger-uniapp 设计文档

## 一、项目需求与范围

### 1. 目标与使用场景
本项目是一个面向学生日常记录收支的个人云记账本（应用名称：**极简云记账**），支持在手机/电脑浏览器（H5）和微信小程序上同步查看和维护个人账单。

### 2. 用户角色与技术约束
- **未登录访客**：只能进入未登录提示页、登录页、注册页以及内置用户协议/隐私政策页，不能读取或写入任何账单数据。
- **已登录普通用户**：仅能查看、新增、修改、删除自己的账单记录，不同账号间数据互不可见。
- **技术栈与安全要求**：
  - 前端采用 uni-app（Vue 3 `<script setup>`），布局使用 Flex 与 `rpx`；
  - 后端使用 uniCloud（支付宝云），账号系统基于 `uni-id-pages` / `uni-id-co`，数据操作使用 clientDB（JQL）+ DB Schema 校验和行级权限隔离；
  - 仅收集用户名、密码（云端加盐哈希保存）及选填昵称，页面脱敏展示用户名，仓库不提交真实密钥文件。

### 3. 功能需求清单

| 编号 | 场景 | 功能说明与约束 | 验收标准（对应测试） |
| --- | --- | --- | --- |
| R01 | 访客注册账号 | 填写用户名、选填昵称、8~16 位中强度密码、图形验证码并勾选协议 | 合法提交后自动登录进入首页；弱密码、重复账号、错验证码或未勾协议时拦截（TC01） |
| R02 | 账号登录与退出 | 支持账号密码登录、Token 过期校验；退出时先撤销服务端会话再清空本地缓存 | 登录拉取本人账单并脱敏显示用户名；退出后跳回登录页且无法再读取私有数据（TC02） |
| R03 | 页面切换与传参 | 底部 TabBar 在账单明细和统计页间切换；点击账单携带 `_id` 跳转编辑页 | 跳转正常，编辑页从 `options.id` 取出记录并回填表单（TC03） |
| R04 | 新增账单 | 选择支出/收入、输入金额（0.01~99999.99）、点选分类标签、填写备注（≤30字） | 写入 `bus_bills` 且服务端自动绑定 `user_id`，返回首页后列表与顶部汇总同步更新（TC04） |
| R05 | 查看账单列表 | 按 `create_date` 倒序显示本人账单，支持下拉刷新，区分无账单和无搜索匹配空态 | 列表正确显示分类、备注、时间与正负金额；无记录时显示引导提示（TC05） |
| R06 | 修改历史账单 | 回填原账单的类型、金额、分类和备注，修改后更新云端数据 | 返回首页后列表和汇总立即变化，更新过程无法修改 `user_id` 和 `create_date`（TC06） |
| R07 | 删除账单 | 点击删除先弹出二次确认弹窗，点取消保留、点确定删除 | 取消后停留编辑页且数据不变；确认后删除云端记录并返回刷新首页（TC07） |
| R08 | 筛选搜索与统计 | 支持全部/支出/收入切换和备注/分类关键词搜索；统计页展示收支总览与分类占比 | 特殊符号搜索不报语法错；统计页分类汇总金额、笔数及占比条计算准确（TC08） |
| R09 | 边界输入校验 | 前后端双重校验金额（0.01~99999.99、最多两位小数）和备注长度（最多 30 字） | 空值、0、负数、超额、三位小数及 31 字备注均报错阻止提交；合法边界值正常保存（TC09） |
| R10 | 异常恢复与越权防护 | 断网时捕获请求异常并展示重试按钮；拦截未登录和跨用户越权读写 | 断网不白屏，恢复网络点击重试可重新加载；未登录和跨账号读写被 Schema 拒绝（TC10~TC12） |

---

## 二、页面结构与路由适配

### 1. 页面层级与导航结构（图 1-1）

可编辑矢量图源文件：[docs/diagrams/page_structure.svg](diagrams/page_structure.svg)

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

### 2. 路由与跨端布局说明
- **路由与权限守卫**：`src/src/pages.json` 共配置 6 个页面，底部 TabBar 放置「账单明细」和「统计与我的」；`uniIdRouter` 对 `pages/bill/edit` 开启 `needLogin` 拦截，并设置 `resToLogin: true` 处理 Token 过期。
- **跨端适配要点**：
  - 页面卡片、表单项、收支总览四宫格及分类标签网格统一采用 Flex + `rpx`；
  - 首页右下角悬浮按钮 `.fab-btn` 使用 `bottom: calc(var(--window-bottom, 0px) + 40rpx)`，兼顾 H5 固定 TabBar 和微信小程序原生 TabBar 的底部高度；
  - 分类选择使用 Flex 平铺标签（`.cat-grid` / `.cat-chip`）替代原生 `<picker>`，规避 H5 桌面宽屏弹层空白问题；
  - 列表和入口右箭头使用 Unicode 字符 `›`，避免微信小程序 WXML 将 `>` 编译显示为 `&gt;`。

---

## 三、核心交互与异常处理流程（图 1-2）

可编辑矢量图源文件：[docs/diagrams/interaction_flow.svg](diagrams/interaction_flow.svg)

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

## 四、模块与接口对应关系

| 关联需求 | 模块职责 | 数据集合与接口 | 主要代码文件 |
| --- | --- | --- | --- |
| R01 / R02 | 账号注册、登录、Token 过期校验与退出登录 | `uni-id-users`、`opendb-verify-codes`；`uni-id-co.registerUser / login / logout`、`uni-captcha-co.getImageCaptcha` | `src/src/App.vue`、`src/src/uni_modules/uni-id-pages/config.js`、`src/src/utils/auth.js` |
| R03 / R05 / R08 / R10 | 首页账单列表、收支汇总、类型筛选、安全搜索与断网重试 | `bus_bills`；`db.collection('bus_bills').where(...).orderBy('create_date','desc').limit(500).get()` | `src/src/pages/index/index.vue`、`src/src/utils/format.js` |
| R04 / R06 / R07 / R09 | 记账与编辑表单、分类标签、边界校验、更新与删除确认 | `bus_bills`；`doc(id).get()`、`add()`、`doc(id).update()`、`doc(id).remove()` | `src/src/pages/bill/edit.vue`、`src/src/uniCloud-alipay/database/bus_bills.schema.json`、`bus_bills.schema.ext.js` |
| R02 / R08 / R10 | 脱敏账号展示、收支总览与分类占比、退出及内置协议页 | `bus_bills`、`uni-id-users`；`db.collection('bus_bills').where('user_id == $cloudEnv_uid').field('type,amount,category').limit(500).get()` | `src/src/pages/stats/stats.vue`、`src/src/pages/common/agreement.vue` |

---

## 五、云数据库表结构（`bus_bills`）

集合关系图源文件：[docs/diagrams/data_er.svg](diagrams/data_er.svg)（`uni-id-users` 1 ──< N `bus_bills`）

| 字段名 | 类型 | 规则与约束 | 校验位置 | 说明 |
| --- | --- | --- | --- | --- |
| `_id` | `string` | 系统自动生成主键 | 数据库层 | 路由传参定位单条账单 |
| `user_id` | `string` | 必填；关联 `uni-id-users._id`；`forceDefaultValue: { "$env": "uid" }`；更新前由触发器移除 | DB Schema + Trigger | 行级权限隔离依据，禁止客户端伪造或修改 |
| `type` | `int` | 必填；枚举 `[1, 2]`（1 支出，2 收入） | 前端 + Schema | 收支分类维度 |
| `amount` | `double` | 必填；范围 `0.01 ~ 99999.99`，最多两位小数 | 前端 + Schema | 个人账单金额，仅本人可读写 |
| `category` | `string` | 必填；长度 `1 ~ 10`，去首尾空格 | 前端 + Schema | 账单分类名称 |
| `remark` | `string` | 选填；默认 `""`，最长 30 字符 | 前端 + Schema | 个人账单备注，仅本人可读写 |
| `create_date` | `timestamp` | 服务端写入 `forceDefaultValue: { "$env": "now" }`，更新前禁止篡改 | DB Schema + Trigger | 列表倒序排序与创建时间记录 |
| `update_date` | `timestamp` | 选填；由 `bus_bills.schema.ext.js` 在更新时自动写入 | Trigger | 记录最后修改时间 |
