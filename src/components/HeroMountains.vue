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

      <!-- ③ 渔舟：弧形船体 + 竹篙卷篷 + 披蓑渔翁撑长篙 -->
      <svg viewBox="0 0 1200 320" preserveAspectRatio="xMidYMax slice" class="hero-boat-layer">
        <g class="boat">
          <!-- 船体：弯月形一笔，首尾微翘 -->
          <path
            d="M548 289 C562 299 618 300 646 287 C630 292 566 293 552 288 Z"
            fill="var(--ink-2)"
            opacity="0.85"
          />
          <!-- 船首上翘一笔 -->
          <path d="M644 288 Q651 282 650 275" stroke="var(--ink)" stroke-width="1.3" fill="none" opacity="0.8" stroke-linecap="round" />
          <!-- 船尾搭一支棹 -->
          <path d="M551 288 L543 271" stroke="var(--ink)" stroke-width="1.1" opacity="0.6" stroke-linecap="round" />
          <!-- 竹篙卷篷：拱形一道，三笔篾条 -->
          <path d="M560 288 Q577 263 597 285" stroke="var(--ink)" stroke-width="1.8" fill="none" opacity="0.85" stroke-linecap="round" />
          <path d="M566 288 L573 272" stroke="var(--ink-2)" stroke-width="0.7" opacity="0.55" />
          <path d="M575 287 L580 268" stroke="var(--ink-2)" stroke-width="0.7" opacity="0.55" />
          <path d="M584 287 L588 270" stroke="var(--ink-2)" stroke-width="0.7" opacity="0.55" />
          <!-- 渔翁：船首坐姿，斗笠压得低，前倾撑篙 -->
          <path d="M613 289 Q614 279 621 277" stroke="var(--ink)" stroke-width="1.6" fill="none" opacity="0.85" stroke-linecap="round" />
          <circle cx="623" cy="273.5" r="2.4" fill="var(--ink)" opacity="0.85" />
          <path d="M617 271.5 L623 265.5 L629 271.5 Z" fill="var(--ink)" opacity="0.8" />
          <!-- 长篙斜入水中 -->
          <path d="M622 277 L642 297" stroke="var(--ink)" stroke-width="1.1" opacity="0.7" stroke-linecap="round" />
          <!-- 水痕：两道涟漪 -->
          <path d="M538 295 Q585 301 660 293" stroke="var(--ink-3)" stroke-width="0.7" fill="none" opacity="0.5" />
          <path d="M552 301 Q595 305 648 299" stroke="var(--ink-3)" stroke-width="0.6" fill="none" opacity="0.35" />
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
/* 暗色主题：米白画卷直接放在暗页上会割裂。
   反相成「夜山」：纸底变墨夜、山痕变淡雪色，再压透明度溶进夜色。
   混合模式同步改回 normal（multiply 在暗底下会变成一整块亮斑）。 */
[data-theme='dark'] .hero-painting {
  mix-blend-mode: normal;
  filter: invert(0.94) brightness(0.72) contrast(0.9);
  opacity: 0.5;
}
/* 暗色下雾带改用墨色云在亮山痕前流动 */
[data-theme='dark'] .hero-mist {
  filter: blur(18px);
  opacity: 0.35;
}
[data-theme='dark'] .hero-mist-a,
[data-theme='dark'] .hero-mist-b {
  background: radial-gradient(58% 100% at 30% 60%, rgba(0, 0, 0, 0.55) 0%, transparent 70%);
}
[data-theme='dark'] .hero-mist-b {
  background: radial-gradient(52% 100% at 74% 55%, rgba(0, 0, 0, 0.55) 0%, transparent 68%);
}
[data-theme='dark'] .boat path,
[data-theme='dark'] .boat circle {
  /* 暗色下小舟仍用 --ink 令牌（自动变浅色），此处只提一点存在感 */
  opacity: calc(0.85 * 0.9);
}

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
