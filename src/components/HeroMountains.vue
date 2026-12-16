<script setup>
/**
 * 顶部横幅：写实水墨远山画卷 + 孤舟渔翁
 * ─────────────────────────────────────────────────────────────
 * 与旧版（纯 SVG 折线山形）的区别：山体换成 AI 生成的写实水墨横卷
 * （src/assets/mountains-light.jpg，2016×864，90KB），动画仍在
 * 前端做，不引入视频资源：
 *
 *   ① 画卷缓移 —— 60s 慢速平移 + 轻微缩放呼吸（Ken Burns），
 *      配合 multiply 混合模式，画的米白底会溶进站内纸色；
 *   ② 雾带流动 —— 两层模糊的纸色横带反向漂移，山谷间的雾「活」起来；
 *   ③ 孤舟漂移 —— 保留旧版的 SVG 小舟与水纹，作为点景叠在画卷上。
 *
 * prefers-reduced-motion 下全部静止，只留静态画面。
 * 支持 scrollY 传入做缓慢视差（与旧版一致）。
 */
import paintingUrl from '../assets/mountains-light.jpg'

const props = defineProps({
  height: { type: Number, default: 260 },
  parallax: { type: Number, default: 0 }
})
</script>

<template>
  <div class="hero" :style="{ '--hero-h': props.height + 'px' }" aria-hidden="true">
    <div class="hero-inner" :style="{ transform: `translateY(${props.parallax}px)` }">
      <!-- ① 写实水墨横卷：multiply 让画纸底色溶进站内纸色 -->
      <div class="hero-painting-wrap">
        <img :src="paintingUrl" alt="" class="hero-painting" draggable="false" />
      </div>

      <!-- ② 雾带：纸色柔焦横带，反向慢漂 -->
      <div class="hero-mist hero-mist-a"></div>
      <div class="hero-mist hero-mist-b"></div>

      <!-- ③ 孤舟渔翁：一笔船身，两笔人形，一竿一笠 -->
      <svg viewBox="0 0 1200 320" preserveAspectRatio="xMidYMax slice" class="hero-boat-layer">
        <g class="boat">
          <path
            d="M556 288 C566 296 596 296 606 288 L600 284 L562 284 Z"
            fill="var(--ink-2)"
            opacity="0.85"
          />
          <path d="M574 284 l4 -7 l9 0 l4 7 z" fill="var(--ink)" opacity="0.8" />
          <path d="M581 277 l0 7" stroke="var(--ink)" stroke-width="1.4" opacity="0.8" />
          <path d="M582 276 L600 258" stroke="var(--ink)" stroke-width="0.9" opacity="0.65" />
          <path d="M552 292 C566 296 598 296 610 292" stroke="var(--ink-3)" stroke-width="0.7" fill="none" opacity="0.5" />
        </g>
      </svg>
    </div>
    <div class="hero-fade"></div>
  </div>
</template>

<style scoped>
.hero {
  position: relative;
  width: 100%;
  /* 高度走自定义属性：桌面端保持传入值，移动端由媒体查询接管。
     ⚠️ 不能把 height 直接写成内联 style —— 内联优先级高于 scoped 样式表，
     那样移动端的覆盖规则会失效。 */
  height: var(--hero-h, 260px);
  overflow: hidden;
  pointer-events: none;
  /* 入场：水墨晕染扩散 */
  animation: inkSpread 1100ms var(--ease-ink) both;
}
.hero-inner {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

/* ① 画卷：object-position 压住山体所在的下半部，慢速 Ken Burns */
.hero-painting-wrap {
  position: absolute;
  inset: 0;
  overflow: hidden;
}
.hero-painting {
  width: 118%;
  height: 118%;
  left: -9%;
  top: -14%;
  object-fit: cover;
  object-position: center 72%;
  display: block;
  mix-blend-mode: multiply; /* 画的米白底 × 站内纸色 → 无缝融合 */
  opacity: 0.9;
  animation: scrollDrift 64s ease-in-out infinite alternate;
  will-change: transform;
}
@keyframes scrollDrift {
  from {
    transform: translate3d(-1.2%, 0, 0) scale(1);
  }
  to {
    transform: translate3d(1.2%, -1%, 0) scale(1.035);
  }
}

/* ② 雾带：两层纸色柔焦，反向漂移出「云在走」的感觉 */
.hero-mist {
  position: absolute;
  left: -20%;
  width: 140%;
  height: 34%;
  pointer-events: none;
  filter: blur(18px);
}
.hero-mist-a {
  bottom: 8%;
  background: radial-gradient(58% 100% at 30% 60%, var(--paper) 0%, transparent 70%);
  opacity: 0.75;
  animation: mistA 38s ease-in-out infinite alternate;
}
.hero-mist-b {
  bottom: 0;
  height: 30%;
  background: radial-gradient(52% 100% at 74% 55%, var(--paper) 0%, transparent 68%);
  opacity: 0.6;
  animation: mistB 46s ease-in-out infinite alternate;
}
@keyframes mistA {
  from { transform: translateX(-6%); }
  to { transform: translateX(9%); }
}
@keyframes mistB {
  from { transform: translateX(7%); }
  to { transform: translateX(-8%); }
}

/* ③ 孤舟层：覆盖整幅画卷底部，小舟继续漂 */
.hero-boat-layer {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.boat {
  animation: boatDrift 22s ease-in-out infinite alternate;
}
@keyframes boatDrift {
  from {
    transform: translateX(0);
  }
  to {
    transform: translateX(26px);
  }
}

.hero-fade {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  /* 按比例而不是写死 70px —— 移动端横幅压矮后，渐变也要跟着变短，
     否则 70px 的渐隐会吃掉大半个山影。27% 在桌面端正好还是 70px。 */
  height: 27%;
  background: linear-gradient(to bottom, transparent, var(--paper) 92%);
}

@media (prefers-reduced-motion: reduce) {
  .hero-painting,
  .hero-mist-a,
  .hero-mist-b,
  .boat {
    animation: none;
  }
}

/* 移动端：装饰性横幅不该霸占首屏。
   390×844 实测（2026-10-15）：260px 时页面标题落在视口 44%、输入区落在 59%，
   用户第一眼看到的是山，不是「这里能做什么」。压到 172px 后标题升到约 34%、
   输入区约 48%，首屏就能看清输入框。桌面端保持传入高度不变。 */
@media (max-width: 640px) {
  .hero {
    height: min(172px, 44vw);
  }
}
</style>
