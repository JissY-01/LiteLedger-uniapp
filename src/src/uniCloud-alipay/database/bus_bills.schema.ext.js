// bus_bills 集合 DB Schema 扩展触发器（JQL Trigger）
// 作用：在服务端更新前自动拦截对 user_id / create_date 的篡改，并自动写入 update_date
module.exports = {
  trigger: {
    beforeUpdate: async function ({ updateData }) {
      if (updateData && typeof updateData === 'object') {
        delete updateData.user_id
        delete updateData.create_date
        updateData.update_date = Date.now()
      }
    }
  }
}
