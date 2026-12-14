<script>
import uniIdPageInit from '@/uni_modules/uni-id-pages/init.js'

export default {
  onLaunch: async function () {
    console.log('[LiteLedger] App Launch')
    try {
      await uniIdPageInit()
    } catch (err) {
      console.error('[LiteLedger] uni-id-pages init error:', err)
    }
  },
  onShow: function () {
    console.log('[LiteLedger] App Show')
  },
  onHide: function () {
    console.log('[LiteLedger] App Hide')
  }
}
</script>

<style>
/* 全局公共基础样式 */
page {
  background-color: #F5F6FA;
  color: #333333;
  font-family: -apple-system, BlinkMacSystemFont, 'Helvetica Neue', Helvetica,
    'PingFang SC', 'Microsoft YaHei', sans-serif;
  box-sizing: border-box;
}

view,
text,
input,
button {
  box-sizing: border-box;
}
</style>
