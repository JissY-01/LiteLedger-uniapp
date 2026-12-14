# LiteLedger-uniapp（极简个人云记账本）

> 2026-2027 学年第一学期《移动应用开发》期末项目作品：基于 **uni-app (Vue 3)** 与 **uniCloud（支付宝云）** 的跨端极简个人云记账本，支持 **H5 动态网页** 与 **微信小程序** 双端运行。

## 一、项目特性

- **账号身份认证**：基于 `uni-id-pages` + `uni-id-co` + `uni-captcha` 实现用户名密码注册、图形验证码校验、账号密码登录与安全退出（同步撤销服务端 Token）。
- **个人云账单管理**：支持账单的新增、查询、条件筛选（全部/支出/收入）、备注/分类关键词搜索、路由传参编辑回填、二次确认删除及下拉刷新。
- **收支分类统计**：按支出/收入维度聚合统计分类金额、笔数及占比进度条，展示累计支出、累计收入、净结余与总笔数。
- **数据安全与隐私合规**：
  - 数据库集合 `bus_bills` 配置严格 DB Schema 权限（`doc.user_id == auth.uid`）与 `forceDefaultValue`（`$env.uid` / `$env.now`）。
  - 通过 `bus_bills.schema.ext.js` 触发器在更新前阻断 `user_id`、`create_date` 篡改。
  - 前端 + 服务端双重边界校验（金额 `0.01 ~ 99999.99`、分类 `1~10` 字、备注 `L=30` 字）。
  - 最小必要信息收集、用户名脱敏展示、内置《用户服务协议》与《隐私政策条款》页面。

## 二、目录结构

```text
LiteLedger-uniapp/
├── README.md                              # 项目总览与运行部署说明
├── scripts/
│   └── verify-project.mjs                 # 配置完整性与核心逻辑单元测试脚本
├── docs/
│   ├── DESIGN.md                          # 需求与设计文档（A1-A4、页面结构图、交互流程图、数据字典）
│   ├── TEST_CASES.md                      # 全链路测试用例（TC01-TC12、边界值、越权测试与双端验证清单）
│   ├── REPORT_DRAFT.md                    # 期末项目报告填写草稿（严格对照课程模板，不含预填实测结论）
│   └── screenshots/                       # 双端运行截图与测试证据目录
└── src/src/                               # HBuilderX uni-app 工程根目录
    ├── App.vue                            # 应用入口（初始化 uni-id-pages 与全局样式）
    ├── main.js                            # Vue 3 / SSR 应用创建入口
    ├── manifest.json                      # 应用名称、AppID、H5 与小程序配置
    ├── pages.json                         # 页面路由、TabBar 与 uniIdRouter 权限拦截配置
    ├── utils/
    │   ├── format.js                      # 金额/时间格式化、JQL 正则转义、脱敏、表单校验与分类聚合
    │   └── auth.js                        # 登录态校验、安全退出与云端错误解析
    ├── pages/
    │   ├── index/index.vue                # 账单明细首页（概览、筛选、搜索、异常重试、列表与新增入口）
    │   ├── bill/edit.vue                  # 记一笔 / 编辑账单页（参数回填、边界拦截、更新与删除确认）
    │   ├── stats/stats.vue                # 统计与我的页（脱敏账号、收支分类统计、退出与协议入口）
    │   └── common/agreement.vue           # 应用内置《用户服务协议》与《隐私政策条款》页
    ├── uniCloud-alipay/
    │   └── database/
    │       ├── bus_bills.schema.json      # 账单集合表结构、数据校验与最小权限规则
    │       ├── bus_bills.schema.ext.js    # JQL 数据库触发器（防篡改 user_id/create_date）
    │       ├── bus_bills.index.json       # user_id + create_date 复合索引
    │       └── JQL查询.jql                # HBuilderX 调试与数据核验脚本
    └── uni_modules/
        ├── uni-config-center/             # 云端统一配置中心（含 uni-id/config.example.json 模板）
        ├── uni-id-pages/                  # 账号登录注册组件与云对象 uni-id-co
        ├── uni-id-common/                 # uni-id 公共模块
        └── uni-captcha/                   # 图形验证码组件与云对象 uni-captcha-co
```

## 三、环境准备与运行构建步骤

### 1. 开发环境要求

- **IDE**：HBuilderX（推荐 `4.2x+` 正式版）
- **前端框架**：uni-app（Vue 3）
- **云开发后端**：uniCloud（支付宝云服务空间）
- **双端调试工具**：
  - H5 端：Chrome / Edge 浏览器（HBuilderX 内置浏览器或外部浏览器）
  - 微信小程序端：微信开发者工具（需开启“服务端口”）
- **本地单元测试（可选）**：Node.js `18+`

### 2. 导入项目与关联云服务空间

1. 打开 **HBuilderX**，选择 **文件 → 打开目录**，选中本仓库中的 `src/src` 目录。
2. 确认 `manifest.json` 中已登录您的 DCloud 账号（默认保留 `appid: __UNI__2DC0F70`；如切换为自己的 DCloud 账号，请点击“重新获取 AppID”）。
3. 右键 `uniCloud-alipay` 目录 → **关联云服务空间或项目**，绑定您的支付宝云服务空间。

### 3. 配置 `uni-id` 密钥（首次拉取仓库必做）

为避免密钥泄露至代码仓库，`config.json` 已加入 `.gitignore`。首次从 Git 拉取项目后，请复制模板并修改密钥：

```text
源文件：src/src/uni_modules/uni-config-center/uniCloud/cloudfunctions/common/uni-config-center/uni-id/config.example.json
目标文件：src/src/uni_modules/uni-config-center/uniCloud/cloudfunctions/common/uni-config-center/uni-id/config.json
```

将其中的 `tokenSecret` 与 `requestAuthSecret` 替换为至少 32 位的随机字符串（本机工作目录已为您预生成可直接用于本地开发的 `config.json`）。

### 4. 上传公共模块、云对象与 DB Schema（关键步骤，否则登录/记账会报错）

在 HBuilderX 中依次右键执行以下上传操作（如本地联调，也可右键云对象/公共模块上传后再运行）：

1. **上传所有公共模块**：
   - 右键 `uni_modules/uni-config-center/uniCloud/cloudfunctions/common/uni-config-center` → **上传公共模块**
   - 右键 `uni_modules/uni-id-common/uniCloud/cloudfunctions/common/uni-id-common` → **上传公共模块**
   - 右键 `uni_modules/uni-captcha/uniCloud/cloudfunctions/common/uni-captcha` → **上传公共模块**
   - 右键 `uni_modules/uni-open-bridge-common/uniCloud/cloudfunctions/common/uni-open-bridge-common` → **上传公共模块**
   - 右键 `uni_modules/uni-cloud-s2s/uniCloud/cloudfunctions/common/uni-cloud-s2s` → **上传公共模块**
2. **上传云对象**：
   - 右键 `uni_modules/uni-id-pages/uniCloud/cloudfunctions/uni-id-co` → **上传部署**
   - 右键 `uni_modules/uni-captcha/uniCloud/cloudfunctions/uni-captcha-co` → **上传部署**
3. **初始化云数据库集合、索引与 Schema**：
   - 右键 `uniCloud-alipay/database/bus_bills.schema.json` → **上传 DB Schema**
   - 右键 `uniCloud-alipay/database/bus_bills.schema.ext.js` → **上传 DB Schema 扩展**
   - 右键 `uniCloud-alipay/database/bus_bills.index.json` → **上传索引**
   - 右键 `uni_modules/uni-id-pages/uniCloud/database` 目录 → **上传所有 DB Schema**（创建 `uni-id-users`、`uni-id-log` 等集合）
   - 右键 `uni_modules/uni-captcha/uniCloud/database/opendb-verify-codes.schema.json` → **上传 DB Schema**（创建图形验证码集合）

### 5. 双端运行与验证

- **目标端一：H5 端（Chrome 浏览器）**
  - HBuilderX 顶部菜单：**运行 → 运行到浏览器 → Chrome**
  - 在控制台勾选“连接云端云函数”（或先确保上述云对象与 Schema 已上传部署）。
- **目标端二：微信小程序端**
  - 在 `manifest.json → 微信小程序配置` 中填写自己的微信小程序 AppID（可使用微信测试号 AppID）。
  - HBuilderX 顶部菜单：**运行 → 运行到小程序模拟器 → 微信开发者工具**。
  - 在微信开发者工具中勾选 **详情 → 本地设置 → 不校验合法域名、web-view、TLS 版本及 HTTPS 证书**（开发调试阶段）。

### 6. 本地自动化校验脚本

在仓库根目录执行：

```bash
node scripts/verify-project.mjs
```

该脚本会自动校验 `pages.json` / `manifest.json` / `bus_bills.schema.json` / `uni-id` 配置完整性、路由引用一致性、JQL 触发器防篡改逻辑，以及金额/备注边界值校验、正则转义、账号脱敏和统计聚合函数。

## 四、配套文档索引

- 需求与设计文档：[docs/DESIGN.md](docs/DESIGN.md)
- 全链路测试用例与越权测试指南：[docs/TEST_CASES.md](docs/TEST_CASES.md)
- 期末项目报告结构化草稿：[docs/REPORT_DRAFT.md](docs/REPORT_DRAFT.md)
