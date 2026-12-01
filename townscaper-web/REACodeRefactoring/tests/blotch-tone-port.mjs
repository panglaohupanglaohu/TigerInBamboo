// blotch 量具重建（r314）—— `src/terrain/blotch-pattern.js` 的 `blotchTone()` 的 Node 侧移植。
//
// 为什么要有这份：r310/r311 的两支浏览器测试都借 `view.material` 自建平面来量色斑，实测同一段
// 代码在不同页面加载里 coverage 会在 0 / 11727 / 35181 之间跳（见 artifacts/coverage/blotch-gate-drift-r311.md），
// 量出来的数不能当证据。这里把 `blotchTone()` 原式搬到 Node，不掺主材质、不依赖着色程序复用。
//
// 覆盖范围：mode 0（legacy 三档硬量化）与 mode 2（连续软色阶）—— 也就是两支红测试各自要断言的两种形态。
// mode 1（旋涡/图集）用到 `fwidth()`，纯 JS 侧没有屏幕导数，这里显式拒绝移植，避免造一个「看起来一样」的假量具。
//
// 与 GLSL 的关系：本文件是**独立第二实现**，不与 GPU 逐像素比（`bh()` 的 `fract(sin(大数)*4.4e4)` 对
// float32/float64 极度敏感，逐像素比对必假红）。GPU 侧只在本文件的**结构判据**上对齐（见
// tests/blotch-tone-gpu-browser.cjs），两边各自独立量同一件事。

const fract = (x) => x - Math.floor(x);
const clamp = (x, a, b) => Math.min(Math.max(x, a), b);

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

// GLSL: bh(vec2 p) = fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453)
function bh(px, py) {
  return fract(Math.sin(px * 127.1 + py * 311.7) * 43758.5453);
}

// GLSL 双线性值噪声（f = f*f*(3-2f) 的平滑）
function bn(px, py) {
  const ix = Math.floor(px), iy = Math.floor(py);
  let fx = px - ix, fy = py - iy;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const a = bh(ix, iy), b = bh(ix + 1, iy), c = bh(ix, iy + 1), d = bh(ix + 1, iy + 1);
  const top = a + (b - a) * fx, bot = c + (d - c) * fx;
  return top + (bot - top) * fy;
}

// GLSL: float bfbm(vec2 p){ s=0,a=.5; for(4){ s+=a*bn(p); p=p*2.03+7.1; a*=.5; } }
function bfbm(px, py, octaves = 4) {
  let s = 0, a = 0.5, x = px, y = py;
  for (let i = 0; i < octaves; i++) {
    s += a * bn(x, y);
    x = x * 2.03 + 7.1;
    y = y * 2.03 + 7.1;
    a *= 0.5;
  }
  return s;
}

/** GLSL 的档位式：level = floor(w.y / max(uBlotchLevel, 1e-5) + 0.01) */
export function levelOf(y, levelHeight) {
  return Math.floor(y / Math.max(levelHeight, 0.00001) + 0.01);
}

/**
 * `blotchTone(vec3 w)` 的移植。
 * @param {{x:number,y:number,z:number}} w 世界坐标
 * @param {{levelHeight:number, mode:number, style?:{swirl?:number,density?:number,scale?:number,strength?:number}}} o
 * @returns {{r:number,g:number,b:number}} 色调乘数（与 GLSL 同口径：legacy 只回 0.8/1.0/1.14 三档）
 */
export function blotchTone(w, { levelHeight, mode, style = {} }) {
  const L = Math.max(levelHeight, 0.00001);
  const level = Math.floor(w.y / L + 0.01);

  if (mode > 1.5) {
    const strength = style.strength ?? 1;
    const p0x = w.x * 0.55 + level * 1.7, p0z = w.z * 0.55 - level * 1.1;
    const q0x = bfbm(p0x * 0.7 + 3.1, p0z * 0.7 + 3.1);
    const q0z = bfbm(p0x * 0.7 - 2.4, p0z * 0.7 - 2.4);
    const b0 = bfbm(p0x + q0x * 1.6, p0z + q0z * 1.6);
    const t0 = smoothstep(0.34, 0.66, b0);
    const v = 1 + (0.84 + (1.12 - 0.84) * t0 - 1) * strength;
    return { r: v, g: v, b: v };
  }

  if (mode > 0.5) {
    // mode 1 走 fwidth()/旋涡，纯 JS 侧没有屏幕导数 —— 明确拒绝，不造假量具。
    throw new Error('blotchTone 移植只覆盖 mode 0 / mode 2（mode 1 依赖 fwidth，需走 GPU 量具）');
  }

  const s = 0.9; // mode<=.5 时 p = w.xz * .9（无旋涡）
  const px = w.x * s, pz = w.z * s;
  const qx = bfbm(px * 0.7 + level * 1.7, pz * 0.7 + level * 1.7);
  const qz = bfbm(px * 0.7 + 5.2 - level, pz * 0.7 + 5.2 - level);
  const b = bfbm(px * 1.1 + qx * 2.5 + level * 3.1, pz * 1.1 + qz * 2.5 + level * 3.1);
  const v = b < 0.42 ? 0.8 : b < 0.58 ? 1.0 : 1.14;
  return { r: v, g: v, b: v };
}

/**
 * 平台质量占比：把色调量化到 8bit，取出现次数最多的 k 个值占全部样本的比例。
 * 这才是「量化 vs 连续」的正确判据 —— 旧的 `levels`（不同字节值个数）在关闭态也有几十种值。
 */
export function platformMass(values, k = 3) {
  const hist = new Map();
  for (const v of values) {
    const q = Math.round(clamp(v, 0, 1) * 255);
    hist.set(q, (hist.get(q) || 0) + 1);
  }
  const top = [...hist.values()].sort((a, b) => b - a).slice(0, k);
  const mass = top.reduce((a, b) => a + b, 0) / Math.max(values.length, 1);
  return { mass, distinct: hist.size, topK: top };
}

/** 相邻样本最大跳变（8bit 口径），与测试里的 maxStep 同口径。 */
export function maxAdjacentStep(values, width) {
  let m = 0;
  for (let i = 0; i < values.length; i++) {
    if ((i + 1) % width === 0) continue;
    m = Math.max(m, Math.abs(values[i + 1] - values[i]));
  }
  return m;
}
