<script setup>
/**
 * 首屏写实水墨动态背景（视频层）
 * ─────────────────────────────────────────────────────────────
 * 底图 hero-ink.jpg 是静止的水墨山水；这里在它上面叠一段由同一张底图
 * 生成的 10 秒写实动态影像（public/media/hero-ink-loop.mp4，1280×720）：
 * 山脚云雾流动、水面涟漪与波光、乌篷小舟轻晃、芦苇随风摆动、
 * 红枫落叶打着旋儿飘下、两只墨鸟缓缓滑翔。视频首帧与底图构图对齐
 * （见 .lp-hero-art 的 left bottom 定位），所以可以直接叠在底图上：
 *
 *   · 默认先显示静态底图；视频能播时淡入；
 *   · 片尾前 1s 淡出回静态底图，循环回到开头再淡入，掩盖首尾帧差异；
 *   · 滚出视口自动暂停，回到视口再播，不白耗性能与电量；
 *   · prefers-reduced-motion 或省流量模式下不加载视频，只留静态水墨底图。
 *
 * 视频 src 在 onMounted 里才赋值（模板里不写 <source>）：预渲染出的静态 HTML
 * 与客户端首次渲染完全一致，不会出现水合不匹配；减少动态效果的用户也不会
 * 因为静态 HTML 里带着视频而先下载/播放一下。
 *
 * 深色主题下无需单独处理：视频在 .lp-hero-art 内部，随统一滤镜一起反相成夜山。
 */
import { onBeforeUnmount, onMounted, ref } from 'vue'

const VIDEO_SRC = '/media/hero-ink-loop.mp4'

const videoEl = ref(null)
const ready = ref(false)
const fading = ref(false)
let observer = null

const prefersReduced = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const prefersSaveData = () =>
  typeof navigator !== 'undefined' && !!navigator.connection?.saveData

function tryPlay() {
  const v = videoEl.value
  if (!v || !v.src) return
  const p = v.play?.()
  if (p && p.catch) p.catch(() => {})
}

/** 片尾前 1s 开始淡出到静态底图；循环回开头后 timeupdate 会把 fading 置回 false */
function syncFade() {
  const v = videoEl.value
  if (!v) return
  const d = v.duration
  if (!d || Number.isNaN(d)) return
  fading.value = d - v.currentTime < 1.0
}

function onPlaying() {
  ready.value = true
  fading.value = false
}

/** 浏览器拦截自动播放（如省电模式）时，首次交互再尝试播一次 */
function onFirstPointer() {
  if (videoEl.value?.paused) tryPlay()
  document.removeEventListener('pointerdown', onFirstPointer)
}

onMounted(() => {
  // 减少动态效果 / 省流量：不给视频赋 src，直接看静态水墨底图
  if (prefersReduced() || prefersSaveData()) return
  const v = videoEl.value
  if (!v) return
  v.src = VIDEO_SRC
  v.load()
  tryPlay()
  if (v.paused) document.addEventListener('pointerdown', onFirstPointer, { passive: true })
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(
      (entries) => {
        const e = entries[0]
        if (!e) return
        if (e.isIntersecting) tryPlay()
        else videoEl.value?.pause()
      },
      { threshold: 0.05 }
    )
    observer.observe(v)
  }
})

onBeforeUnmount(() => {
  observer?.disconnect()
  document.removeEventListener('pointerdown', onFirstPointer)
})
</script>

<template>
  <video
    ref="videoEl"
    class="hero-video"
    :class="{ 'is-ready': ready, 'is-fading': fading }"
    autoplay
    muted
    loop
    playsinline
    preload="none"
    tabindex="-1"
    aria-hidden="true"
    disablepictureinpicture
    @playing="onPlaying"
    @timeupdate="syncFade"
    @loadeddata="syncFade"
  ></video>
</template>

<style scoped>
/* 与 .lp-hero-art 的底图同尺寸、同锚点（左下对齐、高度占满），
   首帧 16:9 与底图 2400×1371 居中对齐，叠上去看不出接缝 */
.hero-video {
  position: absolute;
  left: 0;
  bottom: 0;
  height: 100%;
  width: auto;
  max-width: none;
  display: block;
  object-fit: cover;
  pointer-events: none;
  user-select: none;
  opacity: 0;
  transition: opacity 0.9s ease;
  will-change: opacity;
  background: transparent;
}
.hero-video.is-ready {
  opacity: 1;
}
/* 片尾淡出到静态底图，循环回开头再淡入（首帧 ≈ 底图，看不出跳变） */
.hero-video.is-ready.is-fading {
  opacity: 0;
  transition: opacity 0.75s ease;
}
</style>
