import { createApp, watch } from 'vue'
import App from './App.vue'
import router from './router/index.js'
import { loadBranding } from './utils/branding.js'
import { useMember } from './stores/member.js'
import './styles/tokens.css'
import './styles/main.css'
import './styles/admin.css'

// 站点设置（站名 / 顶栏图标 / favicon）在挂载的同时拉一次。
// 全站只发这一条请求：AppHeader 等组件也走 loadBranding()，共用同一个 Promise。
loadBranding()
// 有本地令牌时向服务端核实一次（没有令牌则立刻返回，不发请求）
const member = useMember()
member.verify()

// 登录态失效（令牌过期 / 被服务端清掉 / 在其它标签页退出）时，
// 正停在 /studio 的页面要立刻退回首页的登录卡片 —— 不能让工作台留在屏幕上。
watch(member.isLoggedIn, (ok) => {
  if (ok) return
  if (router.currentRoute.value.name === 'workbench') {
    router.replace({ name: 'home', hash: '#login' })
  }
})

createApp(App).use(router).mount('#app')
