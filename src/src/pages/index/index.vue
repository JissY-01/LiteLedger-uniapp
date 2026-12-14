<template>
  <view class="container">
    <!-- 未登录拦截状态（避免 onShow 死循环，清晰展示未登录访问拦截） -->
    <view v-if="!loggedIn" class="auth-guard-card">
      <text class="guard-title">欢迎使用极简云记账</text>
      <text class="guard-desc">个人账单数据受登录态与权限隔离保护，请先登录或注册账号。</text>
      <button class="guard-btn" type="primary" @click="goLogin">账号密码登录</button>
      <button class="guard-btn-plain" type="primary" plain @click="goRegister">新用户注册</button>
    </view>

    <!-- 已登录主体内容 -->
    <template v-else>
      <!-- 顶部收支概览卡片 -->
      <view class="summary-card">
        <view class="summary-top">
          <text class="summary-title">{{ isFiltered ? '当前筛选汇总' : '全部收支概览' }}</text>
          <text class="summary-balance">结余 ¥{{ formatAmount(totalIncome - totalExpense) }}</text>
        </view>
        <view class="summary-grid">
          <view class="summary-item">
            <text class="label">累计支出 (元)</text>
            <text class="val expense">-{{ formatAmount(totalExpense) }}</text>
          </view>
          <view class="divider"></view>
          <view class="summary-item">
            <text class="label">累计收入 (元)</text>
            <text class="val income">+{{ formatAmount(totalIncome) }}</text>
          </view>
        </view>
      </view>

      <!-- 类型筛选标签栏 -->
      <view class="filter-tabs">
        <view
          v-for="tab in typeTabs"
          :key="tab.value"
          :class="['filter-tab', filterType === tab.value ? 'filter-tab-active' : '']"
          @click="onSelectType(tab.value)"
        >
          {{ tab.label }}
        </view>
      </view>

      <!-- 搜索栏（支持备注/分类关键词搜索与一键清空） -->
      <view class="search-bar">
        <view class="search-input-wrap">
          <input
            class="search-input"
            v-model.trim="keyword"
            placeholder="输入备注或分类关键词搜索..."
            confirm-type="search"
            @confirm="loadBills"
          />
          <text v-if="keyword" class="clear-btn" @click="clearSearch">×</text>
        </view>
        <button class="search-btn" size="mini" type="primary" @click="loadBills">搜索</button>
      </view>

      <!-- 首次加载态 -->
      <view v-if="loading && billList.length === 0" class="state-box">
        <text class="state-text">正在同步云端账单...</text>
      </view>

      <!-- 请求异常恢复提示（断网/接口异常可一键重试） -->
      <view v-else-if="loadError" class="state-box error-box">
        <text class="state-text">{{ errorMsg || '网络异常，数据加载失败' }}</text>
        <button size="mini" type="warn" @click="loadBills">点击重试</button>
      </view>

      <!-- 空数据状态 -->
      <view v-else-if="billList.length === 0" class="state-box">
        <text class="state-text">
          {{ isFiltered ? '未找到符合条件的账单记录' : '暂无账单记录，点击右下角“+ 记一笔”开始记账~' }}
        </text>
        <button v-if="isFiltered" size="mini" plain type="primary" @click="resetFilters">清空筛选</button>
      </view>

      <!-- 动态列表渲染 -->
      <view v-else class="bill-list">
        <view
          class="bill-item"
          v-for="item in billList"
          :key="item._id"
          @click="goEdit(item._id)"
        >
          <view class="bill-left">
            <view class="bill-header-row">
              <text :class="['type-pill', item.type === 1 ? 'pill-exp' : 'pill-inc']">
                {{ item.type === 1 ? '支出' : '收入' }}
              </text>
              <text class="category-tag">{{ item.category }}</text>
            </view>
            <text class="remark-text">{{ item.remark || '无备注' }}</text>
            <text class="time-text">{{ formatDate(item.create_date) }}</text>
          </view>
          <view class="bill-right">
            <text :class="['amount', item.type === 1 ? 'expense' : 'income']">
              {{ item.type === 1 ? '-' : '+' }}{{ formatAmount(item.amount) }}
            </text>
            <text class="edit-hint">编辑 ›</text>
          </view>
        </view>
      </view>

      <!-- 悬浮新增按钮（使用 --window-bottom 兼容 H5 与小程序 TabBar 高度差异） -->
      <view class="fab-btn" @click="goAdd">+ 记一笔</view>
    </template>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import {
  formatAmount,
  formatDate,
  escapeJqlRegExp
} from '@/utils/format.js'
import {
  getAuthState,
  clearLocalAuth,
  parseCloudError,
  LOGIN_PAGE_URL,
  REGISTER_PAGE_URL
} from '@/utils/auth.js'

const db = uniCloud.database()
const loggedIn = ref(false)
const billList = ref([])
const keyword = ref('')
const filterType = ref(0) // 0-全部，1-支出，2-收入
const loading = ref(false)
const loadError = ref(false)
const errorMsg = ref('')

const typeTabs = [
  { label: '全部', value: 0 },
  { label: '仅支出', value: 1 },
  { label: '仅收入', value: 2 }
]

const isFiltered = computed(() => Boolean(keyword.value) || filterType.value !== 0)

const totalExpense = computed(() =>
  billList.value
    .filter((i) => Number(i.type) === 1)
    .reduce((sum, i) => sum + (Number(i.amount) || 0), 0)
)

const totalIncome = computed(() =>
  billList.value
    .filter((i) => Number(i.type) === 2)
    .reduce((sum, i) => sum + (Number(i.amount) || 0), 0)
)

const loadBills = async () => {
  const auth = getAuthState()
  loggedIn.value = auth.loggedIn
  if (!auth.loggedIn) {
    billList.value = []
    loadError.value = false
    uni.stopPullDownRefresh()
    return
  }

  loading.value = true
  loadError.value = false
  errorMsg.value = ''

  try {
    let whereCond = 'user_id == $cloudEnv_uid'
    if (filterType.value === 1 || filterType.value === 2) {
      whereCond += ` && type == ${filterType.value}`
    }
    if (keyword.value) {
      const safeKey = escapeJqlRegExp(keyword.value)
      whereCond += ` && (/${safeKey}/i.test(remark) || /${safeKey}/i.test(category))`
    }

    const res = await db
      .collection('bus_bills')
      .where(whereCond)
      .orderBy('create_date', 'desc')
      .limit(500)
      .get()

    billList.value = (res.result && res.result.data) || []
  } catch (err) {
    console.error('[LiteLedger] 查询账单异常:', err)
    const parsed = parseCloudError(err, '加载失败，请检查网络')
    if (parsed.isAuthError) {
      clearLocalAuth()
      loggedIn.value = false
      billList.value = []
      uni.showToast({ title: parsed.message, icon: 'none' })
      return
    }
    loadError.value = true
    errorMsg.value = parsed.message
    uni.showToast({ title: parsed.message, icon: 'none' })
  } finally {
    loading.value = false
    uni.stopPullDownRefresh()
  }
}

const onSelectType = (val) => {
  if (filterType.value === val) return
  filterType.value = val
  loadBills()
}

const clearSearch = () => {
  keyword.value = ''
  loadBills()
}

const resetFilters = () => {
  keyword.value = ''
  filterType.value = 0
  loadBills()
}

const goLogin = () => {
  uni.navigateTo({ url: LOGIN_PAGE_URL })
}

const goRegister = () => {
  uni.navigateTo({ url: REGISTER_PAGE_URL })
}

const goAdd = () => {
  uni.navigateTo({ url: '/pages/bill/edit' })
}

const goEdit = (id) => {
  uni.navigateTo({ url: `/pages/bill/edit?id=${encodeURIComponent(id)}` })
}

onShow(() => {
  loadBills()
})

onPullDownRefresh(() => {
  loadBills()
})
</script>

<style scoped>
.container {
  padding: 24rpx;
  padding-bottom: 160rpx;
}
.auth-guard-card {
  background: #FFFFFF;
  border-radius: 20rpx;
  padding: 64rpx 40rpx;
  margin-top: 80rpx;
  text-align: center;
  box-shadow: 0 6rpx 24rpx rgba(0, 0, 0, 0.05);
}
.guard-title {
  display: block;
  font-size: 38rpx;
  font-weight: bold;
  color: #222222;
  margin-bottom: 18rpx;
}
.guard-desc {
  display: block;
  font-size: 27rpx;
  color: #666666;
  line-height: 1.6;
  margin-bottom: 48rpx;
}
.guard-btn {
  margin-bottom: 24rpx;
}
.summary-card {
  background: linear-gradient(135deg, #2979FF 0%, #4A90E2 100%);
  color: #FFFFFF;
  border-radius: 18rpx;
  padding: 28rpx 24rpx;
  margin-bottom: 20rpx;
  box-shadow: 0 8rpx 20rpx rgba(41, 121, 255, 0.22);
}
.summary-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 20rpx;
  margin-bottom: 20rpx;
  border-bottom: 1rpx solid rgba(255, 255, 255, 0.22);
}
.summary-title {
  font-size: 26rpx;
  opacity: 0.92;
}
.summary-balance {
  font-size: 26rpx;
  font-weight: bold;
}
.summary-grid {
  display: flex;
  justify-content: space-around;
  align-items: center;
}
.summary-item {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.label {
  font-size: 24rpx;
  opacity: 0.88;
  margin-bottom: 8rpx;
}
.val {
  font-size: 40rpx;
  font-weight: bold;
  color: #FFFFFF;
}
.divider {
  width: 2rpx;
  height: 60rpx;
  background: rgba(255, 255, 255, 0.3);
}
.filter-tabs {
  display: flex;
  gap: 16rpx;
  margin-bottom: 20rpx;
}
.filter-tab {
  flex: 1;
  text-align: center;
  height: 64rpx;
  line-height: 64rpx;
  background: #FFFFFF;
  color: #666666;
  border-radius: 12rpx;
  font-size: 26rpx;
  border: 1rpx solid #EAECEF;
}
.filter-tab-active {
  background: #EBF3FF;
  color: #2979FF;
  border-color: #2979FF;
  font-weight: bold;
}
.search-bar {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-bottom: 24rpx;
}
.search-input-wrap {
  flex: 1;
  display: flex;
  align-items: center;
  background: #FFFFFF;
  height: 70rpx;
  padding: 0 20rpx;
  border-radius: 12rpx;
  border: 1rpx solid #E5E5E5;
}
.search-input {
  flex: 1;
  height: 70rpx;
  font-size: 28rpx;
}
.clear-btn {
  font-size: 36rpx;
  color: #999999;
  padding: 0 8rpx;
  line-height: 1;
}
.search-btn {
  height: 70rpx;
  line-height: 70rpx;
  margin: 0;
}
.state-box {
  background: #FFFFFF;
  border-radius: 16rpx;
  text-align: center;
  padding: 80rpx 32rpx;
  color: #999999;
  font-size: 28rpx;
}
.error-box {
  color: #FA3534;
}
.state-text {
  display: block;
  margin-bottom: 24rpx;
  line-height: 1.6;
}
.bill-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #FFFFFF;
  padding: 24rpx;
  border-radius: 14rpx;
  margin-bottom: 16rpx;
}
.bill-left {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  flex: 1;
  padding-right: 16rpx;
}
.bill-header-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
}
.type-pill {
  font-size: 20rpx;
  padding: 2rpx 12rpx;
  border-radius: 6rpx;
}
.pill-exp {
  background: #FFF0F0;
  color: #FA3534;
}
.pill-inc {
  background: #E8F9F0;
  color: #19BE6B;
}
.category-tag {
  font-size: 30rpx;
  font-weight: bold;
  color: #333333;
}
.remark-text {
  font-size: 26rpx;
  color: #666666;
  word-break: break-all;
}
.time-text {
  font-size: 22rpx;
  color: #999999;
}
.bill-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8rpx;
}
.amount {
  font-size: 34rpx;
  font-weight: bold;
}
.edit-hint {
  font-size: 22rpx;
  color: #B0B5BD;
}
.expense {
  color: #FA3534;
}
.income {
  color: #19BE6B;
}
.summary-card .expense,
.summary-card .income {
  color: #FFFFFF;
}
.fab-btn {
  position: fixed;
  right: 36rpx;
  bottom: calc(var(--window-bottom, 0px) + 40rpx);
  background: #2979FF;
  color: #FFFFFF;
  padding: 20rpx 36rpx;
  border-radius: 50rpx;
  font-size: 30rpx;
  font-weight: bold;
  box-shadow: 0 8rpx 20rpx rgba(41, 121, 255, 0.35);
  z-index: 99;
}
</style>
