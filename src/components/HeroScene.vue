<script setup>
/**
 * 首屏水墨点景动画（叠在 hero-ink.jpg 之上，坐标与底图 1:1）
 * ─────────────────────────────────────────────────────────────
 * 底图是一张 2400×1371 的写实水墨：左上红枫、山前飞鸟、左下芦苇、水面小舟。
 * 底图本身是静止的，这一层用同一套坐标（viewBox 0 0 2400 1371）把四个点景
 * 画成会动的「活笔」：
 *
 *   ① 枫叶落 —— 红枫枝头飘下 6 枚枫叶，左右回旋、翻转，落入山脚雾里淡出；
 *   ② 飞鸟飞 —— 3 只墨色飞鸟排成松散一列，自山前向右上方缓缓滑翔，翅羽扇动；
 *   ③ 船儿荡 —— 乌篷小舟覆在底图船位上，随水波轻摇（±1.5° / ±1.5px），
 *                船侧水纹一圈圈荡开；
 *   ④ 芦苇摇 —— 左下芦丛抽出 7 支芦苇（金穗 + 细秆 + 芦叶），以根为轴
 *                错峰轻摆，高低、快慢、幅度各不相同。
 *
 * 所有元素 aria-hidden，纯装饰；pointer-events 不拦截任何点击。
 * prefers-reduced-motion 下仍然保留（用户明确要看这些点景），只是放慢约 1.5 倍，
 * 不做闪烁、不做快速旋转。深色主题下由 .lp-hero-art 的统一滤镜反相成夜山，
 * 墨色与朱红自动并入夜色，与底图保持一致。
 */
/* ═══════════ 枫叶落：起点贴着左上红枫枝头 ═══════════ */
const LEAVES = [
  { x: 118, y: 246, dx: 132, dy: 640, dur: 13.5, delay: -2, rot: 310, s: 1.5, color: '#c04934' },
  { x: 62, y: 300, dx: 46, dy: 720, dur: 16.5, delay: -7.5, rot: -270, s: 1.28, color: '#b23d2d' },
  { x: 182, y: 272, dx: 196, dy: 580, dur: 14.8, delay: -10, rot: 340, s: 1.62, color: '#c95238' },
  { x: 134, y: 336, dx: 84, dy: 760, dur: 18, delay: -4.5, rot: -310, s: 1.34, color: '#a8362a' },
  { x: 224, y: 236, dx: 252, dy: 700, dur: 15.6, delay: -12.5, rot: 290, s: 1.16, color: '#c44734' },
  { x: 44, y: 244, dx: 146, dy: 620, dur: 12.6, delay: -9.2, rot: 265, s: 1.02, color: '#b8402f' }
]

/* ═══════════ 飞鸟飞：三只墨鸟自山前向右上方滑翔 ═══════════ */
const BIRDS = [
  { x: 556, y: 402, bx: 620, by: -172, dur: 26, delay: -3, flap: 0.68, s: 1.05 },
  { x: 518, y: 428, bx: 590, by: -138, dur: 28.5, delay: -11, flap: 0.76, s: 0.82 },
  { x: 586, y: 444, bx: 650, by: -150, dur: 24.5, delay: -17, flap: 0.72, s: 0.92 }
]

/* ═══════════ 芦苇摇：丝毛状芦穗生成 ═══════════
 * 参考底图里那几丛写意芦苇：细秆、金褐色的穗子由一束束细丝散开。
 * 每支芦苇 = 一根弯秆 + 一枚带穗丝的芦穗 + 一两片芦叶，以根部为轴轻摆。 */
function makePlume(len, lean) {
  const N = 15
  const LEN = len
  // 穗轴：从 (0,0) 向上长，略向 lean 方向弯
  const p0 = [0, 0]
  const c = [lean * 0.18, -LEN * 0.56]
  const p1 = [lean, -LEN]
  const q = (t) => [
    (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0],
    (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1]
  ]
  // 坐标取整：能让预渲染出的静态 HTML 小一圈（这些路径会原样进 studio/landing 的静态文件）
  const r1 = (n) => Math.round(n)
  const spine = `M0 0 Q${r1(c[0])} ${r1(c[1])} ${r1(p1[0])} ${r1(p1[1])}`
  const hairs = []
  for (let i = 0; i < N; i++) {
    const t = 0.05 + 0.87 * (i / (N - 1))
    const [x, y] = q(t)
    const [x2, y2] = q(Math.min(1, t + 0.07))
    const tx = x2 - x
    const ty = y2 - y
    const tl = Math.hypot(tx, ty) || 1
    const baseAng = Math.atan2(ty, tx)
    const side = i % 2 === 0 ? 1 : -1
    const spread = 0.42 + 0.28 * (((i * 5) % 4) / 3)
    const ang = baseAng + side * spread
    // 穗丝：中间最长、两端渐短
    const taper = 0.5 + 0.62 * Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.08))
    const hl = LEN * 0.2 * taper * (0.85 + 0.3 * (((i * 3) % 4) / 3))
    const ex = x + Math.cos(ang) * hl
    const ey = y + Math.sin(ang) * hl
    const mx = x + Math.cos(ang - side * 0.3) * hl * 0.58
    const my = y + Math.sin(ang - side * 0.3) * hl * 0.58
    hairs.push(`M${r1(x)} ${r1(y)}Q${r1(mx)} ${r1(my)} ${r1(ex)} ${r1(ey)}`)
  }
  return { spine, hairs }
}

/** 每支芦苇：gx/gy 根部（地平线附近），bx/by 穗基，len/lean 穗长与弯向，
 *  amp/dur/delay 摆动幅度(deg)/周期/相位，hue 主色 */
const REEDS = [
  { gx: 100, gy: 1376, bx: 146, by: 1010, len: 196, lean: 50, amp: 2.0, dur: 6.4, delay: -1.2, hue: '#c39a58' },
  { gx: 150, gy: 1380, bx: 204, by: 900, len: 220, lean: 36, amp: 1.8, dur: 7.2, delay: -3.0, hue: '#c69d5b' },
  { gx: 196, gy: 1376, bx: 252, by: 990, len: 176, lean: 54, amp: 2.2, dur: 5.6, delay: -4.2, hue: '#bd9350' },
  { gx: 246, gy: 1378, bx: 296, by: 1072, len: 152, lean: 46, amp: 2.1, dur: 6.8, delay: -0.8, hue: '#c9a05e' },
  { gx: 300, gy: 1370, bx: 330, by: 1140, len: 128, lean: 30, amp: 2.4, dur: 5.2, delay: -2.4, hue: '#b98f4c' },
  { gx: 374, gy: 1374, bx: 402, by: 1166, len: 122, lean: 34, amp: 2.2, dur: 6.0, delay: -1.7, hue: '#c49a57' },
  { gx: 448, gy: 1376, bx: 468, by: 1196, len: 108, lean: 26, amp: 2.4, dur: 5.8, delay: -3.5, hue: '#bd9350' }
].map((r) => {
  const lx = r.bx - r.gx
  const ly = r.by - r.gy
  const plume = makePlume(r.len, r.lean)
  return {
    ...r,
    lx,
    ly,
    stem: `M0 0 Q${(lx * 0.3).toFixed(1)} ${(ly * 0.52).toFixed(1)} ${lx} ${ly}`,
    // 芦叶：从根部斜出的一片长叶（左右交替）
    blade:
      r.gx % 2 === 0
        ? `M0 0 C-8 -62 -26 -122 -54 -168 C-26 -128 -4 -74 6 -14 Z`
        : `M0 -2 C14 -60 34 -112 62 -150 C40 -100 18 -50 8 -2 Z`,
    spine: plume.spine,
    hairs: plume.hairs
  }
})

/* ═══════════ 船儿荡：水纹三圈 ═══════════ */
const RIPPLES = [
  { cx: 0, cy: 10, rx: 176, ry: 5.5, dur: 5.2, delay: 0, sw: 1.8, color: '#7d8a88' },
  { cx: 6, cy: 16, rx: 132, ry: 4.2, dur: 5.8, delay: -1.8, sw: 1.6, color: '#8a9694' },
  { cx: -4, cy: 4, rx: 102, ry: 3.4, dur: 4.6, delay: -3.2, sw: 1.4, color: '#6f7c7a' }
]
</script>

<template>
  <svg class="scene" viewBox="0 0 2400 1371" aria-hidden="true" focusable="false">
    <defs>
      <!-- 枫叶（叶心为原点，叶尖朝上；三主裂 + 两基裂的宽叶，带主脉与叶柄） -->
      <g id="ys-maple">
        <path
          d="M0 -15.5
             C2.6 -12 4.4 -8 4.6 -4
             C8.2 -6 12 -8.2 16.4 -8.8
             C13.6 -4.8 11.4 -1.8 9.6 0.4
             C12.4 2.4 14.4 5.4 15.2 8.8
             C10.8 7 7 5.8 4.4 5.4
             C3.6 7.2 2.8 8.8 2 10.2
             L0 6.6
             L-2 10.2
             C-2.8 8.8 -3.6 7.2 -4.4 5.4
             C-7 5.8 -10.8 7 -15.2 8.8
             C-14.4 5.4 -12.4 2.4 -9.6 0.4
             C-11.4 -1.8 -13.6 -4.8 -16.4 -8.8
             C-12 -8.2 -8.2 -6 -4.6 -4
             C-4.4 -8 -2.6 -12 0 -15.5 Z"
          fill="currentColor"
        />
        <path d="M0 -12 L0 6" fill="none" stroke="#7a231b" stroke-width="0.9" stroke-linecap="round" opacity="0.32" />
        <path d="M0 6 L0.5 15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
      </g>

      <!-- 墨色飞鸟：机身 + 上下两翼（以肩部为旋转原点） -->
      <g id="ys-bird">
        <g class="wing wing-up">
          <path d="M0 0 C-3 -3.6 -7 -7.4 -13 -9.6 C-11 -5.2 -8 -2 -4 .6 Z" fill="#3b3731" />
        </g>
        <g class="wing wing-dn">
          <path d="M0 0 C-3 3.6 -7 7.4 -13 9.6 C-11 5.2 -8 2 -4 -.6 Z" fill="#3b3731" />
        </g>
        <path d="M12 1.4 C8 .4 4 -.4 -1 -.6 C-5 -.7 -8 -.2 -10 .6 C-6 1.5 -1 2 4 1.9 C7 1.8 10 1.7 12 1.4 Z" fill="#33302b" />
      </g>

      <!-- 乌篷小舟（水线原点；坐标按底图船位校准：原图 x≈684..966, y≈1112..1224） -->
      <g id="ys-boat">
        <!-- 船身 -->
        <path d="M-150 -56 C-128 -44 -84 -36 -30 -33 C30 -31 96 -36 146 -46 C138 -26 112 -8 80 0 C48 8 4 10 -32 8 C-76 6 -116 -16 -150 -56 Z" fill="#463f36" opacity="0.96" />
        <path d="M-144 -52 C-104 -44 -50 -40 0 -40 C54 -40 104 -43 142 -46 C112 -50 60 -52 0 -52 C-56 -52 -104 -50 -144 -52 Z" fill="#9a8a73" opacity="0.5" />
        <path d="M-124 -30 C-82 -18 -30 -12 20 -13 C66 -14 102 -22 126 -31" fill="none" stroke="#221d18" stroke-width="2" opacity="0.32" />
        <!-- 竹篷（朱红） -->
        <path d="M-58 -34 C-62 -60 -44 -79 -20 -82 C4 -85 42 -81 64 -64 C74 -57 78 -46 76 -34 Z" fill="#a64538" opacity="0.95" />
        <path d="M46 -70 C60 -64 68 -52 70 -36 L46 -35 Z" fill="#2c2824" opacity="0.9" />
        <path d="M-28 -80 C-30 -62 -30 -48 -28 -36 M-4 -82 C-8 -62 -8 -46 -4 -35 M20 -82 C18 -64 18 -48 22 -35" fill="none" stroke="#3a140f" stroke-width="2" opacity="0.3" />
        <path d="M-42 -70 C-28 -78 -8 -80 12 -79" fill="none" stroke="#ffd9be" stroke-width="3" stroke-linecap="round" opacity="0.22" />
        <!-- 船桅与撑杆 -->
        <path d="M-68 -34 L-68 -104" fill="none" stroke="#3f3830" stroke-width="3.2" stroke-linecap="round" />
        <path d="M-79 -79 L-57 -81" fill="none" stroke="#3f3830" stroke-width="2.4" stroke-linecap="round" />
        <path d="M-67 -100 L-52 -82" fill="none" stroke="#5a5046" stroke-width="1.2" opacity="0.7" />
        <path d="M76 -34 L76 -72" fill="none" stroke="#3a332c" stroke-width="2.6" stroke-linecap="round" />
      </g>
    </defs>

    <!-- ① 枫叶落：从左上红枫枝头飘落，斜斜穿过山体落入雾里 -->
    <g class="leaves">
      <g v-for="(l, i) in LEAVES" :key="'leaf' + i" :transform="`translate(${l.x} ${l.y})`">
        <g class="leaf-fall" :style="{ '--dx': l.dx + 'px', '--dy': l.dy + 'px', '--dur': l.dur + 's', '--delay': l.delay + 's', '--rot': l.rot + 'deg' }">
          <g :transform="`scale(${l.s})`" :style="{ color: l.color }"><use href="#ys-maple" /></g>
        </g>
      </g>
    </g>

    <!-- ② 飞鸟飞：三只墨鸟自山前向右上方滑翔 -->
    <g class="birds">
      <g v-for="(b, i) in BIRDS" :key="'bird' + i" :transform="`translate(${b.x} ${b.y})`">
        <g class="bird-fly" :style="{ '--bx': b.bx + 'px', '--by': b.by + 'px', '--dur': b.dur + 's', '--delay': b.delay + 's', '--flap': b.flap + 's' }">
          <g :transform="`scale(${b.s})`"><use href="#ys-bird" /></g>
        </g>
      </g>
    </g>

    <!-- ④ 芦苇摇：左下芦丛，七支高低错落、以根为轴错峰轻摆 -->
    <g class="reeds">
      <g v-for="(r, i) in REEDS" :key="'reed' + i" :transform="`translate(${r.gx} ${r.gy})`">
        <g class="reed" :style="{ '--dur': r.dur + 's', '--delay': r.delay + 's', '--amp': r.amp + 'deg' }">
          <!-- 芦叶 -->
          <path :d="r.blade" :fill="r.hue" opacity="0.5" />
          <!-- 弯秆 -->
          <path :d="r.stem" fill="none" stroke="#87663a" stroke-width="2.4" stroke-linecap="round" opacity="0.85" />
          <!-- 芦穗：穗轴 + 一圈散开的穗丝 -->
          <g :transform="`translate(${r.lx} ${r.ly})`">
            <path :d="r.spine" fill="none" :stroke="r.hue" stroke-width="2.8" stroke-linecap="round" opacity="0.85" />
            <path
              v-for="(h, j) in r.hairs"
              :key="j"
              :d="h"
              fill="none"
              :stroke="j % 3 === 0 ? '#d6b171' : r.hue"
              :stroke-width="j % 2 === 0 ? 2.2 : 1.7"
              stroke-linecap="round"
              :opacity="0.5 + ((j * 7) % 5) * 0.07"
            />
          </g>
        </g>
      </g>
    </g>

    <!-- ③ 船儿荡：乌篷舟随波轻摇，水纹一圈圈荡开 -->
    <g class="boat" transform="translate(824 1216)">
      <g v-for="(rp, i) in RIPPLES" :key="'ripple' + i" class="ripple" :style="{ '--rd': rp.delay + 's', '--rdur': rp.dur + 's' }">
        <ellipse
          :cx="rp.cx"
          :cy="rp.cy"
          :rx="rp.rx"
          :ry="rp.ry"
          fill="none"
          :stroke="rp.color"
          :stroke-width="rp.sw"
        />
      </g>
      <g class="boat-rock">
        <use href="#ys-boat" />
      </g>
    </g>
  </svg>
</template>

<style scoped>
.scene {
  position: absolute;
  left: 0;
  bottom: 0;
  height: 100%;
  width: auto;
  display: block;
  overflow: visible;
  pointer-events: none;
  user-select: none;
}

/* ── ① 枫叶：飘落 + 回旋 + 翻转 ─────────────────────────── */
.leaf-fall {
  opacity: 0;
  transform-origin: 0 0;
  animation: leafFall var(--dur) linear var(--delay) infinite;
  will-change: transform, opacity;
}
@keyframes leafFall {
  0% {
    transform: translate(0, 0) rotate(0deg);
    opacity: 0;
  }
  5% {
    opacity: 0.95;
  }
  22% {
    transform: translate(calc(var(--dx) * 0.34), calc(var(--dy) * 0.2)) rotate(calc(var(--rot) * 0.2));
  }
  42% {
    transform: translate(calc(var(--dx) * 0.12), calc(var(--dy) * 0.42)) rotate(calc(var(--rot) * 0.44));
  }
  62% {
    transform: translate(calc(var(--dx) * 0.56), calc(var(--dy) * 0.63)) rotate(calc(var(--rot) * 0.66));
  }
  82% {
    transform: translate(calc(var(--dx) * 0.36), calc(var(--dy) * 0.84)) rotate(calc(var(--rot) * 0.88));
    opacity: 0.85;
  }
  100% {
    transform: translate(var(--dx), var(--dy)) rotate(var(--rot));
    opacity: 0;
  }
}

/* ── ② 飞鸟：滑翔 + 扇翅 ────────────────────────────────── */
.bird-fly {
  opacity: 0;
  animation: birdFly var(--dur) linear var(--delay) infinite;
  will-change: transform, opacity;
}
@keyframes birdFly {
  0% {
    transform: translate(0, 0);
    opacity: 0;
  }
  8% {
    opacity: 0.72;
  }
  30% {
    transform: translate(calc(var(--bx) * 0.3), calc(var(--by) * 0.24 - 14px));
  }
  55% {
    transform: translate(calc(var(--bx) * 0.56), calc(var(--by) * 0.58 + 8px));
  }
  80% {
    transform: translate(calc(var(--bx) * 0.82), calc(var(--by) * 0.84 - 6px));
    opacity: 0.66;
  }
  94% {
    opacity: 0.4;
  }
  100% {
    transform: translate(var(--bx), var(--by));
    opacity: 0;
  }
}
.wing {
  transform-origin: 0 0;
  animation: wingUpFlap var(--flap, 0.72s) ease-in-out infinite;
  will-change: transform;
}
.wing-dn {
  animation-name: wingDnFlap;
}
@keyframes wingUpFlap {
  0%,
  100% {
    transform: rotate(-14deg);
  }
  50% {
    transform: rotate(22deg);
  }
}
@keyframes wingDnFlap {
  0%,
  100% {
    transform: rotate(14deg);
  }
  50% {
    transform: rotate(-22deg);
  }
}

/* ── ③ 船儿荡：轻摇 + 水纹 ─────────────────────────────── */
.boat-rock {
  transform-origin: 0 0;
  animation: boatRock 5.8s ease-in-out infinite;
  will-change: transform;
}
@keyframes boatRock {
  0%,
  100% {
    transform: translateY(1.3px) rotate(-1.5deg);
  }
  50% {
    transform: translateY(-1.5px) rotate(1.3deg);
  }
}
.ripple {
  opacity: 0;
  transform-box: fill-box;
  transform-origin: center;
  animation: ripple var(--rdur, 5.2s) ease-out var(--rd, 0s) infinite;
}
@keyframes ripple {
  0% {
    transform: scale(0.84);
    opacity: 0;
  }
  25% {
    opacity: 0.5;
  }
  100% {
    transform: scale(1.1);
    opacity: 0;
  }
}

/* ── ④ 芦苇摇：以根为轴左右轻摆 ─────────────────────────── */
.reed {
  transform-origin: 0 0;
  animation: reedSway var(--dur) ease-in-out var(--delay) infinite alternate;
  will-change: transform;
}
@keyframes reedSway {
  from {
    transform: rotate(calc(var(--amp) * -1));
  }
  to {
    transform: rotate(var(--amp));
  }
}

/* 系统开启「减少动态效果」时仍然保留这组点景（用户明确要看），
   但整体放慢约 1.5 倍、不改变形状：只做舒缓的落、飞、摇、荡。
   ⚠️ 必须带 !important：main.css 里有一条全局的 reduce 规则
   （`* { animation-duration: .01ms !important; animation-iteration-count: 1 !important }`），
   不带的话这里写多长都会被压成 0.01ms、动画直接看不见。 */
@media (prefers-reduced-motion: reduce) {
  .leaf-fall,
  .bird-fly,
  .wing,
  .boat-rock,
  .ripple,
  .reed {
    animation-iteration-count: infinite !important;
  }
  .leaf-fall {
    animation-duration: calc(var(--dur) * 1.5) !important;
  }
  .bird-fly {
    animation-duration: calc(var(--dur) * 1.5) !important;
  }
  .wing {
    animation-duration: calc(var(--flap, 0.72s) * 1.45) !important;
  }
  .boat-rock {
    animation-duration: 7.6s !important;
  }
  .ripple {
    animation-duration: 7s !important;
  }
  .reed {
    animation-duration: calc(var(--dur) * 1.55) !important;
  }
}
</style>
