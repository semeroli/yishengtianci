import { computed, ref } from 'vue'
import { Api, getMemberToken, onMemberAuthExpired, setMemberToken } from '../api.js'

/**
 * 前台用户会话（注册 / 登录）
 * ─────────────────────────────────────────────────────────────
 * 与后台管理员会话（stores/session.js）完全独立：
 *   · 令牌键不同：ys_member_token / ys_admin_token
 *   · 用户缓存键不同：ys_member_user / ys_admin_user
 *   · 接口不同：/auth/* vs /admin/*
 */

const USER_KEY = 'ys_member_user'
const TOKEN_KEY = 'ys_member_token'

function readStored() {
  try {
    const raw = localStorage.getItem(USER_KEY)
    if (!raw) return null
    const u = JSON.parse(raw)
    if (!u || !getMemberToken()) return null
    return u
  } catch {
    return null
  }
}

const user = ref(readStored())
const ready = ref(false)

const isLoggedIn = computed(() => !!user.value && !!getMemberToken())
const displayName = computed(() => user.value?.displayName || user.value?.username || '')

function persist(u) {
  try {
    if (u) localStorage.setItem(USER_KEY, JSON.stringify(u))
    else localStorage.removeItem(USER_KEY)
  } catch {}
}

onMemberAuthExpired(() => {
  user.value = null
  persist(null)
})

// 跨标签页同步登录 / 退出
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === USER_KEY || e.key === TOKEN_KEY) user.value = readStored()
  })
}

export function useMember() {
  async function login(username, password) {
    const { data } = await Api.authLogin(username, password)
    setMemberToken(data.token)
    user.value = data.user
    persist(data.user)
    return data
  }

  async function register(payload) {
    const { data } = await Api.authRegister(payload)
    setMemberToken(data.token)
    user.value = data.user
    persist(data.user)
    return data
  }

  async function logout() {
    try {
      await Api.authLogout()
    } catch {
      /* 网络失败也要清掉本地登录态，否则用户会卡在「退不出去」 */
    }
    setMemberToken('')
    user.value = null
    persist(null)
  }

  /** 启动时向服务端核实一次：本地缓存说自己是谁不算数 */
  async function verify() {
    if (!getMemberToken()) {
      user.value = null
      ready.value = true
      return false
    }
    try {
      const { data } = await Api.authMe()
      user.value = data.user
      persist(data.user)
      return true
    } catch {
      setMemberToken('')
      user.value = null
      persist(null)
      return false
    } finally {
      ready.value = true
    }
  }

  return { user, ready, isLoggedIn, displayName, login, register, logout, verify }
}
