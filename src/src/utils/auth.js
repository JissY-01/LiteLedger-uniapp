/**
 * 认证状态、安全退出与云端错误解析工具模块
 */
import { mutations } from '@/uni_modules/uni-id-pages/common/store.js'

export const LOGIN_PAGE_URL = '/uni_modules/uni-id-pages/pages/login/login-withpwd'
export const REGISTER_PAGE_URL = '/uni_modules/uni-id-pages/pages/register/register'

/**
 * 获取当前可信登录态（同时校验 uid 与 token 过期时间）
 * @returns {{ loggedIn: boolean, uid: string }}
 */
export function getAuthState() {
  const token = uni.getStorageSync('uni_id_token')
  if (!token) {
    return { loggedIn: false, uid: '' }
  }
  try {
    const info = uniCloud.getCurrentUserInfo()
    if (info && info.uid && info.tokenExpired > Date.now()) {
      return { loggedIn: true, uid: info.uid }
    }
  } catch (err) {
    console.warn('[LiteLedger] getCurrentUserInfo failed:', err)
  }
  return { loggedIn: false, uid: '' }
}

/**
 * 清理本地登录缓存并重置 uni-id-pages 响应式状态
 */
export function clearLocalAuth() {
  uni.removeStorageSync('uni_id_token')
  uni.setStorageSync('uni_id_token_expired', 0)
  uni.removeStorageSync('uni-id-pages-userInfo')
  mutations.setUserInfo({}, { cover: true })
  uni.$emit('uni-id-pages-logout')
}

/**
 * 安全退出登录：优先撤销服务端会话 Token，失败时仍清理本地态，防止断网无法退出
 */
export async function safeLogout() {
  try {
    const info = uniCloud.getCurrentUserInfo()
    if (info && info.tokenExpired > Date.now()) {
      const uniIdCo = uniCloud.importObject('uni-id-co', { customUI: true })
      await uniIdCo.logout()
    }
  } catch (err) {
    console.warn('[LiteLedger] server logout skipped:', err && err.message)
  } finally {
    clearLocalAuth()
    uni.reLaunch({ url: LOGIN_PAGE_URL })
  }
}

/**
 * 将 uniCloud 异常转化为用户友好的中文提示，不暴露内部敏感堆栈
 * @param {any} err
 * @param {string} fallback
 * @returns {{ message: string, isAuthError: boolean }}
 */
export function parseCloudError(err, fallback = '网络异常，请稍后重试') {
  const code = String((err && (err.errCode || err.code)) || '')
  const msg = String((err && (err.errMsg || err.message)) || '')
  const lower = (code + ' ' + msg).toLowerCase()

  if (
    lower.includes('token-expired') ||
    lower.includes('token_expired') ||
    lower.includes('check-token-failed') ||
    lower.includes('token_invalid') ||
    code === '30202' ||
    code === '30203'
  ) {
    return { message: '登录状态已失效，请重新登录', isAuthError: true }
  }

  if (lower.includes('permission') || lower.includes('denied') || lower.includes('权限')) {
    return { message: '无权访问或操作该记录', isAuthError: false }
  }

  if (
    lower.includes('network') ||
    lower.includes('timeout') ||
    lower.includes('fail') ||
    lower.includes('fetch') ||
    lower.includes('offline')
  ) {
    return { message: '网络连接异常，请检查网络后重试', isAuthError: false }
  }

  return { message: msg || fallback, isAuthError: false }
}
