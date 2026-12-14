export default {
  // 调试模式（开发排查时可改为 true）
  debug: false,
  isAdmin: false, // 区分管理端与用户端
  // 仅启用账号密码登录，避免未配置第三方 OAuth/短信服务导致的失效入口
  loginTypes: [
    'username'
  ],
  // 政策协议（使用应用内置页面，规避外部死链及微信小程序 web-view 业务域名限制）
  agreements: {
    serviceUrl: '/pages/common/agreement?type=service',
    privacyUrl: '/pages/common/agreement?type=privacy',
    scope: [
      'register', 'login'
    ]
  },
  // 密码强度：medium（8-16位，字母/数字/特殊符号至少两种组合）
  passwordStrength: 'medium',
  setPasswordAfterLogin: false
}
