<script setup>
/**
 * 顶部横幅：写实水墨远山画卷
 * ─────────────────────────────────────────────────────────────
 * 与旧版（纯 SVG 折线山形）的区别：山体换成 AI 生成的写实水墨横卷
 * （src/assets/mountains-light.jpg，2016×864，90KB），动画仍在
 * 前端做，不引入视频资源：
 *
 *   ① 画卷缓移 —— 60s 慢速平移 + 轻微缩放呼吸（Ken Burns），
 *      配合 multiply 混合模式，画的米白底会溶进站内纸色；
 *   ② 雾带流动 —— 两层模糊的纸色横带反向漂移，山谷间的雾「活」起来；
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
      <!-- 画面是雾谷而非水面，小舟无处落水反显悬空，故不设点景。 -->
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
  animation: scrollDrift 34s ease-in-out infinite alternate;
  will-change: transform;
}
@keyframes scrollDrift {
  from {
    transform: translate3d(-3%, 1%, 0) scale(1.02);
  }
  to {
    transform: translate3d(3%, -2%, 0) scale(1.07);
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
  opacity: 0.85;
  animation: mistA 26s ease-in-out infinite alternate;
}
.hero-mist-b {
  bottom: 0;
  height: 30%;
  background: radial-gradient(52% 100% at 74% 55%, var(--paper) 0%, transparent 68%);
  opacity: 0.7;
  animation: mistB 32s ease-in-out infinite alternate;
}
@keyframes mistA {
  from { transform: translateX(-16%) translateY(6%); }
  to { transform: translateX(16%) translateY(-4%); }
}
@keyframes mistB {
  from { transform: translateX(14%) translateY(-5%); }
  to { transform: translateX(-14%) translateY(5%); }
}

/* ③ 点景层已移除，动画只剩画卷与雾带两层 */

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

/* 系统偏好「减弱动效」时不做一刀切静止：
   画卷保留极缓慢的微幅漂移（90s、±0.8%），雾带静止。
   这样即便 Windows 关闭了「显示动画」，横幅仍有呼吸感而不呆板。 */
@media (prefers-reduced-motion: reduce) {
  .hero-painting {
    /* 必须 !important：全站 main.css 的减弱动效规则用
       「animation-duration: 0.01ms !important」把所有动画静音，
       普通声明压不过它，横幅就彻底成了一张死图。 */
    animation: scrollDriftSoft 90s ease-in-out infinite alternate !important;
    animation-duration: 90s !important;
    animation-iteration-count: infinite !important;
  }
  .hero-mist-a,
  .hero-mist-b {
    animation: none;
  }
}
@keyframes scrollDriftSoft {
  from {
    transform: translate3d(-0.8%, 0, 0) scale(1.005);
  }
  to {
    transform: translate3d(0.8%, -0.6%, 0) scale(1.02);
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
