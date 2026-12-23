<script setup>
import { computed, ref, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTheme, toast } from '../stores/ui.js'
import { useMember } from '../stores/member.js'
import { loadBranding, BRAND_DEFAULTS, hasCustomLogo, SEAL_TEXT } from '../utils/branding.js'

const route = useRoute()
const router = useRouter()
const { theme, toggle } = useTheme()
const { isLoggedIn, displayName, logout } = useMember()

// 站名 / 顶栏图标从站点设置来。这里用 loadBranding() 而不是直接 Api.settings()，
// 是为了和 main.js 共用同一条请求（否则同一个接口每页要拉两次）。
const site = ref({ ...BRAND_DEFAULTS })
const menuOpen = ref(false)
const scrolled = ref(false)

// 后台填了自定义「站点图标」就用它；没填（或还是 1.0 的 🏮）就渲染朱砂方印，
// 和浏览器标签页的 favicon 是同一个记号。
const customLogo = computed(() => hasCustomLogo(site.value.logo))

// 落地页首屏与山水底图融为一体：顶部透明、无分隔线；滚下去之后再落回纸色毛玻璃
const onHome = computed(() => route.path === '/')
const clearHeader = computed(() => onHome.value && !scrolled.value)

const nav = [
  { to: '/studio', label: '填词', key: 'workbench' },
  { to: '/blog', label: '博客', key: 'blog' },
  { to: '/rhyme', label: '韵书', key: 'rhyme' },
  { to: '/favorites', label: '词笺', key: 'favorites' },
  { to: '/about', label: '关于', key: 'about' }
]

const active = computed(() => {
  const p = route.path
  // 落地页（/）不属于任何导航项，不点亮任何一个 ——
  // 否则站在首页上却高亮「填词」，会让人以为自己在工具页了。
  if (p === '/') return ''
  if (p.startsWith('/studio')) return 'workbench'
  if (p.startsWith('/blog')) return 'blog'
  if (p.startsWith('/rhyme')) return 'rhyme'
  if (p.startsWith('/favorites')) return 'favorites'
  if (p.startsWith('/about')) return 'about'
  return ''
})

function onScroll() {
  scrolled.value = window.scrollY > 12
}

onMounted(async () => {
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })
  site.value = await loadBranding()
})
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))

function go(to) {
  menuOpen.value = false
  router.push(to)
}

/** 「登录 / 注册」入口（窄屏菜单用，桌面端由落地页首屏的登录卡片承担）：
 *  在首页滚到登录卡片并聚焦用户名；其它页面回首页并定位 */
function goLogin() {
  menuOpen.value = false
  if (route.path === '/') {
    router.replace({ path: '/', hash: '#login' })
    document.getElementById('login')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    document.querySelector('#login input')?.focus({ preventScroll: true })
    return
  }
  router.push({ path: '/', hash: '#login' })
}

async function doLogout() {
  menuOpen.value = false
  await logout()
  toast('已退出登录', 'info')
}
</script>

<template>
  <header class="hdr no-print" :class="{ 'hdr-clear': clearHeader }">
    <div class="wrap hdr-inner">
      <RouterLink to="/" class="brand" @click="menuOpen = false">
        <span v-if="customLogo" class="lamp">{{ site.logo }}</span>
        <span v-else class="brand-seal" aria-hidden="true">{{ SEAL_TEXT }}</span>
        <span class="brand-text">
          <b>{{ site.site_name || '倚声 · 填词工坊' }}</b>
          <em>依谱填词 · 以韵为骨</em>
        </span>
      </RouterLink>

      <nav id="site-nav" class="nav" :class="{ open: menuOpen }">
        <a
          v-for="n in nav"
          :key="n.key"
          class="nav-item"
          :class="{ on: active === n.key }"
          :href="n.to"
          @click.prevent="go(n.to)"
        >
          {{ n.label }}
        </a>

        <!-- 窄屏菜单里补上登录态与后台入口（桌面端由右侧操作区承担） -->
        <div class="nav-mobile">
          <template v-if="isLoggedIn">
            <span class="nav-mobile-user">已登录 · {{ displayName }}</span>
            <button class="nav-mobile-btn" type="button" @click="doLogout">退出登录</button>
          </template>
          <button v-else class="nav-mobile-btn" type="button" @click="goLogin">登录 / 注册</button>
          <RouterLink class="nav-mobile-btn" to="/admin" @click="menuOpen = false">后台管理</RouterLink>
        </div>
      </nav>

      <div class="hdr-actions">
        <!-- 图标按钮必须给 aria-label：只写 title 的话，触屏上不显示、读屏也不可靠 -->
        <button
          class="icon-btn"
          :aria-label="theme === 'dark' ? '切换到浅色主题' : '切换到深色主题'"
          :title="theme === 'dark' ? '点亮青灯' : '吹熄烛火'"
          @click="toggle"
        >
          <span v-if="theme === 'dark'">🌙</span>
          <span v-else>☀️</span>
        </button>
        <RouterLink to="/admin" class="icon-btn admin-entry" aria-label="后台管理" title="后台管理">⚙</RouterLink>

        <template v-if="isLoggedIn">
          <RouterLink to="/favorites" class="hdr-user" :title="'已登录：' + displayName">{{ displayName }}</RouterLink>
          <button class="hdr-text-btn" type="button" @click="doLogout">退出</button>
        </template>

        <!-- 未登录时右上角不再单放「登录」按钮：首屏右侧就是登录卡片，
             这里的「开始填词」在未登录时会被路由守卫送回首页登录卡片 -->
        <RouterLink to="/studio" class="hdr-cta">开始填词</RouterLink>

        <button
          class="icon-btn burger"
          aria-label="打开导航菜单"
          :aria-expanded="menuOpen ? 'true' : 'false'"
          aria-controls="site-nav"
          title="菜单"
          @click="menuOpen = !menuOpen"
        >
          {{ menuOpen ? '✕' : '☰' }}
        </button>
      </div>
    </div>
  </header>
</template>

<style scoped>
.hdr {
  position: sticky;
  top: 0;
  z-index: 50;
  background: color-mix(in srgb, var(--paper) 88%, transparent);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--line);
  transition: background var(--t-theme) ease-in-out, border-color var(--t-theme) ease-in-out;
}
/* 落地页顶部：透明融入山水底图（与设计图一致的留白感） */
.hdr-clear {
  background: transparent;
  border-bottom-color: transparent;
  backdrop-filter: none;
}
.hdr-clear .nav-item:hover {
  background: color-mix(in srgb, var(--paper) 55%, transparent);
}

.hdr-inner {
  display: flex;
  align-items: center;
  gap: 18px;
  height: 66px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--ink);
  flex-shrink: 0;
}
.brand:hover {
  color: var(--ink);
}
.lamp {
  font-size: 1.4rem;
  line-height: 1;
}
/* 朱砂方印「倚」—— 与 public/favicon.svg 同一枚记号，也与落地页落款一致 */
.brand-seal {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  border-radius: 4px;
  background: linear-gradient(135deg, #d24b41, #9c2a25);
  color: #fdf6ec;
  font-family: var(--font-serif);
  font-size: 18px;
  font-weight: 700;
  line-height: 1;
  box-shadow: 0 4px 10px -5px rgba(150, 40, 40, 0.55);
}
.brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.25;
}
.brand-text b {
  font-size: 1.05rem;
  letter-spacing: 0.06em;
  font-weight: 600;
  white-space: nowrap;
}
.brand-text em {
  font-style: normal;
  font-size: var(--fs-xs);
  color: var(--ink-3);
  letter-spacing: 0.14em;
}

.nav {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex: 1;
  min-width: 0;
}
.nav-item {
  position: relative;
  padding: 6px 14px;
  color: var(--ink-2);
  font-size: 0.96rem;
  letter-spacing: 0.1em;
  border-radius: var(--r);
  white-space: nowrap;
  transition: color var(--t-fast), background var(--t-fast);
}
.nav-item:hover {
  color: var(--ink);
  background: var(--paper-3);
}
.nav-item.on {
  color: var(--ink);
  font-weight: 600;
}
.nav-item.on::after {
  content: '';
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: 0;
  height: 2px;
  background: var(--cinnabar);
  border-radius: 2px;
}

.nav-mobile {
  display: none;
}

.hdr-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: 1px solid transparent;
  border-radius: var(--r);
  background: transparent;
  color: var(--ink-3);
  cursor: pointer;
  font-size: 1rem;
  transition: all var(--t-fast);
}
.icon-btn:hover {
  background: color-mix(in srgb, var(--paper-3) 80%, transparent);
  border-color: var(--line);
  color: var(--ink);
}
.hdr-clear .icon-btn:hover {
  background: color-mix(in srgb, var(--paper) 70%, transparent);
}

/* 退出：纯文字，低干扰；主行动交给右侧朱砂药丸 */
.hdr-text-btn {
  padding: 6px 10px;
  border: 0;
  border-radius: var(--r);
  background: transparent;
  color: var(--ink-2);
  font-size: 0.93rem;
  letter-spacing: 0.08em;
  white-space: nowrap;
  cursor: pointer;
  transition: color var(--t-fast), background var(--t-fast);
}
.hdr-text-btn:hover {
  color: var(--cinnabar);
  background: color-mix(in srgb, var(--cinnabar) 7%, transparent);
}
.hdr-user {
  max-width: 7.5em;
  padding: 5px 8px;
  border-radius: var(--r);
  color: var(--ink);
  font-size: 0.9rem;
  letter-spacing: 0.04em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: color var(--t-fast), background var(--t-fast);
}
.hdr-user:hover {
  color: var(--cinnabar);
  background: color-mix(in srgb, var(--cinnabar) 7%, transparent);
}

/* 开始填词：朱砂药丸，与设计图右上角一致 */
.hdr-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 36px;
  padding: 0 20px;
  margin-left: 4px;
  border-radius: var(--r-pill);
  background: var(--cinnabar-solid);
  color: #fff;
  font-size: 0.9rem;
  font-weight: 500;
  letter-spacing: 0.08em;
  white-space: nowrap;
  box-shadow: 0 1px 2px rgba(150, 40, 40, 0.24), 0 10px 20px -10px rgba(150, 40, 40, 0.62);
  transition: transform var(--t-fast) var(--ease-ink), box-shadow var(--t-fast), filter var(--t-fast);
}
.hdr-cta:hover {
  color: #fff;
  transform: translateY(-1px);
  filter: brightness(1.05);
  box-shadow: 0 2px 6px rgba(150, 40, 40, 0.26), 0 14px 26px -12px rgba(150, 40, 40, 0.7);
}

.burger {
  display: none;
}

@media (max-width: 960px) {
  .nav-item {
    padding: 6px 10px;
    letter-spacing: 0.06em;
  }
}
@media (max-width: 860px) {
  .hdr-inner {
    gap: 10px;
  }
  .nav {
    position: absolute;
    top: 66px;
    left: 0;
    right: 0;
    flex-direction: column;
    align-items: stretch;
    justify-content: flex-start;
    gap: 0;
    background: var(--paper-2);
    border-bottom: 1px solid var(--line);
    box-shadow: var(--shadow-3);
    max-height: 0;
    overflow: hidden;
    transition: max-height var(--t) var(--ease-ink);
  }
  .nav.open {
    max-height: 520px;
    overflow-y: auto;
  }
  .nav-item {
    padding: 13px 20px;
    border-radius: 0;
    border-bottom: 1px solid var(--line);
  }
  .nav-item:hover,
  .hdr-clear .nav-item:hover {
    background: color-mix(in srgb, var(--paper-3) 70%, transparent);
  }
  .nav-item.on::after {
    left: 0;
    right: auto;
    top: 13px;
    bottom: 13px;
    width: 3px;
    height: auto;
  }
  .nav-mobile {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 10px 16px 14px;
  }
  .nav-mobile-user {
    padding: 6px 4px;
    font-size: var(--fs-sm);
    color: var(--ink-2);
  }
  .nav-mobile-btn {
    padding: 9px 4px;
    border: 0;
    background: transparent;
    color: var(--ink-2);
    font-size: var(--fs-base);
    letter-spacing: 0.06em;
    text-align: left;
    cursor: pointer;
  }
  .nav-mobile-btn:hover {
    color: var(--cinnabar);
  }
  .admin-entry,
  .hdr-user,
  .hdr-text-btn {
    display: none;
  }
  .burger {
    display: inline-flex;
  }
  .brand-text b {
    font-size: 0.98rem;
    letter-spacing: 0.03em;
  }
  .brand-text em {
    display: none;
  }
  .brand-seal {
    width: 29px;
    height: 29px;
    font-size: 16px;
  }
  .hdr-cta {
    height: 34px;
    padding: 0 14px;
    font-size: 0.84rem;
    margin-left: 0;
  }
  .icon-btn {
    width: 32px;
    height: 32px;
  }
}
@media (max-width: 400px) {
  .hdr-inner {
    padding: 0 12px;
  }
  .brand {
    gap: 7px;
  }
  .brand-text b {
    font-size: 0.92rem;
  }
}
@media (prefers-reduced-motion: reduce) {
  .hdr-cta,
  .nav,
  .nav-item,
  .icon-btn {
    transition: none;
  }
}
</style>
