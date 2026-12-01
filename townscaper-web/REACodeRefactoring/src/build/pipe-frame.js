// 第 61 批迁入（node 测试 + 浏览器冒烟）：原版 REACode src/pipeframe.js → R src/build/pipe-frame.js；量测常量与实现逐字保留，R 侧接线见 MODULE-REFACTOR-STATUS.md。
/**
 * pipeframe.js — 可攀爬管架（monkey bar / 置物架）的骨架语法
 *
 * 原文
 *   1995813566344011807 (2025-12-02)
 *   "I'm designing a jungle gym / climbable shelf structure for the play area of our home.
 *    The sofa-like structure to the left is folding mattress you can slide under the monkey bars.
 *    If you've ever build something similar I'd be happy to take advice"
 *   —— 这不是 Townscaper 的截图，是他自己家游戏区的实拍。但它给了一条**硬约束**：
 *      "mattress you can slide under the monkey bars" —— 单杠下方必须留出能滑进一个
 *      折叠床垫的净高。这条约束决定了整套架子的比例，也是本模块唯一"必须成立"的东西。
 *
 * 从 f018.png（640×640）数出来的（不是猜的）
 *   顶梁 6 个挂钩，等距，间距 62px                      ← 可数，误差 0
 *   两道 45° 斜撑把顶梁牵到后立柱                        ← 角度可数
 *   左塔 2 根立柱，间距 78px，柱高 520px（y 35..600）    ← 端点可读
 *   左塔横档 9 道，均布，间距 55px                       ← 可数
 *   地面 2 个软垫方块，约 85×45px                        ← 可量
 *   管径 6–7px（640 宽下）                              ← 估计值：紫色描边把管和线框糊在一起，
 *                                                          掩码分割失败（46099px 里一半是视口线）
 *
 * 为什么用"比例"而不是"绝对尺寸"
 *   实拍有透视，像素不能直接当世界坐标。所以这里全部归一化到**柱高 H**：
 *     rungPitch/H = 55/520 = 0.106
 *     hookPitch/H = 62/520 = 0.119
 *     postGap/H   = 78/520 = 0.150
 *     tube/H      = 6.5/520 = 0.0125（估计）
 *   换个 H 整套重新长出来，这才是能复用进 engine 的形态。
 */

export const FRAME = Object.freeze({
  rungPitch: 0.106, // 横档间距 / 柱高
  hookPitch: 0.119, // 挂钩间距 / 柱高
  postGap: 0.15, // 同塔两立柱间距 / 柱高
  tube: 0.0125, // 管径 / 柱高（估计）
  braceAngle: Math.PI / 4, // 45°，实测
  hooks: 6, // 实测，等距
  // 净高约束："可以和床垫一起滑进单杠下面"
  mattressH: 0.16, // 软垫厚 / 柱高（85×45 的方块，取厚边 45/520 ≈ 0.087，加上人体余量取 0.16）
  clearance: 0.22, // 单杠下净空 / 柱高（估计值：原文只说"能滑进去"，没给数）
});

const H = 1; // 归一化柱高

/**
 * 生成骨架：返回 {posts, rungs, beams, hooks, braces, cushions, check}
 * 坐标系：y 向上，x 沿架长，z 进深；单位为 H 的倍数。
 */
export function buildFrame(spec = {}) {
  const o = { ...FRAME, ...spec };
  const bays = spec.bays ?? 3; // 沿 x 的跨数
  const bayW = spec.bayW ?? 1.0; // 每跨宽（H 的倍数）
  const depth = spec.depth ?? 0.42; // 进深

  const posts = [];
  const rungs = [];
  const beams = [];
  const hooks = [];
  const braces = [];

  const xs = Array.from({ length: bays + 1 }, (_, i) => i * bayW);

  // 立柱：每个节点前后各一根（前后 = z 0 / depth）
  for (const x of xs) {
    for (const z of [0, depth]) posts.push({ x, y0: 0, y1: H, z });
  }
  // 同一节点的两根立柱之间要连横档（这就是"置物架"那部分）
  for (const x of xs) {
    const n = Math.round(H / o.rungPitch);
    for (let k = 1; k < n; k++) {
      rungs.push({ x, y: (k / n) * H, z0: 0, z1: depth });
    }
  }
  // 顶梁：每个 x 节点上一根沿 z 的短梁 + 跨间的长梁
  for (const x of xs) beams.push({ a: { x, y: H, z: 0 }, b: { x, y: H, z: depth }, kind: 'cross' });
  for (let i = 0; i < bays; i++) {
    for (const z of [0, depth]) {
      beams.push({ a: { x: xs[i], y: H, z }, b: { x: xs[i + 1], y: H, z }, kind: 'main' });
    }
  }
  // 挂钩：挂在首跨顶梁下，6 个等距。
  // 关键：**跨长由实测间距决定，不由跨数决定** —— 帧里 6 个钩子只占 0.595H（=5×0.119），
  // 而一根梁有 1H 长。第一版按"0.7×总跨长"摊开，回到 0.42 的间距，比实测粗 3.5 倍。
  const hookRun = (o.hooks - 1) * o.hookPitch;
  const hookX0 = bayW * 0.5 - hookRun / 2;
  for (let k = 0; k < o.hooks; k++) {
    const x = hookX0 + k * o.hookPitch;
    for (const z of [0, depth]) {
      hooks.push({ x, y: H - o.tube * 2, z, len: o.tube * 3.2 });
    }
  }
  // 斜撑：从首跨顶梁结点 45° 落到后立柱
  for (const z of [0, depth]) {
    const run = H * 0.3;
    braces.push({ a: { x: xs[0] + run, y: H }, b: { x: xs[0], y: H - run, z }, angle: o.braceAngle });
  }
  // 软垫：两块的尺寸比 85:45 ≈ 1.89，铺在架子下方（原文：能滑进去）
  const cushions = [
    { x: bayW * 0.35, y: 0, z: depth * 0.5, w: 0.34, h: o.mattressH, d: 0.18 },
    { x: bayW * 0.72, y: 0, z: depth * 0.5, w: 0.34, h: o.mattressH, d: 0.18 },
  ];

  // ---- 硬约束：单杠下方要能滑进床垫 ----
  const barY = H - o.tube * 2 - o.tube * 3.2; // 挂钩下沿
  const free = barY - o.mattressH;
  const ok = free >= o.clearance;
  const check = {
    barY: +barY.toFixed(3),
    mattressTop: o.mattressH,
    free: +free.toFixed(3),
    need: o.clearance,
    ok,
    rungCount: Math.round(H / o.rungPitch) - 1,
    hookCount: hooks.length / 2,
    posts: posts.length,
  };
  return { posts, rungs, beams, hooks, braces, cushions, check, o };
}

/** 等轴投影（和 engine 里其它 lab 一致：2:1 斜投影 + 0.55 竖向压缩） */
export function project(p, ox, oy, s, squash = 0.55) {
  return { x: ox + (p.x - p.z) * s, y: oy - (p.y - (p.x + p.z) * 0.5 * squash) * s };
}

/**
 * 自动取景：把整副骨架塞进 w×h 里。
 * 为什么需要：等轴投影是斜的，x 方向的 3 跨会同时往右和往**下**铺开，
 * 手写 ox/oy/s 很容易把第 3、4 根立柱推出画布（第一版就是这样丢了 3 根，画面看着"还行"）。
 */
export function fitView(f, w, h, margin = 40, squash = 0.55) {
  let minSX = Infinity, maxSX = -Infinity, minSY = Infinity, maxSY = -Infinity;
  const visit = (p) => {
    const sx = p.x - p.z;
    const sy = -(p.y - (p.x + p.z) * 0.5 * squash);
    if (sx < minSX) minSX = sx;
    if (sx > maxSX) maxSX = sx;
    if (sy < minSY) minSY = sy;
    if (sy > maxSY) maxSY = sy;
  };
  for (const p of f.posts) { visit({ x: p.x, y: p.y0, z: p.z }); visit({ x: p.x, y: p.y1, z: p.z }); }
  for (const c of f.cushions) visit({ x: c.x + c.w, y: 0, z: c.z });
  const sw = Math.max(1e-6, maxSX - minSX);
  const sh = Math.max(1e-6, maxSY - minSY);
  const s = Math.min((w - margin * 2) / sw, (h - margin * 2) / sh);
  return { ox: margin - minSX * s, oy: margin - minSY * s, s, squash };
}

/** 画成线稿（管用两头带小圆的粗线近似，正好符合"管"的观感） */
export function drawFrame(ctx, f, view = {}) {
  const { ox = 320, oy = 520, s = 240 } = view;
  const P = (p) => project(p, ox, oy, s);
  const tubeW = Math.max(1.6, f.o.tube * s * 2.2);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#4a4763';
  ctx.lineWidth = tubeW;

  for (const p of f.posts) {
    const a = P({ x: p.x, y: p.y0, z: p.z });
    const b = P({ x: p.x, y: p.y1, z: p.z });
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.lineWidth = tubeW * 0.8;
  for (const r of f.rungs) {
    const a = P({ x: r.x, y: r.y, z: r.z0 });
    const b = P({ x: r.x, y: r.y, z: r.z1 });
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.lineWidth = tubeW * 1.3;
  for (const bm of f.beams) {
    const a = P(bm.a);
    const b = P(bm.b);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.lineWidth = tubeW * 0.7;
  ctx.strokeStyle = '#6b6786';
  for (const br of f.braces) {
    const a = P({ x: br.a.x, y: br.a.y, z: br.b.z });
    const b = P({ x: br.b.x, y: br.b.y, z: br.b.z });
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  // 挂钩：短竖线 + 端点小圆（帧里就是一个个 U 形卡箍）
  for (const hk of f.hooks) {
    const a = P({ x: hk.x, y: hk.y, z: hk.z });
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(a.x, a.y + hk.len * s * 0.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(a.x, a.y + hk.len * s * 0.5, tubeW * 0.7, 0, Math.PI * 2);
    ctx.stroke();
  }
  // 软垫
  for (const cu of f.cushions) {
    const a = P({ x: cu.x, y: 0, z: cu.z });
    const w = cu.w * s;
    const hh = cu.h * s;
    ctx.fillStyle = '#8f8fa8';
    ctx.strokeStyle = '#3a3750';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.rect(a.x, a.y - hh, w, hh);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
