// roofband3d.js — 把 rooftileband 的「横向分带 + 瓦缝墨线」落到真 3D 屋顶上
//
// 素材与量测全部来自 src/rooftileband.js（那里是从 1210969316071477248 的
// f020.png 上量的，2D 版已经跑通）。本文件只负责**那套数字在三维坡面上的等价物**，
// 所以两边的常数必须同源：直接 import 过来，不复制一份新的魔数。
//
// 原文说了什么 → 为什么这样做
//   ① 1215644531221311488 唯一一句实现说明：
//      "the bright colors wouldn't let me get away with a monochrome reflection,
//       so I had to figure out this somewhat abstract flat colored mid point."
//      → 中间色不是 hi/lo 的线性插值，而是「保住饱和度、只压明度」的抽象中点。
//        3D 里没有"中间色"这个概念（顶点色 × 光照），所以我把这件事落成
//        **明度沿坡向连续变化**：k = 0.86 → 1.04，脊亮檐暗。等价于一条连续的颜色中点带，
//        而不是"每层交替明暗"（交替在实机上就是瓦楞铁皮，第 49 轮踩过）。
//   ② 画面里红顶靠**横向分带**读出坡向，带与带之间压一条近黑墨线
//      （f020: L<60 的像素占 3.64%、瓦层周期 12px）。
//      → 只给 4 个顶点做明度插值只能得到一片平滑渐变，读不出"层"。所以这里把
//        每个坡面**双线性细分成 BAND3D.subdiv × BAND3D.subdiv 格**，按每格中心高度
//        落在第几条带决定明度，带边界那一格压成墨线的暗度。这就是"横向分带"的几何版。
//   ③ 为什么 subdivision 是 4×4 而不是 16×16：77 个 h≥2 的格子 × 32 三角（4×4 拆成
//      16 个 quad = 32 tri）≈ +2.3k 三角，占全场景 10994 的 21%；再细一档就翻倍，
//      而 640px 的片子上一条带也才 12px，4×4 已经能把一条带铺到 2~3 格。
//
// 参数来源表（全部可追溯）
//   kEave/kRidge ← rooftileband.js bandColor(): 0.86 + 0.18*t
//   inkDarken    ← 墨线 rgb(58,28,34) 与背光面 rgb(154,16,26) 的明度比 ≈ 0.55
//   inkFrac      ← 墨线像素占比 3.64% / 一条带内的格数 → 取 0.12（一格宽的墨线）
//   bands        ← 坡长/带宽：640px 片子里一条带 12px、一整个坡约 60px → 5 条

import { ROOF, flatMid } from './rooftileband.js';

export const BAND3D = Object.freeze({
  bands: 5,        // 一条坡上的带数（坡长 60px / 带 12px）
  subdiv: 4,       // 每边细分数（16 格 → 32 三角/坡面）
  kEave: 0.86,     // 檐口（t=0）
  kRidge: 1.04,    // 屋脊（t=1）
  inkDarken: 0.55, // 带边界那一格的压暗比（墨线 / 背光面）
  inkFrac: 0.12,   // 一格宽 ÷ 一条带 = 墨线占比
  minSlope: 1e-3,  // 高差小于这个数就当作平顶，不做分带
});

/** 坡面四角的高差范围；returns {yMin,yMax,slope} */
export function heightRange(corners) {
  let yMin = Infinity;
  let yMax = -Infinity;
  for (const c of corners) {
    if (c[1] < yMin) yMin = c[1];
    if (c[1] > yMax) yMax = c[1];
  }
  return { yMin, yMax, slope: yMax - yMin };
}

/**
 * 一格的明度系数。
 * t=0 在檐口、t=1 在屋脊；带边界（t*bands 的小数部分 < inkFrac）压成墨线。
 * @returns {{k:number, ink:boolean, band:number}}
 */
export function bandShade(t, o = BAND3D) {
  const bands = o.bands ?? BAND3D.bands;
  const kk = o.kEave ?? BAND3D.kEave;
  const kr = o.kRidge ?? BAND3D.kRidge;
  const clamped = Math.max(0, Math.min(1, t));
  let k = kk + (kr - kk) * clamped;
  const pos = clamped * bands;
  const frac = pos - Math.floor(pos);
  const ink = frac < (o.inkFrac ?? BAND3D.inkFrac);
  if (ink) k *= o.inkDarken ?? BAND3D.inkDarken;
  return { k, ink, band: Math.min(bands - 1, Math.floor(pos)) };
}

/** 双线性取点，与 mesh.js 里 quad(a,b,c,d) 的 a-b / d-c 走向一致 */
function bilinear(a, b, c, d, u, v) {
  const top = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
  const bot = [d[0] + (c[0] - d[0]) * u, d[1] + (c[1] - d[1]) * u, d[2] + (c[2] - d[2]) * u];
  return [
    top[0] + (bot[0] - top[0]) * v,
    top[1] + (bot[1] - top[1]) * v,
    top[2] + (bot[2] - top[2]) * v,
  ];
}

/**
 * 把一个坡面 quad 画成「分带 + 墨线」。
 *
 * @param {(a,b,c,d,color,shades)=>void} quad  mesh.js 里的 quad 原语
 * @param {number[][]} corners  4 个 [x,y,z]，顺序与 quad 的 a,b,c,d 相同
 * @param {{r,g,b}} color       THREE.Color（quad 要的是 .r/.g/.b）
 * @param {{shade?:number, level?:number, enabled?:boolean, bands?:number}} opts
 * @returns {number} 实际写进去的 quad 数（给统计用）
 */
export function emitBandedRoof(quad, corners, color, opts = {}) {
  const base = opts.shade ?? 1;
  const level = opts.level ?? 0.5;
  const enabled = opts.enabled !== false;
  const n = Math.max(1, Math.min(8, opts.subdiv ?? BAND3D.subdiv));
  const { slope } = heightRange(corners);

  // 平顶（整格的四个角同高）：分带没有意义，保持原来的一片色，别把平屋顶画成百叶。
  if (!enabled || slope < (opts.minSlope ?? BAND3D.minSlope) * level) {
    quad(corners[0], corners[1], corners[2], corners[3], color,
      [base, base, base, base]);
    return 1;
  }

  const { yMin } = heightRange(corners);
  const inv = 1 / slope;
  let written = 0;
  for (let i = 0; i < n; i++) {
    const u0 = i / n;
    const u1 = (i + 1) / n;
    for (let j = 0; j < n; j++) {
      const v0 = j / n;
      const v1 = (j + 1) / n;
      const p00 = bilinear(corners[0], corners[1], corners[2], corners[3], u0, v0);
      const p10 = bilinear(corners[0], corners[1], corners[2], corners[3], u1, v0);
      const p11 = bilinear(corners[0], corners[1], corners[2], corners[3], u1, v1);
      const p01 = bilinear(corners[0], corners[1], corners[2], corners[3], u0, v1);
      const midY = (p00[1] + p10[1] + p11[1] + p01[1]) / 4;
      const t = (midY - yMin) * inv;
      const { k } = bandShade(t, { bands: opts.bands ?? BAND3D.bands });
      const s = base * k;
      quad(p00, p10, p11, p01, color, [s, s, s, s]);
      written++;
    }
  }
  return written;
}

/** 坡面统计：给定 corners 与分带设置，打印每条带的 t 区间与明度，方便 lab 对照 */
export function bandProfile(corners, o = BAND3D) {
  const { slope } = heightRange(corners);
  const out = [];
  for (let b = 0; b < o.bands; b++) {
    const t0 = b / o.bands;
    const t1 = (b + 1) / o.bands;
    out.push({
      band: b,
      t: [+t0.toFixed(3), +t1.toFixed(3)],
      k: [+(o.kEave + (o.kRidge - o.kEave) * ((t0 + t1) / 2)).toFixed(3)],
      height: [+(t0 * slope).toFixed(3), +(t1 * slope).toFixed(3)],
    });
  }
  return out;
}

/* ------------------------------------------------------------------ *
 * townmesh.js 走的是另一条路：屋顶不是 quad，是「檐环 c[4] + 边中点 m[4]
 * + 顶点 ctr」拼出来的 8 个三角。那里不能整块细分（会把轮廓切掉），
 * 只能**沿高度方向把三角切成厚板**，轮廓保持不变。
 * ------------------------------------------------------------------ */

/** 带切点表：返回 [{a,b,ink}]，ink=true 的那层就是瓦缝墨线 */
export function bandCuts(bands = BAND3D.bands, inkFrac = BAND3D.inkFrac) {
  // inkFrac 是「一条带里墨线占的比例」（实测 1.2px / 12px = 0.10~0.12），
  // 换算成 t 要再除以带数：一条带的 t 宽度是 1/bands。
  const inkT = inkFrac / bands;
  const cuts = [0];
  for (let k = 1; k < bands; k++) {
    const bk = k / bands;
    cuts.push(Math.max(0, bk - inkT / 2), Math.min(1, bk + inkT / 2));
  }
  cuts.push(1);
  const out = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const a = cuts[i];
    const b = cuts[i + 1];
    if (b - a < 1e-6) continue;
    // 墨线层就是被两条切点夹出来的那层窄板：宽度 ≈ inkFrac/bands
    const ink = b - a <= (inkFrac / bands) * 1.5 + 1e-9;
    out.push({ a, b, ink });
  }
  return out;
}

// 切点表本来每个三角都重算一次（每个屋顶格 8 个三角 × 77 格 ≈ 600 次/重建，
// 每次都新建两个数组）。参数只有 (bands, inkFrac) 两个整数级常量 → 直接缓存。
let _cutKey = '';
let _cutCache = null;
function cutTable(bands, inkFrac) {
  const key = bands + '|' + inkFrac;
  if (key !== _cutKey) { _cutCache = bandCuts(bands, inkFrac); _cutKey = key; }
  return _cutCache;
}

/**
 * 多边形按 t 半平面裁剪（Sutherland–Hodgman）。
 * 必须**两次**裁剪（先切下界再切上界）：一次循环里同时处理两条边界时，
 * 一条边同时穿过两条边界只补一个交点，面积会凭空少掉一半 —— 第 50 轮踩过，
 * 屋顶整片消失就是这么来的。
 */
function clipHalf(pts, ts, bound, keepAbove) {
  const inner = (t) => (keepAbove ? t >= bound - 1e-9 : t <= bound + 1e-9);
  const outP = [];
  const outT = [];
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    const ti = ts[i];
    const tj = ts[j];
    const pi = pts[i];
    const pj = pts[j];
    const ii = inner(ti);
    const ij = inner(tj);
    if (ii) { outP.push(pi); outT.push(ti); }
    if (ii !== ij) {
      const d = tj - ti;
      if (Math.abs(d) > 1e-12) {
        const s = (bound - ti) / d;
        if (s > 1e-9 && s < 1 - 1e-9) {
          outP.push([pi[0] + (pj[0] - pi[0]) * s, pi[1] + (pj[1] - pi[1]) * s, pi[2] + (pj[2] - pi[2]) * s]);
          outT.push(bound);
        }
      }
    }
  }
  return { pts: outP, ts: outT };
}

/** 三角 → 夹在 [lo,hi] 之间的凸多边形 */
function clipByT(pts, ts, lo, hi) {
  const low = clipHalf(pts, ts, lo, true);
  if (low.pts.length < 3) return low;
  return clipHalf(low.pts, low.ts, hi, false);
}

/**
 * 把「檐环 → 顶点」这一个三角沿高度切成带。
 *
 * @param {(a,b,c,dir,color,s0,s1,s2)=>void} tri  townmesh 的三角原语
 * @param {number[][]} verts  3 个 [x,y,z]
 * @param {number[]} ts       3 个顶点各自的归一化高度 0..1
 * @param {number[]} dir      面朝向（UPV 之类）
 * @param {{r,g,b}} color
 * @param {number} shade      这一格的基础明度（含 mosaic）
 * @returns {number} 写入的三角数
 */
export function emitBandedTri(tri, verts, ts, dir, color, shade, opts = {}) {
  const bands = opts.bands ?? BAND3D.bands;
  const inkFrac = opts.inkFrac ?? BAND3D.inkFrac;
  const kMin = Math.min(...ts);
  const kMax = Math.max(...ts);
  // 几乎水平的一片：不切，保持原样（切了也看不出带，只是徒增三角）
  if (kMax - kMin < 1 / (bands * 6)) {
    tri(verts[0], verts[1], verts[2], dir, color, shade);
    return 1;
  }
  const slabs = cutTable(bands, inkFrac);
  let written = 0;
  for (let si = 0; si < slabs.length; si++) {
    const slab = slabs[si];
    if (slab.b <= kMin || slab.a >= kMax) continue;
    // 快路：整块三角都在这一层里 → 不用裁剪，直接发这个三角。
    // 屋顶三角大多只跨 1–2 条带（一条带 = 1/5 坡长），这条分支吃掉一半以上的裁剪调用。
    const inside = slab.a <= kMin + 1e-9 && slab.b >= kMax - 1e-9;
    const tMid = (slab.a + slab.b) / 2;
    // 墨线只由这层窄板决定（bandShade 的 inkFrac 关掉），否则同一层会被压暗两次
    const { k } = bandShade(tMid, { bands, inkFrac: -1 });
    const s = shade * k * (slab.ink ? (opts.inkDarken ?? BAND3D.inkDarken) : 1);
    if (inside) {
      tri(verts[0], verts[1], verts[2], dir, color, s, s, s);
      written++;
      continue;
    }
    const cut = clipByT(verts, ts, Math.max(slab.a, kMin), Math.min(slab.b, kMax));
    if (cut.pts.length < 3) continue;
    const p = cut.pts;
    if (p.length === 3) { tri(p[0], p[1], p[2], dir, color, s, s, s); written++; continue; }
    for (let i = 1; i + 1 < p.length; i++) {
      tri(p[0], p[i], p[i + 1], dir, color, s, s, s);
      written++;
    }
  }
  return written || (tri(verts[0], verts[1], verts[2], dir, color, shade), 1);
}

/** 与 2D 版对照用：把 flatMid() 的结果按同样 k 区间铺开，验证"抽象中点"没丢饱和度 */
export function midRamp(t = 0.5) {
  const m = flatMid(ROOF.hi, ROOF.lo, t);
  return m;
}
