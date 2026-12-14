/**
 * 公共格式化、校验与统计工具模块（纯函数，无平台强依赖，便于单元测试与跨端复用）
 */

export const EXPENSE_CATEGORIES = [
  '餐饮饮食',
  '学习资料',
  '交通出行',
  '生活日用',
  '休闲娱乐',
  '其他'
]

export const INCOME_CATEGORIES = [
  '兼职奖学金',
  '生活费',
  '理财收益',
  '其他'
]

export const BILL_AMOUNT_MIN = 0.01
export const BILL_AMOUNT_MAX = 99999.99
export const BILL_REMARK_MAX_LEN = 30
export const BILL_CATEGORY_MAX_LEN = 10

/**
 * 格式化金额为两位小数字符串
 * @param {number|string} val
 * @returns {string}
 */
export function formatAmount(val) {
  const num = Number(val)
  if (!Number.isFinite(num)) return '0.00'
  return num.toFixed(2)
}

/**
 * 格式化时间戳为 YYYY-MM-DD HH:mm
 * @param {number|string|Date} ts
 * @returns {string}
 */
export function formatDate(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/**
 * 转义 JQL 正则表达式特殊字符，避免用户输入特殊符号导致查询语法错误或注入
 * @param {string} keyword
 * @returns {string}
 */
export function escapeJqlRegExp(keyword) {
  if (typeof keyword !== 'string') return ''
  return keyword.replace(/[.*+?^${}()|[\]\\/'"]/g, '\\$&')
}

/**
 * 账号名称脱敏展示（满足个人信息保护要求）
 * @param {string} name
 * @returns {string}
 */
export function maskUsername(name) {
  const raw = typeof name === 'string' ? name.trim() : ''
  if (!raw) return '未登录'
  if (raw.length === 1) return '*'
  if (raw.length === 2) return raw[0] + '*'
  if (raw.length <= 4) return raw[0] + '***' + raw.slice(-1)
  return raw.slice(0, 2) + '***' + raw.slice(-2)
}

/**
 * 账单表单前端校验（与云端 bus_bills.schema.json 保持一致）
 * @param {{ type: number, amount: string|number, category: string, remark: string }} form
 * @returns {{ valid: boolean, message: string, data?: object }}
 */
export function validateBillForm(form = {}) {
  const type = Number(form.type)
  if (type !== 1 && type !== 2) {
    return { valid: false, message: '请选择有效的收支类型' }
  }

  const rawAmount = String(form.amount ?? '').trim()
  if (!rawAmount) {
    return { valid: false, message: '请输入账单金额' }
  }
  if (!/^\d+(\.\d{1,2})?$/.test(rawAmount)) {
    return { valid: false, message: '金额格式不正确（仅支持正数且最多两位小数）' }
  }
  const numAmount = Number(rawAmount)
  if (!Number.isFinite(numAmount) || numAmount < BILL_AMOUNT_MIN || numAmount > BILL_AMOUNT_MAX) {
    return {
      valid: false,
      message: `请输入 ${BILL_AMOUNT_MIN} 至 ${BILL_AMOUNT_MAX} 的有效金额`
    }
  }

  const category = String(form.category ?? '').trim()
  if (!category || category.length > BILL_CATEGORY_MAX_LEN) {
    return { valid: false, message: `请选择有效分类（1~${BILL_CATEGORY_MAX_LEN}个字符）` }
  }

  const rawRemark = String(form.remark ?? '')
  if (rawRemark.length > BILL_REMARK_MAX_LEN) {
    return { valid: false, message: `备注长度不能超过${BILL_REMARK_MAX_LEN}个字符` }
  }

  return {
    valid: true,
    message: '',
    data: {
      type,
      amount: numAmount,
      category,
      remark: rawRemark.trim()
    }
  }
}

/**
 * 按收支类型聚合计算分类统计结果
 * @param {Array<object>} list 账单列表
 * @param {number} type 1-支出，2-收入
 * @returns {{ totalAmount: number, totalCount: number, items: Array<{ category: string, total: number, count: number, percent: number }> }}
 */
export function computeCategoryStats(list = [], type = 1) {
  const filtered = (Array.isArray(list) ? list : []).filter(
    (item) => Number(item.type) === Number(type)
  )
  const totalAmount = filtered.reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
  const map = {}
  filtered.forEach((item) => {
    const cat = item.category || '其他'
    if (!map[cat]) {
      map[cat] = { total: 0, count: 0 }
    }
    map[cat].total += Number(item.amount) || 0
    map[cat].count += 1
  })

  const items = Object.keys(map)
    .map((cat) => ({
      category: cat,
      total: map[cat].total,
      count: map[cat].count,
      percent: totalAmount > 0 ? Math.round((map[cat].total / totalAmount) * 100) : 0
    }))
    .sort((a, b) => b.total - a.total)

  return {
    totalAmount,
    totalCount: filtered.length,
    items
  }
}
