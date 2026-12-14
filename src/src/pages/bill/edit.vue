<template>
  <view class="container">
    <!-- 编辑模式下读取详情失败或越权拦截提示 -->
    <view v-if="detailError" class="state-box">
      <text class="state-text">{{ detailError }}</text>
      <view class="state-actions">
        <button size="mini" type="primary" @click="fetchDetail(billId)">重新加载</button>
        <button size="mini" plain @click="goBack">返回列表</button>
      </view>
    </view>

    <!-- 正常表单 -->
    <template v-else>
      <view class="form-card">
        <!-- 收支类型切换 -->
        <view class="form-item">
          <text class="label">收支类型</text>
          <view class="type-group">
            <view
              :class="['type-btn', form.type === 1 ? 'active-exp' : '']"
              @click="onTypeChange(1)"
            >
              支出
            </view>
            <view
              :class="['type-btn', form.type === 2 ? 'active-inc' : '']"
              @click="onTypeChange(2)"
            >
              收入
            </view>
          </view>
        </view>

        <!-- 金额输入（允许输入以便触发清晰的边界校验提示，同时展示实时提示） -->
        <view class="form-item">
          <text class="label">金额 (元)</text>
          <input
            class="input"
            type="digit"
            v-model="form.amount"
            placeholder="请输入 0.01 ~ 99999.99"
          />
        </view>

        <!-- 分类选择（使用跨端一致的标签网格，彻底规避 H5 桌面端 picker 弹层空白/截断问题） -->
        <view class="form-item form-item-column">
          <view class="cat-header">
            <text class="label">账单分类</text>
            <text class="cat-current">已选：{{ form.category }}</text>
          </view>
          <view class="cat-grid">
            <view
              v-for="cat in availableCategories"
              :key="cat"
              :class="[
                'cat-chip',
                form.category === cat
                  ? (form.type === 1 ? 'cat-chip-exp' : 'cat-chip-inc')
                  : ''
              ]"
              @click="onSelectCategory(cat)"
            >
              {{ cat }}
            </view>
          </view>
        </view>

        <!-- 备注输入（L=30 边界校验：不硬截断，超限时标红并在提交时明确拦截） -->
        <view class="form-item">
          <text :class="['label', isRemarkOverflow ? 'label-error' : '']">
            备注 ({{ form.remark.length }}/{{ BILL_REMARK_MAX_LEN }})
          </text>
          <input
            class="input"
            v-model="form.remark"
            :maxlength="140"
            placeholder="选填，最多30个字符"
          />
        </view>
        <view v-if="isRemarkOverflow" class="inline-error">
          备注长度已超过 {{ BILL_REMARK_MAX_LEN }} 个字符，请精简后再提交
        </view>
      </view>

      <!-- 提交按钮 -->
      <button
        class="submit-btn"
        type="primary"
        :loading="submitting"
        :disabled="submitting || deleting || loadingDetail"
        @click="handleSubmit"
      >
        {{ isEdit ? '保存修改' : '确认记账' }}
      </button>

      <!-- 编辑模式下显示删除按钮 -->
      <button
        v-if="isEdit"
        class="delete-btn"
        type="warn"
        plain
        :loading="deleting"
        :disabled="submitting || deleting || loadingDetail"
        @click="handleDelete"
      >
        删除该账单
      </button>
    </template>
  </view>
</template>

<script setup>
import { ref, reactive, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  BILL_REMARK_MAX_LEN,
  validateBillForm
} from '@/utils/format.js'
import {
  getAuthState,
  clearLocalAuth,
  parseCloudError,
  LOGIN_PAGE_URL
} from '@/utils/auth.js'

const db = uniCloud.database()
const isEdit = ref(false)
const billId = ref('')
const loadingDetail = ref(false)
const detailError = ref('')
const submitting = ref(false)
const deleting = ref(false)

const form = reactive({
  type: 1,
  amount: '',
  category: EXPENSE_CATEGORIES[0],
  remark: ''
})

const availableCategories = computed(() => {
  const base = form.type === 1 ? EXPENSE_CATEGORIES : INCOME_CATEGORIES
  // 若编辑的历史分类不在当前类型默认列表中，保留该分类以便回填显示
  if (form.category && !base.includes(form.category)) {
    return [form.category, ...base]
  }
  return base
})

const isRemarkOverflow = computed(() => form.remark.length > BILL_REMARK_MAX_LEN)

onLoad(async (options) => {
  const auth = getAuthState()
  if (!auth.loggedIn) {
    uni.showToast({ title: '请先登录后再操作', icon: 'none' })
    setTimeout(() => {
      uni.redirectTo({ url: LOGIN_PAGE_URL })
    }, 300)
    return
  }

  if (options && options.id) {
    isEdit.value = true
    billId.value = decodeURIComponent(options.id)
    uni.setNavigationBarTitle({ title: '编辑账单' })
    await fetchDetail(billId.value)
  }
})

const fetchDetail = async (id) => {
  loadingDetail.value = true
  detailError.value = ''
  uni.showLoading({ title: '加载详情...' })

  try {
    const res = await db.collection('bus_bills').doc(id).get()
    const list = (res.result && res.result.data) || []
    if (list.length === 0) {
      detailError.value = '该账单不存在或您无权限查看'
      return
    }
    const data = list[0]
    form.type = Number(data.type) === 2 ? 2 : 1
    form.amount = String(data.amount)
    form.category = data.category || availableCategories.value[0]
    form.remark = data.remark || ''
  } catch (err) {
    console.error('[LiteLedger] 读取账单详情异常:', err)
    const parsed = parseCloudError(err, '读取记录失败或无权限')
    if (parsed.isAuthError) {
      clearLocalAuth()
      uni.reLaunch({ url: LOGIN_PAGE_URL })
      return
    }
    detailError.value = parsed.message
    uni.showToast({ title: parsed.message, icon: 'none' })
  } finally {
    loadingDetail.value = false
    uni.hideLoading()
  }
}

const onTypeChange = (nextType) => {
  if (form.type === nextType) return
  form.type = nextType
  const nextList = nextType === 1 ? EXPENSE_CATEGORIES : INCOME_CATEGORIES
  if (!nextList.includes(form.category)) {
    form.category = nextList[0]
  }
}

const onSelectCategory = (cat) => {
  form.category = cat
}

const handleSubmit = async () => {
  if (submitting.value || deleting.value) return

  const check = validateBillForm(form)
  if (!check.valid) {
    uni.showToast({ title: check.message, icon: 'none', duration: 2500 })
    return
  }

  submitting.value = true
  try {
    if (isEdit.value) {
      await db.collection('bus_bills').doc(billId.value).update(check.data)
      uni.showToast({ title: '修改成功', icon: 'success' })
    } else {
      await db.collection('bus_bills').add(check.data)
      uni.showToast({ title: '记账成功', icon: 'success' })
    }
    setTimeout(() => goBack(), 500)
  } catch (err) {
    console.error('[LiteLedger] 提交账单异常:', err)
    const parsed = parseCloudError(err, '提交失败，请检查网络后重试')
    if (parsed.isAuthError) {
      clearLocalAuth()
      uni.reLaunch({ url: LOGIN_PAGE_URL })
      return
    }
    uni.showToast({ title: parsed.message, icon: 'none', duration: 2500 })
  } finally {
    submitting.value = false
  }
}

const handleDelete = () => {
  if (deleting.value || submitting.value) return

  uni.showModal({
    title: '确认删除',
    content: '删除后该账单无法恢复，是否继续？',
    confirmColor: '#FA3534',
    success: async (res) => {
      if (!res.confirm) return
      deleting.value = true
      try {
        await db.collection('bus_bills').doc(billId.value).remove()
        uni.showToast({ title: '已删除', icon: 'success' })
        setTimeout(() => goBack(), 500)
      } catch (err) {
        console.error('[LiteLedger] 删除账单异常:', err)
        const parsed = parseCloudError(err, '删除失败或无权操作')
        uni.showToast({ title: parsed.message, icon: 'none', duration: 2500 })
      } finally {
        deleting.value = false
      }
    }
  })
}

const goBack = () => {
  const pages = getCurrentPages()
  if (pages.length > 1) {
    uni.navigateBack()
  } else {
    uni.switchTab({ url: '/pages/index/index' })
  }
}
</script>

<style scoped>
.container {
  padding: 24rpx;
}
.state-box {
  background: #FFFFFF;
  border-radius: 16rpx;
  padding: 80rpx 32rpx;
  text-align: center;
}
.state-text {
  display: block;
  font-size: 28rpx;
  color: #FA3534;
  margin-bottom: 32rpx;
}
.state-actions {
  display: flex;
  justify-content: center;
  gap: 24rpx;
}
.form-card {
  background: #FFFFFF;
  border-radius: 16rpx;
  padding: 12rpx 24rpx;
  margin-bottom: 40rpx;
}
.form-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 28rpx 0;
  border-bottom: 1rpx solid #F0F0F0;
}
.form-item:last-child {
  border-bottom: none;
}
.label {
  font-size: 30rpx;
  color: #333333;
  width: 230rpx;
  flex-shrink: 0;
}
.label-error {
  color: #FA3534;
  font-weight: bold;
}
.input {
  flex: 1;
  text-align: right;
  font-size: 30rpx;
}
.inline-error {
  padding: 0 0 20rpx;
  font-size: 24rpx;
  color: #FA3534;
  text-align: right;
}
.type-group {
  display: flex;
  gap: 20rpx;
}
.type-btn {
  padding: 10rpx 36rpx;
  border-radius: 8rpx;
  background: #F5F5F5;
  color: #666666;
  font-size: 28rpx;
}
.active-exp {
  background: #FA3534;
  color: #FFFFFF;
  font-weight: bold;
}
.active-inc {
  background: #19BE6B;
  color: #FFFFFF;
  font-weight: bold;
}
.form-item-column {
  flex-direction: column;
  align-items: stretch;
  gap: 20rpx;
}
.cat-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.cat-current {
  font-size: 26rpx;
  color: #2979FF;
  font-weight: 500;
}
.cat-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
}
.cat-chip {
  padding: 12rpx 26rpx;
  border-radius: 10rpx;
  background: #F5F6FA;
  color: #555555;
  font-size: 26rpx;
  border: 1rpx solid #E8EBF0;
}
.cat-chip-exp {
  background: #FFF0F0;
  color: #FA3534;
  border-color: #FA3534;
  font-weight: bold;
}
.cat-chip-inc {
  background: #E8F9F0;
  color: #19BE6B;
  border-color: #19BE6B;
  font-weight: bold;
}
.submit-btn {
  margin-bottom: 24rpx;
}
</style>
