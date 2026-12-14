<template>
  <view class="container">
    <!-- 用户信息卡片（真实账号脱敏展示） -->
    <view class="user-card">
      <view class="user-info">
        <text class="user-title">{{ loggedIn ? '当前登录账号（已脱敏）' : '未登录状态' }}</text>
        <text class="user-name">{{ maskedUsername }}</text>
      </view>
      <button v-if="loggedIn" size="mini" type="warn" plain @click="handleLogout">
        退出登录
      </button>
      <button v-else size="mini" type="primary" @click="goLogin">
        立即登录
      </button>
    </view>

    <!-- 未登录提示 -->
    <view v-if="!loggedIn" class="stats-card">
      <view class="empty-tip">登录后即可查看您的个人收支统计明细</view>
    </view>

    <!-- 已登录统计模块 -->
    <template v-else>
      <!-- 收支总览四宫格 -->
      <view class="overview-card">
        <view class="overview-item">
          <text class="ov-label">累计支出</text>
          <text class="ov-val expense">¥{{ formatAmount(expenseStats.totalAmount) }}</text>
        </view>
        <view class="overview-item">
          <text class="ov-label">累计收入</text>
          <text class="ov-val income">¥{{ formatAmount(incomeStats.totalAmount) }}</text>
        </view>
        <view class="overview-item">
          <text class="ov-label">净结余</text>
          <text class="ov-val">¥{{ formatAmount(incomeStats.totalAmount - expenseStats.totalAmount) }}</text>
        </view>
        <view class="overview-item">
          <text class="ov-label">账单总数</text>
          <text class="ov-val">{{ totalBillCount }} 笔</text>
        </view>
      </view>

      <!-- 分类统计卡片 -->
      <view class="stats-card">
        <view class="stats-header">
          <text class="section-title">分类统计明细</text>
          <view class="seg-group">
            <text
              :class="['seg-btn', activeType === 1 ? 'seg-active-exp' : '']"
              @click="activeType = 1"
            >
              支出
            </text>
            <text
              :class="['seg-btn', activeType === 2 ? 'seg-active-inc' : '']"
              @click="activeType = 2"
            >
              收入
            </text>
          </view>
        </view>

        <!-- 加载态 -->
        <view v-if="loading && allBills.length === 0" class="empty-tip">
          正在加载统计数据...
        </view>

        <!-- 异常重试态 -->
        <view v-else-if="loadError" class="error-box">
          <text class="error-text">{{ errorMsg || '统计加载失败，请检查网络' }}</text>
          <button size="mini" type="warn" @click="loadStats">点击重试</button>
        </view>

        <!-- 空数据态 -->
        <view v-else-if="currentStats.items.length === 0" class="empty-tip">
          暂无{{ activeType === 1 ? '支出' : '收入' }}数据可统计
        </view>

        <!-- 分类占比列表 -->
        <view v-else>
          <view
            class="stat-row"
            v-for="item in currentStats.items"
            :key="item.category"
          >
            <view class="stat-header">
              <text class="stat-cat">{{ item.category }}（{{ item.count }}笔）</text>
              <text class="stat-num">¥{{ formatAmount(item.total) }} ({{ item.percent }}%)</text>
            </view>
            <view class="progress-bg">
              <view
                :class="['progress-fill', activeType === 1 ? 'fill-exp' : 'fill-inc']"
                :style="{ width: item.percent + '%' }"
              ></view>
            </view>
          </view>
        </view>
      </view>
    </template>

    <!-- 隐私保护与协议说明入口（呼应个人信息保护与工程伦理） -->
    <view class="info-card">
      <view class="info-row" @click="openAgreement('privacy')">
        <text class="info-label">隐私政策条款（最小必要与脱敏说明）</text>
        <text class="info-arrow">›</text>
      </view>
      <view class="info-row" @click="openAgreement('service')">
        <text class="info-label">用户服务协议</text>
        <text class="info-arrow">›</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import { store, mutations } from '@/uni_modules/uni-id-pages/common/store.js'
import {
  formatAmount,
  maskUsername,
  computeCategoryStats
} from '@/utils/format.js'
import {
  getAuthState,
  clearLocalAuth,
  safeLogout,
  parseCloudError,
  LOGIN_PAGE_URL
} from '@/utils/auth.js'

const db = uniCloud.database()
const loggedIn = ref(false)
const allBills = ref([])
const activeType = ref(1) // 1-支出，2-收入
const loading = ref(false)
const loadError = ref(false)
const errorMsg = ref('')

const maskedUsername = computed(() => {
  if (!loggedIn.value) return '未登录'
  const info = store.userInfo || uni.getStorageSync('uni-id-pages-userInfo') || {}
  const display = info.username || info.nickname || info._id || ''
  return display ? maskUsername(display) : '已登录用户'
})

const expenseStats = computed(() => computeCategoryStats(allBills.value, 1))
const incomeStats = computed(() => computeCategoryStats(allBills.value, 2))
const currentStats = computed(() =>
  activeType.value === 1 ? expenseStats.value : incomeStats.value
)
const totalBillCount = computed(() => allBills.value.length)

const loadStats = async () => {
  const auth = getAuthState()
  loggedIn.value = auth.loggedIn
  if (!auth.loggedIn) {
    allBills.value = []
    loadError.value = false
    uni.stopPullDownRefresh()
    return
  }

  // 若本地用户信息缺少用户名，异步同步一次（不阻塞账单统计查询）
  const cachedInfo = store.userInfo || {}
  if (!cachedInfo.username && !cachedInfo.nickname) {
    mutations.updateUserInfo().catch(() => {})
  }

  loading.value = true
  loadError.value = false
  errorMsg.value = ''

  try {
    const res = await db
      .collection('bus_bills')
      .where('user_id == $cloudEnv_uid')
      .field('type,amount,category')
      .limit(500)
      .get()
    allBills.value = (res.result && res.result.data) || []
  } catch (err) {
    console.error('[LiteLedger] 统计查询失败:', err)
    const parsed = parseCloudError(err, '统计查询失败，请检查网络')
    if (parsed.isAuthError) {
      clearLocalAuth()
      loggedIn.value = false
      allBills.value = []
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

const handleLogout = () => {
  uni.showModal({
    title: '退出登录',
    content: '退出后将清除本机登录状态，确定继续吗？',
    success: async (res) => {
      if (res.confirm) {
        await safeLogout()
      }
    }
  })
}

const goLogin = () => {
  uni.navigateTo({ url: LOGIN_PAGE_URL })
}

const openAgreement = (type) => {
  uni.navigateTo({ url: `/pages/common/agreement?type=${type}` })
}

onShow(() => {
  loadStats()
})

onPullDownRefresh(() => {
  loadStats()
})
</script>

<style scoped>
.container {
  padding: 24rpx;
}
.user-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #FFFFFF;
  padding: 32rpx 24rpx;
  border-radius: 16rpx;
  margin-bottom: 20rpx;
}
.user-info {
  display: flex;
  flex-direction: column;
}
.user-title {
  display: block;
  font-size: 24rpx;
  color: #999999;
  margin-bottom: 6rpx;
}
.user-name {
  font-size: 34rpx;
  font-weight: bold;
  color: #333333;
}
.overview-card {
  display: flex;
  flex-wrap: wrap;
  background: #FFFFFF;
  border-radius: 16rpx;
  padding: 20rpx 12rpx;
  margin-bottom: 20rpx;
}
.overview-item {
  width: 50%;
  padding: 16rpx 12rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.ov-label {
  font-size: 24rpx;
  color: #888888;
  margin-bottom: 8rpx;
}
.ov-val {
  font-size: 32rpx;
  font-weight: bold;
  color: #333333;
}
.expense {
  color: #FA3534;
}
.income {
  color: #19BE6B;
}
.stats-card {
  background: #FFFFFF;
  padding: 28rpx 24rpx;
  border-radius: 16rpx;
  margin-bottom: 20rpx;
}
.stats-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24rpx;
}
.section-title {
  font-size: 32rpx;
  font-weight: bold;
  color: #333333;
}
.seg-group {
  display: flex;
  background: #F2F4F8;
  border-radius: 10rpx;
  padding: 4rpx;
}
.seg-btn {
  padding: 8rpx 24rpx;
  font-size: 24rpx;
  color: #666666;
  border-radius: 8rpx;
}
.seg-active-exp {
  background: #FA3534;
  color: #FFFFFF;
  font-weight: bold;
}
.seg-active-inc {
  background: #19BE6B;
  color: #FFFFFF;
  font-weight: bold;
}
.empty-tip {
  text-align: center;
  color: #999999;
  padding: 60rpx 0;
  font-size: 28rpx;
}
.error-box {
  text-align: center;
  padding: 50rpx 0;
}
.error-text {
  display: block;
  color: #FA3534;
  font-size: 26rpx;
  margin-bottom: 20rpx;
}
.stat-row {
  margin-bottom: 24rpx;
}
.stat-row:last-child {
  margin-bottom: 0;
}
.stat-header {
  display: flex;
  justify-content: space-between;
  font-size: 27rpx;
  margin-bottom: 10rpx;
}
.stat-cat {
  color: #333333;
  font-weight: 500;
}
.stat-num {
  color: #555555;
}
.progress-bg {
  width: 100%;
  height: 18rpx;
  background: #F0F2F5;
  border-radius: 10rpx;
  overflow: hidden;
}
.progress-fill {
  height: 100%;
  border-radius: 10rpx;
}
.fill-exp {
  background: #2979FF;
}
.fill-inc {
  background: #19BE6B;
}
.info-card {
  background: #FFFFFF;
  border-radius: 16rpx;
  padding: 8rpx 24rpx;
}
.info-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 26rpx 0;
  border-bottom: 1rpx solid #F0F0F0;
}
.info-row:last-child {
  border-bottom: none;
}
.info-label {
  font-size: 27rpx;
  color: #444444;
}
.info-arrow {
  font-size: 26rpx;
  color: #CCCCCC;
}
</style>
