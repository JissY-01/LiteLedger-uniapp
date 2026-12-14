<template>
  <view class="container">
    <view class="card">
      <text class="doc-title">{{ docTitle }}</text>
      <text class="doc-meta">更新日期：2026-12-14 ｜ 适用应用：极简云记账（LiteLedger）</text>

      <view v-if="docType === 'service'" class="doc-body">
        <view class="section">
          <text class="sec-title">1. 服务说明</text>
          <text class="sec-text">
            极简云记账（LiteLedger）是一款基于 uni-app 与 uniCloud 开发的个人云记账学习实践应用，提供账号登录注册、个人收支记录的新增/查询/修改/删除及分类统计功能。
          </text>
        </view>
        <view class="section">
          <text class="sec-title">2. 账号使用规范</text>
          <text class="sec-text">
            请妥善保管您的账号与密码，勿使用弱口令或与他人共享账号。本应用仅用于个人日常收支记录，不涉及真实资金托管、支付结算或金融理财服务。
          </text>
        </view>
        <view class="section">
          <text class="sec-title">3. 数据安全与边界</text>
          <text class="sec-text">
            您的账单数据仅绑定至您本人的可信身份 ID（auth.uid），任何其他用户均无法读取、修改或删除您的私有记录。
          </text>
        </view>
      </view>

      <view v-else class="doc-body">
        <view class="section">
          <text class="sec-title">1. 最小必要信息收集原则</text>
          <text class="sec-text">
            本应用严格遵循个人信息收集最小必要原则：仅在注册与登录时收集您主动填写的用户名、登录密码（服务端经 HMAC-SHA256 加盐哈希存储，不保存明文）及选填昵称；不收集手机号、身份证号、通讯录、精准定位或相册等无关敏感权限。
          </text>
        </view>
        <view class="section">
          <text class="sec-title">2. 账单数据存储与访问隔离</text>
          <text class="sec-text">
            您录入的收支类型、金额、分类与备注数据存储于 uniCloud 云数据库（bus_bills 集合），通过 DB Schema 强制校验归属权限（doc.user_id == auth.uid），确保个人账单仅本人可见与操作。
          </text>
        </view>
        <view class="section">
          <text class="sec-title">3. 敏感信息脱敏与退出清理</text>
          <text class="sec-text">
            界面展示账号名称时自动执行脱敏处理（隐藏中间字符）；您点击“退出登录”后，系统将同步撤销服务端会话令牌并清除本地登录缓存，保障共享设备上的隐私安全。
          </text>
        </view>
      </view>

      <button class="back-btn" type="primary" plain @click="goBack">我已知晓并返回</button>
    </view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'

const docType = ref('privacy')

const docTitle = computed(() =>
  docType.value === 'service' ? '用户服务协议' : '隐私政策条款'
)

onLoad((options) => {
  if (options && options.type === 'service') {
    docType.value = 'service'
  } else {
    docType.value = 'privacy'
  }
  uni.setNavigationBarTitle({ title: docTitle.value })
})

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
.card {
  background: #FFFFFF;
  border-radius: 16rpx;
  padding: 36rpx 28rpx;
}
.doc-title {
  display: block;
  font-size: 36rpx;
  font-weight: bold;
  color: #222222;
  margin-bottom: 12rpx;
}
.doc-meta {
  display: block;
  font-size: 24rpx;
  color: #999999;
  padding-bottom: 24rpx;
  border-bottom: 1rpx solid #EFEFEF;
  margin-bottom: 28rpx;
}
.section {
  margin-bottom: 28rpx;
}
.sec-title {
  display: block;
  font-size: 30rpx;
  font-weight: bold;
  color: #2979FF;
  margin-bottom: 12rpx;
}
.sec-text {
  display: block;
  font-size: 27rpx;
  color: #555555;
  line-height: 1.75;
}
.back-btn {
  margin-top: 24rpx;
}
</style>
