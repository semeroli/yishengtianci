<script setup>
/**
 * 落地页首屏登录 / 注册卡片
 * ─────────────────────────────────────────────────────────────
 * 样式按设计图还原：纸感卡片 + 右上角朱砂角标 + 印章品牌行 +
 * 分隔线朱砂菱形 + 带图标的输入框 + 朱砂渐变主按钮。
 * 登录成功后进入填词工作台；已登录时卡片直接显示欢迎态。
 *
 * 动效（详见样式区）：
 *   落纸成笺（卡片入场）→ 朱砂落印（印章 + 印晕）→ 题字浮现（品牌行）
 *   → 栏线生长 / 菱形旋入 → 输入框错峰上浮 → 聚焦墨线展开
 *   → 按钮流光 / 按压回弹 → 错误提示轻抖 → 登录成功勾选 + 朱砂光环。
 * 系统开启「减少动态效果」时改用轻量版：去掉模糊、旋转、抖动与快速扫光，
 * 保留看得见的上浮、落印、错峰显影与菱形呼吸；入场动画只播一次，
 * 登录 / 注册切换时只保留轻量的面板淡入，不重新拖慢操作。
 */
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useMember } from '../stores/member.js'
import { toast } from '../stores/ui.js'

const route = useRoute()
const router = useRouter()
const { isLoggedIn, displayName, login, register, logout } = useMember()

const mode = ref('login')
const username = ref('')
const password = ref('')
const confirm = ref('')
const showPwd = ref(false)
const showConfirm = ref(false)
const busy = ref(false)
const ok = ref(false)
const err = ref('')
const errSeq = ref(0)
const ready = ref(false)
const userInput = ref(null)
let readyTimer = 0

const USERNAME_RE = /^[\u4e00-\u9fa5A-Za-z0-9_]{2,16}$/

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms))

function focusUser() {
  nextTick(() => userInput.value?.focus())
}

/** 报错统一入口：每次报错都换 key，让抖动动画能重复触发 */
function fail(msg) {
  err.value = msg
  errSeq.value++
}

function switchMode() {
  if (busy.value) return
  mode.value = mode.value === 'login' ? 'register' : 'login'
  err.value = ''
  password.value = ''
  confirm.value = ''
  showPwd.value = false
  showConfirm.value = false
  focusUser()
}

async function submit() {
  if (busy.value || ok.value) return
  err.value = ''
  const u = username.value.trim()
  const p = password.value
  if (!u) {
    fail('请输入用户名')
    focusUser()
    return
  }
  if (mode.value === 'register' && !USERNAME_RE.test(u)) {
    fail('用户名需为 2–16 位中文、字母、数字或下划线')
    focusUser()
    return
  }
  if (!p) {
    fail('请输入密码')
    return
  }
  if (mode.value === 'register') {
    if (p.length < 6) {
      fail('密码至少 6 位')
      return
    }
    if (p !== confirm.value) {
      fail('两次输入的密码不一致')
      return
    }
  }

  busy.value = true
  try {
    if (mode.value === 'login') {
      await login(u, p)
      toast(`欢迎回来，${displayName.value}`, 'success')
    } else {
      await register({ username: u, password: p, confirmPassword: confirm.value })
      toast('注册成功，已为你登录', 'success')
    }
    password.value = ''
    confirm.value = ''
    // 先让卡片播完「成功」动效（勾选 + 朱砂光环），再进入工作台
    ok.value = true
    await wait(prefersReducedMotion() ? 0 : 460)
    router.push('/studio')
  } catch (e) {
    fail(e?.message || (mode.value === 'login' ? '登录失败，请稍后重试' : '注册失败，请稍后重试'))
    password.value = ''
    confirm.value = ''
  } finally {
    if (!ok.value) busy.value = false
  }
}

async function doLogout() {
  if (busy.value) return
  await logout()
  toast('已退出登录', 'info')
  err.value = ''
}

function backHome() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

// 未登录访问 /studio、点「开始填词」或窄屏菜单「登录 / 注册」都会落到 /#login：
// 把登录卡片滚到视口中间，并把焦点落到用户名输入框。
function revealLogin() {
  if (isLoggedIn.value) return
  nextTick(() => {
    document.getElementById('login')?.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'center'
    })
    focusUser()
  })
}

watch(
  () => route.hash,
  (h) => {
    if (h === '#login') revealLogin()
  }
)
onMounted(() => {
  if (route.hash === '#login') revealLogin()
  // 入场动效只播一次：播完后给卡片加上 is-ready，后续切模式不再重放整串入场动画
  if (prefersReducedMotion()) ready.value = true
  else readyTimer = window.setTimeout(() => (ready.value = true), 1500)
})
onBeforeUnmount(() => window.clearTimeout(readyTimer))
</script>

<template>
  <div class="auth-card" :class="{ 'is-ok': ok, 'is-ready': ready }">
    <span class="auth-corner" aria-hidden="true"></span>

    <div class="auth-brand">
      <span class="auth-seal" aria-hidden="true">倚</span>
      <span class="auth-brand-txt">
        <b>倚声</b>
        <em>填词工坊</em>
      </span>
    </div>

    <!-- 登录成功的一瞬（ok）仍保留表单，让按钮上的勾选与「登录成功」播完再跳转 -->
    <template v-if="!isLoggedIn || ok">
      <div :key="mode" class="auth-pane">
        <h2 class="auth-title">{{ mode === 'login' ? '登录倚声' : '注册倚声' }}</h2>
        <p class="auth-sub">{{ mode === 'login' ? '欢迎回来 · 继续你的词笺' : '取一个名字 · 开始你的词笺' }}</p>
        <div class="auth-rule" aria-hidden="true"><i></i></div>

        <form class="auth-form" novalidate @submit.prevent="submit">
          <label class="auth-field" style="--d: 0.4s">
            <span class="auth-ico" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="8.2" r="3.6" />
                <path d="M4.8 19.6c.6-3.5 3.5-5.6 7.2-5.6s6.6 2.1 7.2 5.6" />
              </svg>
            </span>
            <input
              ref="userInput"
              v-model="username"
              type="text"
              name="username"
              autocomplete="username"
              placeholder="请输入用户名"
              maxlength="16"
              aria-label="用户名"
            />
          </label>

          <label class="auth-field" style="--d: 0.48s">
            <span class="auth-ico" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                <rect x="5" y="10.4" width="14" height="9.6" rx="2" />
                <path d="M8.2 10.4V7.9a3.8 3.8 0 017.6 0v2.5" />
                <circle cx="12" cy="15.2" r="1.2" fill="currentColor" stroke="none" />
              </svg>
            </span>
            <input
              v-model="password"
              :type="showPwd ? 'text' : 'password'"
              name="password"
              :autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
              placeholder="请输入密码"
              maxlength="64"
              aria-label="密码"
            />
            <button
              type="button"
              class="auth-eye"
              :class="{ on: showPwd }"
              :aria-label="showPwd ? '隐藏密码' : '显示密码'"
              :title="showPwd ? '隐藏密码' : '显示密码'"
              @click="showPwd = !showPwd"
            >
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                <path d="M2.6 12S6 5.9 12 5.9 21.4 12 21.4 12 18 18.1 12 18.1 2.6 12 2.6 12z" />
                <circle cx="12" cy="12" r="2.7" />
                <path v-if="showPwd" d="M4.5 4.5l15 15" />
              </svg>
            </button>
          </label>

          <label v-if="mode === 'register'" class="auth-field" style="--d: 0.56s">
            <span class="auth-ico" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                <rect x="5" y="10.4" width="14" height="9.6" rx="2" />
                <path d="M8.2 10.4V7.9a3.8 3.8 0 017.6 0v2.5" />
                <path d="M9.6 15.2l1.7 1.7 3.3-3.4" />
              </svg>
            </span>
            <input
              v-model="confirm"
              :type="showConfirm ? 'text' : 'password'"
              name="confirm-password"
              autocomplete="new-password"
              placeholder="请再次输入密码"
              maxlength="64"
              aria-label="确认密码"
            />
            <button
              type="button"
              class="auth-eye"
              :class="{ on: showConfirm }"
              :aria-label="showConfirm ? '隐藏密码' : '显示密码'"
              :title="showConfirm ? '隐藏密码' : '显示密码'"
              @click="showConfirm = !showConfirm"
            >
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                <path d="M2.6 12S6 5.9 12 5.9 21.4 12 21.4 12 18 18.1 12 18.1 2.6 12 2.6 12z" />
                <circle cx="12" cy="12" r="2.7" />
                <path v-if="showConfirm" d="M4.5 4.5l15 15" />
              </svg>
            </button>
          </label>

          <p v-if="err" :key="errSeq" class="auth-err" role="alert">{{ err }}</p>

          <button class="auth-submit" :class="{ 'is-busy': busy && !ok }" type="submit" :disabled="busy">
            <span v-if="busy && !ok" class="auth-spin" aria-hidden="true"></span>
            <svg
              v-if="ok"
              class="auth-tick"
              viewBox="0 0 24 24"
              width="16"
              height="16"
              fill="none"
              stroke="currentColor"
              stroke-width="2.4"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M4.5 12.6l4.6 4.6L19.5 6.8" />
            </svg>
            <span class="auth-submit-txt">{{
              ok
                ? (mode === 'login' ? '登录成功' : '注册成功')
                : busy
                  ? (mode === 'login' ? '登录中…' : '注册中…')
                  : (mode === 'login' ? '登录' : '注册并登录')
            }}</span>
          </button>
        </form>

        <p class="auth-switch">
          {{ mode === 'login' ? '还没有账号？' : '已有账号？' }}
          <button type="button" @click="switchMode">{{ mode === 'login' ? '立即注册' : '直接登录' }}</button>
        </p>
      </div>
    </template>

    <template v-else>
      <div key="welcome" class="auth-pane">
        <h2 class="auth-title">欢迎回来</h2>
        <p class="auth-sub">{{ displayName }} · 继续你的词笺</p>
        <div class="auth-rule" aria-hidden="true"><i></i></div>

        <RouterLink to="/studio" class="auth-submit auth-go">进入填词工作台</RouterLink>
        <button type="button" class="auth-switch auth-out" @click="doLogout">退出登录</button>
      </div>
    </template>

    <button type="button" class="auth-back" @click="backHome">
      <span aria-hidden="true">←</span> 返回首页
    </button>
  </div>
</template>

<style scoped>
/* ═════════════════════════════════════════════════════════
   登录卡片 —— 尺寸与间距按设计图还原（宽约 380–392px）
   颜色走 tokens，深浅主题自动跟随
   ═════════════════════════════════════════════════════════ */
.auth-card {
  --auth-ease: cubic-bezier(0.22, 1, 0.36, 1);
  --auth-spring: cubic-bezier(0.34, 1.42, 0.5, 1);
  position: relative;
  isolation: isolate;
  width: 100%;
  /* 被 /#login 定位时给吸顶导航留出位置（路由滚动与 scrollIntoView 都会留白） */
  scroll-margin-top: 92px;
  padding: 30px 32px 24px;
  background: color-mix(in srgb, var(--paper-2) 94%, #fff);
  border: 1px solid color-mix(in srgb, var(--line-strong) 72%, transparent);
  border-radius: 12px;
  box-shadow:
    0 1px 2px rgba(60, 46, 28, 0.05),
    0 26px 60px -30px rgba(60, 46, 28, 0.42),
    0 10px 24px -18px rgba(60, 46, 28, 0.22);
  animation: authCardIn 800ms var(--auth-ease) 120ms both;
  transition: border-color 420ms ease, box-shadow 420ms ease;
}
/* 纸面上缓缓明灭的两团柔光：右上朱砂、左下墨色，给静止的卡片一点呼吸 */
.auth-card::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  pointer-events: none;
  background:
    radial-gradient(120% 85% at 92% -8%, color-mix(in srgb, var(--cinnabar) 13%, transparent), transparent 58%),
    radial-gradient(90% 70% at 4% 106%, color-mix(in srgb, var(--ink-4) 18%, transparent), transparent 60%);
  animation: authGlow 7.5s ease-in-out infinite alternate;
}
/* 登录成功时从卡片边缘晕开的一圈朱砂光环 */
.auth-card::after {
  content: '';
  position: absolute;
  inset: -2px;
  border-radius: 14px;
  border: 2px solid var(--cinnabar);
  opacity: 0;
  pointer-events: none;
}
.auth-card.is-ok {
  border-color: color-mix(in srgb, var(--cinnabar) 55%, transparent);
  box-shadow:
    0 0 0 4px color-mix(in srgb, var(--cinnabar) 12%, transparent),
    0 26px 60px -30px color-mix(in srgb, var(--cinnabar) 48%, transparent);
}
.auth-card.is-ok::after {
  animation: authOkRing 620ms ease-out both;
}
[data-theme='dark'] .auth-card {
  background: var(--paper-2);
  border-color: var(--line-strong);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.45), 0 28px 64px -30px rgba(0, 0, 0, 0.8);
}
@keyframes authCardIn {
  0% {
    opacity: 0;
    transform: translateY(26px) scale(0.965);
    filter: blur(6px);
  }
  60% {
    opacity: 1;
    filter: blur(0);
  }
  100% {
    opacity: 1;
    transform: none;
    filter: blur(0);
  }
}
@keyframes authGlow {
  from {
    opacity: 0.5;
  }
  to {
    opacity: 1;
  }
}
@keyframes authOkRing {
  0% {
    opacity: 0.85;
    transform: scale(0.985);
  }
  100% {
    opacity: 0;
    transform: scale(1.045);
  }
}

/* 右上角朱砂角标：设计图里的一笔「栏线」，入场时从角上点出 */
.auth-corner {
  position: absolute;
  top: 12px;
  right: 12px;
  width: 22px;
  height: 22px;
  border-top: 2px solid color-mix(in srgb, var(--cinnabar) 82%, transparent);
  border-right: 2px solid color-mix(in srgb, var(--cinnabar) 82%, transparent);
  border-top-right-radius: 3px;
  transform-origin: top right;
  pointer-events: none;
  animation: authCorner 520ms var(--auth-ease) 460ms both;
}
@keyframes authCorner {
  from {
    opacity: 0;
    transform: scale(0.35);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

/* ── 品牌行：印章 + 倚声 / 填词工坊 ── */
.auth-brand {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
}
.auth-seal {
  position: relative;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  border-radius: 4px;
  background: linear-gradient(135deg, #d24b41, #a22c27);
  color: #fdf6ec;
  font-family: var(--font-serif);
  font-size: 19px;
  font-weight: 700;
  line-height: 1;
  box-shadow: 0 4px 10px -4px rgba(150, 40, 40, 0.55);
  /* 「落印」：从稍大、微斜的角度压下来，回弹坐正 */
  animation: authStamp 640ms var(--auth-spring) 340ms both;
}
/* 印泥晕开的一圈涟漪 */
.auth-seal::after {
  content: '';
  position: absolute;
  inset: -3px;
  border-radius: 6px;
  border: 1.5px solid var(--cinnabar);
  opacity: 0;
  pointer-events: none;
  animation: authSealRing 820ms ease-out 840ms both;
}
.auth-card.is-ok .auth-seal {
  animation: authSealPop 560ms var(--auth-spring) both;
}
@keyframes authStamp {
  0% {
    opacity: 0;
    transform: scale(1.9) rotate(-14deg);
    filter: blur(2px);
  }
  55% {
    opacity: 1;
    filter: blur(0);
  }
  72% {
    transform: scale(0.94) rotate(2deg);
  }
  100% {
    opacity: 1;
    transform: none;
    filter: blur(0);
  }
}
@keyframes authSealRing {
  0% {
    opacity: 0.7;
    transform: scale(0.92);
  }
  100% {
    opacity: 0;
    transform: scale(1.55);
  }
}
@keyframes authSealPop {
  0% {
    transform: scale(1);
  }
  45% {
    transform: scale(1.18) rotate(-3deg);
  }
  100% {
    transform: scale(1.06);
  }
}
.auth-brand-txt {
  display: flex;
  flex-direction: column;
  line-height: 1.15;
}
.auth-brand-txt b {
  font-family: var(--font-serif);
  font-size: 1.28rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--ink);
  animation: authInk 560ms var(--auth-ease) 400ms both;
}
.auth-brand-txt em {
  margin-top: 3px;
  font-style: normal;
  font-size: var(--fs-xs);
  letter-spacing: 0.06em;
  color: var(--ink-3);
  animation: authInk 640ms var(--auth-ease) 490ms both;
}
/* 墨迹洇开：从模糊、略微错位到清晰归位 */
@keyframes authInk {
  from {
    opacity: 0;
    transform: translateX(-7px);
    filter: blur(3px);
  }
  to {
    opacity: 1;
    transform: none;
    filter: blur(0);
  }
}

/* 登录 / 注册两个面板切换时的轻量淡入 */
.auth-pane {
  animation: authPaneIn 360ms ease both;
}
@keyframes authPaneIn {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.auth-title {
  margin: 22px 0 0;
  font-family: var(--font-serif);
  font-size: clamp(1.5rem, 2vw, 1.72rem);
  font-weight: 700;
  letter-spacing: 0.04em;
  line-height: 1.3;
  color: var(--ink);
  animation: authUp 620ms var(--auth-ease) 200ms both;
}
.auth-sub {
  margin: 6px 0 0;
  font-size: var(--fs-sm);
  color: var(--ink-2);
  letter-spacing: 0.04em;
  animation: authUp 620ms var(--auth-ease) 280ms both;
}
@keyframes authUp {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

/* 细分隔线 + 中央朱砂菱形：线从中间向两边展开，菱形旋入后微微呼吸 */
.auth-rule {
  position: relative;
  height: 1px;
  margin: 16px 0 20px;
}
.auth-rule::before {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(
    90deg,
    transparent,
    var(--line-strong) 10%,
    var(--line-strong) 90%,
    transparent
  );
  transform-origin: center;
  animation: authRule 820ms var(--auth-ease) 320ms both;
}
@keyframes authRule {
  from {
    opacity: 0;
    transform: scaleX(0.2);
  }
  to {
    opacity: 1;
    transform: scaleX(1);
  }
}
.auth-rule i {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 6px;
  height: 6px;
  transform: translate(-50%, -50%) rotate(45deg);
  background: var(--cinnabar);
  border-radius: 1px;
  animation:
    authDiamond 620ms var(--auth-spring) 520ms both,
    authBreath 3.8s ease-in-out 1.2s infinite;
}
@keyframes authDiamond {
  from {
    opacity: 0;
    transform: translate(-50%, -50%) rotate(-90deg) scale(0);
  }
  to {
    opacity: 1;
    transform: translate(-50%, -50%) rotate(45deg) scale(1);
  }
}
@keyframes authBreath {
  0%,
  100% {
    transform: translate(-50%, -50%) rotate(45deg) scale(1);
    box-shadow: 0 0 0 0 color-mix(in srgb, var(--cinnabar) 28%, transparent);
  }
  50% {
    transform: translate(-50%, -50%) rotate(45deg) scale(1.22);
    box-shadow: 0 0 0 4px color-mix(in srgb, var(--cinnabar) 0%, transparent);
  }
}

/* ── 输入框 ── */
.auth-form {
  display: flex;
  flex-direction: column;
  gap: 13px;
}
.auth-field {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 46px;
  padding: 0 13px;
  border: 1px solid color-mix(in srgb, var(--line-input) 82%, var(--paper-2));
  border-radius: 8px;
  background: color-mix(in srgb, var(--paper) 30%, var(--paper-2));
  transition:
    border-color 260ms ease,
    box-shadow 320ms ease,
    background-color 260ms ease;
  animation: authUp 600ms var(--auth-ease) var(--d, 0.4s) both;
}
/* 聚焦时从中间向两边展开的一道朱砂墨线 */
.auth-field::after {
  content: '';
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: -1px;
  height: 1.5px;
  border-radius: 2px;
  background: linear-gradient(90deg, transparent, var(--cinnabar) 16%, var(--cinnabar) 84%, transparent);
  opacity: 0;
  transform: scaleX(0);
  transform-origin: center;
  transition: transform 420ms var(--auth-ease), opacity 280ms ease;
  pointer-events: none;
}
.auth-field:focus-within {
  border-color: color-mix(in srgb, var(--cinnabar) 78%, transparent);
  background: var(--paper-2);
  box-shadow:
    0 0 0 3px color-mix(in srgb, var(--cinnabar) 13%, transparent),
    0 8px 20px -14px color-mix(in srgb, var(--cinnabar) 55%, transparent);
}
.auth-field:focus-within::after {
  transform: scaleX(1);
  opacity: 1;
}
.auth-ico {
  display: inline-flex;
  flex-shrink: 0;
  color: var(--ink-3);
  transition: color 240ms ease, transform 360ms var(--auth-spring);
}
.auth-field:focus-within .auth-ico {
  color: var(--cinnabar);
  transform: scale(1.12);
}
.auth-field input {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--ink);
  font-family: var(--font-sans);
  font-size: 0.92rem;
  letter-spacing: 0.02em;
}
.auth-field input::placeholder {
  color: var(--ink-4);
  transition: opacity 240ms ease;
}
.auth-field:focus-within input::placeholder {
  opacity: 0.72;
}
/* 浏览器自动填充时不要盖掉纸色底 */
.auth-field input:-webkit-autofill {
  -webkit-text-fill-color: var(--ink);
  transition: background-color 9999s ease-out;
}
.auth-eye {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  margin-right: -5px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ink-3);
  cursor: pointer;
  transition: color 240ms ease, background-color 240ms ease;
}
.auth-eye svg {
  transition: transform 360ms var(--auth-spring);
}
.auth-eye:hover {
  color: var(--cinnabar);
  background: color-mix(in srgb, var(--cinnabar) 8%, transparent);
}
.auth-eye.on {
  color: var(--cinnabar);
  background: color-mix(in srgb, var(--cinnabar) 8%, transparent);
}
.auth-eye.on svg {
  transform: scale(1.08) rotate(-6deg);
}
.auth-eye:active svg {
  transform: scale(0.86);
}

/* 错误提示：淡入 + 左右轻抖，每次报错重新触发 */
.auth-err {
  margin: -2px 0 0;
  padding: 7px 10px;
  border-radius: 6px;
  background: color-mix(in srgb, var(--cinnabar) 9%, transparent);
  border: 1px solid color-mix(in srgb, var(--cinnabar) 24%, transparent);
  color: var(--cinnabar);
  font-size: var(--fs-sm);
  line-height: 1.55;
  animation: authErrIn 480ms cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
}
@keyframes authErrIn {
  0% {
    opacity: 0;
    transform: translateY(-6px);
  }
  18% {
    opacity: 1;
    transform: translateX(-6px);
  }
  34% {
    transform: translateX(5px);
  }
  50% {
    transform: translateX(-4px);
  }
  66% {
    transform: translateX(3px);
  }
  82% {
    transform: translateX(-1.5px);
  }
  100% {
    opacity: 1;
    transform: none;
  }
}

/* ── 主按钮 ── */
.auth-submit {
  position: relative;
  overflow: hidden;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  height: 46px;
  margin-top: 4px;
  border: 0;
  border-radius: 8px;
  background: linear-gradient(180deg, color-mix(in srgb, var(--cinnabar-solid) 86%, #fff), var(--cinnabar-solid));
  color: #fff;
  font-family: var(--font-serif);
  font-size: 1.02rem;
  font-weight: 600;
  letter-spacing: 0.34em;
  text-indent: 0.34em;
  text-decoration: none;
  cursor: pointer;
  box-shadow:
    0 1px 2px rgba(130, 30, 30, 0.28),
    0 12px 24px -12px rgba(160, 45, 40, 0.65);
  transition: transform 320ms var(--auth-ease), box-shadow 320ms ease, filter 240ms ease;
  animation: authUp 600ms var(--auth-ease) 0.64s both;
}
/* 悬停时掠过按钮的一道光；提交中变成循环流光，表示正在处理 */
.auth-submit::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 55%;
  background: linear-gradient(100deg, transparent 10%, rgba(255, 255, 255, 0.32) 50%, transparent 90%);
  transform: translateX(-180%) skewX(-18deg);
  transition: transform 760ms var(--auth-ease);
  pointer-events: none;
}
.auth-submit:hover:not(:disabled)::before {
  transform: translateX(320%) skewX(-18deg);
}
.auth-submit.is-busy::before {
  width: 42%;
  transition: none;
  animation: authSheen 1.25s linear infinite;
}
@keyframes authSheen {
  0% {
    transform: translateX(-180%) skewX(-18deg);
  }
  100% {
    transform: translateX(360%) skewX(-18deg);
  }
}
.auth-submit-txt {
  position: relative;
  z-index: 1;
}
.auth-submit:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.05);
  box-shadow:
    0 2px 5px rgba(130, 30, 30, 0.3),
    0 18px 30px -12px rgba(160, 45, 40, 0.7);
}
.auth-submit:active:not(:disabled) {
  transform: translateY(0) scale(0.985);
  transition-duration: 120ms;
}
.auth-submit:disabled {
  opacity: 0.78;
  cursor: default;
}
.auth-card.is-ok .auth-submit {
  background: linear-gradient(180deg, color-mix(in srgb, var(--cinnabar-solid) 82%, #fff), var(--cinnabar-solid));
  box-shadow:
    0 0 0 3px color-mix(in srgb, var(--cinnabar) 16%, transparent),
    0 16px 28px -12px rgba(160, 45, 40, 0.7);
}
.auth-submit:focus-visible,
.auth-switch button:focus-visible,
.auth-back:focus-visible,
.auth-eye:focus-visible {
  outline: 2px solid var(--cinnabar);
  outline-offset: 2px;
}
.auth-go {
  margin-top: 0;
  letter-spacing: 0.1em;
  text-indent: 0.1em;
}
.auth-spin {
  position: relative;
  z-index: 1;
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #fff;
  border-radius: 50%;
  animation: authSpin 0.7s linear infinite;
}
@keyframes authSpin {
  to {
    transform: rotate(360deg);
  }
}
/* 成功勾选：从按钮里弹出来 */
.auth-tick {
  position: relative;
  z-index: 1;
  flex-shrink: 0;
  animation: authTick 380ms var(--auth-spring) both;
}
@keyframes authTick {
  from {
    opacity: 0;
    transform: scale(0.3) rotate(-16deg);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

/* ── 底部：注册引导 / 返回首页 ── */
.auth-switch {
  margin: 16px 0 0;
  text-align: center;
  font-size: var(--fs-sm);
  color: var(--ink-2);
  animation: authUp 600ms var(--auth-ease) 0.72s both;
}
.auth-switch button {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--cinnabar);
  font-size: inherit;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
  transition: filter 200ms ease, text-underline-offset 240ms var(--auth-ease);
}
.auth-switch button:hover {
  filter: brightness(1.08);
  text-underline-offset: 5px;
}
.auth-out {
  display: block;
  width: 100%;
  margin-top: 14px;
  padding: 4px 0;
  border: 0;
  background: transparent;
  color: var(--cinnabar);
  font-size: var(--fs-sm);
  letter-spacing: 0.04em;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}
.auth-out:hover {
  filter: brightness(1.08);
}
.auth-back {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  margin: 12px auto 0;
  padding: 4px 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ink-3);
  font-size: var(--fs-sm);
  letter-spacing: 0.08em;
  cursor: pointer;
  transition: color 220ms ease;
  animation: authUp 600ms var(--auth-ease) 0.8s both;
}
.auth-back span {
  transition: transform 280ms var(--auth-ease);
}
.auth-back:hover {
  color: var(--cinnabar);
}
.auth-back:hover span {
  transform: translateX(-3px);
}

/* 入场动画只播一次：卡片就绪后，登录 / 注册切换不再重放整串延迟动画。
   只约束「正常动效」环境；系统开启「减少动态效果」时走下面那套轻量动效。 */
@media (prefers-reduced-motion: no-preference) {
  .auth-card.is-ready .auth-title,
  .auth-card.is-ready .auth-sub,
  .auth-card.is-ready .auth-rule::before,
  .auth-card.is-ready .auth-field,
  .auth-card.is-ready .auth-submit,
  .auth-card.is-ready .auth-switch {
    animation: none;
  }
}

/* 轻量动效（减少动态效果时使用）：去掉模糊、旋转、抖动与快速循环，
   但保留看得见的「上浮 + 放大落印 + 错峰显影 + 菱形呼吸」，
   避免系统关闭了动画效果后整张卡片变成静态图片。 */
@keyframes authCardInLite {
  0% {
    opacity: 0;
    transform: translateY(18px) scale(0.97);
  }
  100% {
    opacity: 1;
    transform: none;
  }
}
@keyframes authStampLite {
  0% {
    opacity: 0;
    transform: scale(1.55);
  }
  60% {
    opacity: 1;
    transform: scale(0.94);
  }
  100% {
    opacity: 1;
    transform: scale(1);
  }
}
@keyframes authDiamondLite {
  from {
    opacity: 0;
    transform: translate(-50%, -50%) rotate(45deg) scale(0);
  }
  to {
    opacity: 1;
    transform: translate(-50%, -50%) rotate(45deg) scale(1);
  }
}
@keyframes authFadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

/* ⚠️ 这一段的 animation 声明必须带 !important：
 *   main.css 有一条全局的 reduce 规则（`* { animation-duration: .01ms !important;
 *   animation-iteration-count: 1 !important }`），普通声明会被它压成 0.01ms，
 *   表现就是「reduce 环境下登录卡片一点动效都看不到」。加 !important 后
 *   类选择器优先级高于 `*`，这里列出的轻量动效才会真正跑起来。
 */
@media (prefers-reduced-motion: reduce) {
  .auth-card {
    animation: authCardInLite 680ms var(--auth-ease) 80ms both !important;
  }
  .auth-card::before {
    animation: authGlow 9s ease-in-out infinite alternate !important;
  }
  .auth-corner {
    animation: authCorner 480ms var(--auth-ease) 360ms both !important;
  }
  .auth-seal {
    animation: authStampLite 560ms var(--auth-ease) 280ms both !important;
  }
  .auth-seal::after {
    animation: authSealRing 820ms ease-out 820ms both !important;
  }
  .auth-card.is-ok .auth-seal {
    animation: authSealPop 560ms var(--auth-ease) both !important;
  }
  .auth-card.is-ok::after {
    animation: authOkRing 620ms ease-out both !important;
  }
  .auth-brand-txt b {
    animation: authUp 480ms var(--auth-ease) 340ms both !important;
  }
  .auth-brand-txt em {
    animation: authUp 480ms var(--auth-ease) 400ms both !important;
  }
  .auth-pane {
    animation: authPaneIn 300ms ease both !important;
  }
  .auth-title {
    animation: authUp 520ms var(--auth-ease) 180ms both !important;
  }
  .auth-sub {
    animation: authUp 520ms var(--auth-ease) 240ms both !important;
  }
  .auth-rule::before {
    animation: authRule 640ms var(--auth-ease) 260ms both !important;
  }
  .auth-rule i {
    animation:
      authDiamondLite 460ms var(--auth-ease) 380ms both,
      authBreath 4.4s ease-in-out 1.1s infinite !important;
  }
  .auth-field {
    animation: authUp 520ms var(--auth-ease) var(--d, 0.4s) both !important;
  }
  .auth-submit {
    animation: authUp 520ms var(--auth-ease) 0.62s both !important;
  }
  .auth-switch {
    animation: authUp 500ms var(--auth-ease) 0.7s both !important;
  }
  .auth-back {
    animation: authUp 500ms var(--auth-ease) 0.78s both !important;
  }
  .auth-err {
    animation: authFadeIn 240ms ease both !important;
  }
  .auth-tick {
    animation: authTick 340ms var(--auth-ease) both !important;
  }
  .auth-spin {
    animation: authSpin 1.2s linear infinite !important;
  }
  .auth-submit.is-busy::before {
    animation-duration: 1.8s !important;
  }
}
</style>
