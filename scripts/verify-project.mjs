/**
 * LiteLedger-uniapp 自动化静态配置与核心逻辑校验脚本
 * 运行方式：node scripts/verify-project.mjs
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

import {
  formatAmount,
  formatDate,
  escapeJqlRegExp,
  maskUsername,
  validateBillForm,
  computeCategoryStats
} from '../src/src/utils/format.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(__dirname, '..')
const appRoot = path.join(repoRoot, 'src', 'src')
const require = createRequire(import.meta.url)

let passed = 0
function test(name, fn) {
  try {
    fn()
    console.log(`  [PASS] ${name}`)
    passed++
  } catch (err) {
    console.error(`  [FAIL] ${name}`)
    console.error('        ', err.message)
    process.exitCode = 1
  }
}

function stripJsonComments(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
}

console.log('\n=== 1. 配置文件与 Schema 合法性校验 ===')

test('pages.json 合法且所有注册页面、TabBar、uniIdRouter 路径均存在', () => {
  const pagesJson = JSON.parse(fs.readFileSync(path.join(appRoot, 'pages.json'), 'utf8'))
  const registered = new Set(pagesJson.pages.map((p) => p.path))
  assert.ok(registered.size >= 6, '注册页面数量不足')

  for (const p of registered) {
    const vuePath = path.join(appRoot, `${p}.vue`)
    assert.ok(fs.existsSync(vuePath), `缺少页面文件: ${p}.vue`)
  }
  for (const item of pagesJson.tabBar.list) {
    assert.ok(registered.has(item.pagePath), `TabBar 页面未注册: ${item.pagePath}`)
  }
  assert.ok(registered.has(pagesJson.uniIdRouter.loginPage), 'uniIdRouter.loginPage 未注册')
  for (const need of pagesJson.uniIdRouter.needLogin) {
    assert.ok(registered.has(need), `uniIdRouter.needLogin 页面未注册: ${need}`)
  }
})

test('manifest.json 合法且保留原 uniCloud AppID', () => {
  const raw = fs.readFileSync(path.join(appRoot, 'manifest.json'), 'utf8')
  const manifest = JSON.parse(stripJsonComments(raw))
  assert.equal(manifest.appid, '__UNI__2DC0F70')
  assert.equal(manifest.vueVersion, '3')
  assert.ok(manifest.h5 && manifest.h5.title, '缺少 H5 标题配置')
  assert.ok(manifest['mp-weixin'], '缺少微信小程序配置')
})

test('bus_bills.schema.json 权限、必填项与边界约束完整且无冲突', () => {
  const schema = JSON.parse(
    fs.readFileSync(path.join(appRoot, 'uniCloud-alipay/database/bus_bills.schema.json'), 'utf8')
  )
  assert.equal(schema.permission.read, 'doc.user_id == auth.uid')
  assert.equal(schema.permission.create, 'auth.uid != null')
  assert.equal(schema.permission.update, 'doc.user_id == auth.uid')
  assert.equal(schema.permission.delete, 'doc.user_id == auth.uid')
  assert.deepEqual(schema.properties.user_id.forceDefaultValue, { $env: 'uid' })
  assert.equal(schema.properties.user_id.permission, undefined, 'forceDefaultValue 字段不应配置 write:false')
  assert.equal(schema.properties.amount.minimum, 0.01)
  assert.equal(schema.properties.amount.maximum, 99999.99)
  assert.equal(schema.properties.remark.maxLength, 30)
})

test('bus_bills.schema.ext.js 触发器在更新前拦截 user_id/create_date 篡改', async () => {
  const ext = require(path.join(appRoot, 'uniCloud-alipay/database/bus_bills.schema.ext.js'))
  const updateData = {
    user_id: 'fake_other_uid',
    create_date: 12345,
    amount: 88.88
  }
  await ext.trigger.beforeUpdate({ updateData })
  assert.equal('user_id' in updateData, false)
  assert.equal('create_date' in updateData, false)
  assert.equal(updateData.amount, 88.88)
  assert.equal(typeof updateData.update_date, 'number')
})

test('uni-id config.json 与脱敏模板 config.example.json 均有效', () => {
  const dir = path.join(
    appRoot,
    'uni_modules/uni-config-center/uniCloud/cloudfunctions/common/uni-config-center/uni-id'
  )
  const localCfg = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8'))
  const exampleCfg = JSON.parse(fs.readFileSync(path.join(dir, 'config.example.json'), 'utf8'))
  assert.ok(localCfg.tokenSecret && localCfg.tokenSecret.length >= 16)
  assert.ok(Array.isArray(localCfg.passwordSecret) && localCfg.passwordSecret.length >= 1)
  assert.ok(exampleCfg.tokenSecret.includes('PLEASE_SET'), '模板文件不应包含真实密钥')
})

console.log('\n=== 2. 核心业务与边界值（等价类 / L=30）单元测试 ===')

test('validateBillForm: 合法边界值（0.01 / 99999.99 / 备注 0、1、30 字）均通过', () => {
  assert.equal(
    validateBillForm({ type: 1, amount: '0.01', category: '餐饮饮食', remark: '' }).valid,
    true
  )
  assert.equal(
    validateBillForm({ type: 2, amount: '99999.99', category: '兼职奖学金', remark: 'a' }).valid,
    true
  )
  const r30 = '一'.repeat(30)
  const res30 = validateBillForm({ type: 1, amount: '18.5', category: '学习资料', remark: r30 })
  assert.equal(res30.valid, true)
  assert.equal(res30.data.amount, 18.5)
  assert.equal(res30.data.remark.length, 30)
})

test('validateBillForm: 非法边界值（空值/0/负数/超额/3位小数/备注31字/超长分类）均被拦截', () => {
  assert.equal(validateBillForm({ type: 1, amount: '', category: '餐饮饮食', remark: '' }).valid, false)
  assert.equal(validateBillForm({ type: 1, amount: '0', category: '餐饮饮食', remark: '' }).valid, false)
  assert.equal(validateBillForm({ type: 1, amount: '-5', category: '餐饮饮食', remark: '' }).valid, false)
  assert.equal(validateBillForm({ type: 1, amount: '100000', category: '餐饮饮食', remark: '' }).valid, false)
  assert.equal(validateBillForm({ type: 1, amount: '12.345', category: '餐饮饮食', remark: '' }).valid, false)
  assert.equal(validateBillForm({ type: 1, amount: 'abc', category: '餐饮饮食', remark: '' }).valid, false)
  assert.equal(
    validateBillForm({ type: 1, amount: '10', category: '餐饮饮食', remark: '字'.repeat(31) }).valid,
    false
  )
  assert.equal(
    validateBillForm({ type: 1, amount: '10', category: '十一个字的非法分类名啊', remark: '' }).valid,
    false
  )
  assert.equal(validateBillForm({ type: 3, amount: '10', category: '餐饮饮食', remark: '' }).valid, false)
})

test('escapeJqlRegExp: 特殊字符可安全构造正则表达式不报错', () => {
  const weird = '1+1=(餐饮)[a/b]*?^$.\\test'
  const escaped = escapeJqlRegExp(weird)
  const re = new RegExp(escaped, 'i')
  assert.equal(re.test(`今日消费 ${weird} 结束`), true)
})

test('maskUsername: 不同长度用户名均正确脱敏', () => {
  assert.equal(maskUsername(''), '未登录')
  assert.equal(maskUsername('a'), '*')
  assert.equal(maskUsername('ab'), 'a*')
  assert.equal(maskUsername('abc'), 'a***c')
  assert.equal(maskUsername('abcd'), 'a***d')
  assert.equal(maskUsername('student2026'), 'st***26')
})

test('computeCategoryStats: 按支出/收入正确聚合、计算占比并降序排列', () => {
  const sample = [
    { type: 1, amount: 30, category: '餐饮饮食' },
    { type: 1, amount: 70, category: '餐饮饮食' },
    { type: 1, amount: 100, category: '学习资料' },
    { type: 2, amount: 500, category: '兼职奖学金' }
  ]
  const exp = computeCategoryStats(sample, 1)
  assert.equal(exp.totalAmount, 200)
  assert.equal(exp.totalCount, 3)
  assert.equal(exp.items.length, 2)
  assert.equal(exp.items[0].percent, 50)

  const inc = computeCategoryStats(sample, 2)
  assert.equal(inc.totalAmount, 500)
  assert.equal(inc.items[0].category, '兼职奖学金')
  assert.equal(inc.items[0].percent, 100)
})

test('formatAmount & formatDate 正常处理有效与异常输入', () => {
  assert.equal(formatAmount(12.3), '12.30')
  assert.equal(formatAmount('bad'), '0.00')
  assert.match(formatDate(1700000000000), /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/)
  assert.equal(formatDate(null), '')
})

console.log('\n=== 3. 页面路由引用一致性与脱敏安全检查 ===')

test('业务页面与 uni-id-pages/config.js 中跳转路径均已在 pages.json 注册', () => {
  const pagesJson = JSON.parse(fs.readFileSync(path.join(appRoot, 'pages.json'), 'utf8'))
  const registered = new Set(pagesJson.pages.map((p) => '/' + p.path))
  const filesToScan = [
    'pages/index/index.vue',
    'pages/bill/edit.vue',
    'pages/stats/stats.vue',
    'pages/common/agreement.vue',
    'utils/auth.js',
    'uni_modules/uni-id-pages/config.js'
  ]
  const routeRegex = /['"`](\/(?:pages|uni_modules)\/[a-zA-Z0-9/_-]+)(?:\?[^'"`]*)?['"`]/g
  for (const rel of filesToScan) {
    const content = fs.readFileSync(path.join(appRoot, rel), 'utf8')
    let match
    while ((match = routeRegex.exec(content)) !== null) {
      const route = match[1]
      assert.ok(registered.has(route), `${rel} 引用了未注册路由: ${route}`)
    }
  }
})

test('业务源码中无 https://xxx 占位死链或硬编码假用户名 User2026', () => {
  const filesToScan = [
    'pages/index/index.vue',
    'pages/bill/edit.vue',
    'pages/stats/stats.vue',
    'uni_modules/uni-id-pages/config.js'
  ]
  for (const rel of filesToScan) {
    const content = fs.readFileSync(path.join(appRoot, rel), 'utf8')
    assert.equal(content.includes('https://xxx'), false, `${rel} 仍包含 https://xxx 占位链`)
    assert.equal(content.includes('User2026'), false, `${rel} 仍包含硬编码假用户名 User2026`)
  }
})

console.log(`\n校验完成：共通过 ${passed} 项检查。`)
