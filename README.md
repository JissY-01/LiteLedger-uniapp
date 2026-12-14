# LiteLedger-uniapp（极简个人云记账本）

基于 **uni-app (Vue 3)** 和 **uniCloud（支付宝云）** 开发的个人云记账本，支持 **H5 网页端** 与 **微信小程序端** 运行（《移动应用开发》课程期末项目，版本 `v1.0.0`）。

## 主要功能

- **账号注册与登录**：使用 `uni-id-pages`、`uni-id-co` 和 `uni-captcha` 实现用户名密码注册、图形验证码校验、账号密码登录与安全退出（退出时同步注销服务端 Token 并清理本地缓存）。
- **个人云账单管理**：支持新增支出/收入、按时间倒序展示、按收支类型筛选、关键词搜索（已做正则特殊字符转义）、路由传参回填修改、二次确认删除、下拉刷新及断网重试。
- **收支分类统计**：汇总累计支出、累计收入、净结余与总笔数，按支出/收入分别计算各分类金额、笔数及占比进度条。
- **权限隔离与隐私说明**：
  - `bus_bills` 集合通过 DB Schema 限制仅本人读写删（`doc.user_id == auth.uid`），并使用 `forceDefaultValue` 绑定 `$env.uid` 与 `$env.now`。
  - 通过 `bus_bills.schema.ext.js` 在更新前拦截 `user_id` 和 `create_date` 修改。
  - 前端表单与云端 Schema 双重校验金额范围（`0.01 ~ 99999.99`，最多两位小数）、分类（`1~10` 字）及备注长度（最多 `30` 字）。
  - 页面账号脱敏显示（如 `te***01`），内置本地《用户服务协议》和《隐私政策条款》页面，不收集手机号、定位等无关信息。

## 目录结构

```text
LiteLedger-uniapp/
├── README.md                              # 项目说明与运行部署步骤
├── scripts/
│   └── verify-project.mjs                 # 配置完整性与核心纯函数单元测试脚本
├── docs/
│   ├── DESIGN.md                          # 需求说明、页面结构、交互流程与数据表设计
│   ├── TEST_CASES.md                      # 测试用例、实测结果与双端兼容性记录
│   ├── security_audit_log.json            # 云端 Schema 拦截与越权测试原始日志
│   ├── diagrams/                          # 页面结构、交互流程与数据关系矢量图
│   └── screenshots/                       # H5（28张）与微信小程序（13张）实测截图
└── src/src/                               # HBuilderX uni-app 工程根目录
    ├── App.vue                            # 应用入口，初始化 uni-id-pages 与全局样式
    ├── main.js                            # Vue 3 应用创建入口
    ├── manifest.json                      # 应用名称、AppID、H5 与微信小程序配置
    ├── pages.json                         # 页面路由、TabBar 与 uniIdRouter 登录守卫
    ├── utils/
    │   ├── format.js                      # 金额/时间格式化、正则转义、账号脱敏、表单校验与分类统计
    │   └── auth.js                        # 登录态校验、安全退出与云端错误解析
    ├── pages/
    │   ├── index/index.vue                # 账单明细首页（汇总、筛选、搜索、异常重试与列表）
    │   ├── bill/edit.vue                  # 记一笔 / 编辑账单页（分类标签、边界校验、更新与删除）
    │   ├── stats/stats.vue                # 统计与我的页（脱敏账号、分类占比、退出与协议入口）
    │   └── common/agreement.vue           # 内置《用户服务协议》与《隐私政策条款》页面
    ├── uniCloud-alipay/
    │   └── database/
    │       ├── bus_bills.schema.json      # 账单表结构、字段校验与权限规则
    │       ├── bus_bills.schema.ext.js    # 更新前防篡改触发器（保护 user_id/create_date）
    │       ├── bus_bills.index.json       # user_id + create_date 复合索引
    │       └── JQL查询.jql                # HBuilderX 数据库调试查询脚本
    └── uni_modules/
        ├── uni-config-center/             # 云端配置中心（含 uni-id/config.example.json 模板）
        ├── uni-id-pages/                  # 账号登录注册页面与云对象 uni-id-co
        ├── uni-id-common/                 # uni-id 公共模块
        └── uni-captcha/                   # 图形验证码组件与云对象 uni-captcha-co
```

## 本地运行与部署

### 1. 环境准备

- **IDE**：HBuilderX（推荐 `4.2x+` 正式版）
- **后端服务**：uniCloud（支付宝云服务空间）
- **调试工具**：Chrome 浏览器（H5 端）、微信开发者工具（微信小程序端，需开启“服务端口”）
- **单元测试（可选）**：Node.js `18+`

### 2. 导入工程并关联云空间

1. 在 HBuilderX 中选择 **文件 → 打开目录**，导入仓库中的 `src/src` 目录。
2. 如切换为自己的 DCloud 账号，可在 `manifest.json` 中重新获取 AppID。
3. 右键 `uniCloud-alipay` → **关联云服务空间或项目**，绑定自己的支付宝云服务空间。

### 3. 配置 `uni-id` 密钥

真实密钥文件 `config.json` 已加入 `.gitignore`，不会提交到仓库。首次拉取代码后，复制示例文件并填写自己的随机密钥：

```text
源文件：src/src/uni_modules/uni-config-center/uniCloud/cloudfunctions/common/uni-config-center/uni-id/config.example.json
目标文件：src/src/uni_modules/uni-config-center/uniCloud/cloudfunctions/common/uni-config-center/uni-id/config.json
```

将 `tokenSecret` 和 `requestAuthSecret` 替换为至少 32 位随机字符串。

### 4. 上传公共模块、云对象与 DB Schema

在 HBuilderX 中按顺序上传云端资源：

1. **上传公共模块**：右键以下目录选择 **上传公共模块**
   - `uni_modules/uni-config-center/uniCloud/cloudfunctions/common/uni-config-center`
   - `uni_modules/uni-id-common/uniCloud/cloudfunctions/common/uni-id-common`
   - `uni_modules/uni-captcha/uniCloud/cloudfunctions/common/uni-captcha`
   - `uni_modules/uni-open-bridge-common/uniCloud/cloudfunctions/common/uni-open-bridge-common`
   - `uni_modules/uni-cloud-s2s/uniCloud/cloudfunctions/common/uni-cloud-s2s`
2. **上传云对象**：右键以下目录选择 **上传部署**
   - `uni_modules/uni-id-pages/uniCloud/cloudfunctions/uni-id-co`
   - `uni_modules/uni-captcha/uniCloud/cloudfunctions/uni-captcha-co`
3. **上传数据库 Schema 与索引**：
   - 右键 `uniCloud-alipay/database/bus_bills.schema.json` → **上传 DB Schema**
   - 右键 `uniCloud-alipay/database/bus_bills.schema.ext.js` → **上传 DB Schema 扩展**
   - 右键 `uniCloud-alipay/database/bus_bills.index.json` → **上传索引**
   - 右键 `uni_modules/uni-id-pages/uniCloud/database` → **上传所有 DB Schema**
   - 右键 `uni_modules/uni-captcha/uniCloud/database/opendb-verify-codes.schema.json` → **上传 DB Schema**

### 5. 双端调试运行

- **H5 端**：在 HBuilderX 中点击 **运行 → 运行到浏览器 → Chrome**，勾选“连接云端云函数”。
- **微信小程序端**：在 `manifest.json` 填写微信小程序 AppID（或测试号 AppID），点击 **运行 → 运行到小程序模拟器 → 微信开发者工具**；开发阶段可在微信开发者工具 **详情 → 本地设置** 中勾选“不校验合法域名”。

### 6. 本地静态与逻辑单元测试

在仓库根目录运行：

```bash
node scripts/verify-project.mjs
```

用于检查路由配置、DB Schema、触发器防篡改逻辑以及金额/备注校验、正则转义、账号脱敏和分类统计函数。

## 相关文档

- 设计文档：[docs/DESIGN.md](docs/DESIGN.md)
- 测试用例与实测记录：[docs/TEST_CASES.md](docs/TEST_CASES.md)
- 云端安全验证日志：[docs/security_audit_log.json](docs/security_audit_log.json)
