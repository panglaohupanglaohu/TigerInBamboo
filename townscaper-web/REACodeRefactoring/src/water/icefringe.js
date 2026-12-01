/**
 * icefringe.js（重构自 townscaper-web/REACode/src/icefringe.js，对应 REACode/shorelab.html；画布算法与常数原样保留，
 * 文件尾追加"沿 R 世界崖边铺冰帘"的 3D 适配）— 崖脚一整排"冰帘/水帘"：从崖顶边垂下来的竖向条带
 *
 * ── 原文 ─────────────────────────────────────────────────────────────────
 *   1007587825024425984（2018-06-15）**帖子无文字**，又是屏录。
 *   这一条和 1007587828992266240 是同一天同一台机位的同一座岛 ——
 *   那条是白色石灰岩 + 小瀑布（见 cascades.js），这条换成了深色玄武岩 + 崖脚垂帘。
 *   所以别指望有"做法说明"，下面全部是逐像素量出来的。
 *
 * ── 帧实测（420×420，f009；f004/f014 复算一致）────────────────────────────
 *   画面分块占比   水 63.9% / 泡沫 4.4% / 崖 16.0% / 草 少量
 *   岩石          #4C434F (76,67,79) —— 带紫的深褐，**不是黑**，B 通道比 R 高 3
 *   草            #A6AE7A (166,174,122)
 *   水（崖脚）    #6B8089 (107,128,137)
 *   泡沫          #F5F7F6
 *   冰帘占比      岛体包围盒内 **7.2%** 的像素（190–350 行、40–400 列）
 *   单条宽        **11–13px**（9 条干净的条带：11,11,11,12,13,14,13,9,11；
 *                另有 19 / 28 两条是相邻两条粘连，去掉）
 *   条间空隙      3–20px，中位 12px，**没有等间距** —— 等间距一眼就假
 *   长度          只有约 1/3 落地（长 60–81px，贯穿整个崖面），
 *                其余在 10–45px 之间随机收尾
 *   色标（x=336 那一列，从上往下）
 *                y=248 (172,217,218) → y=254 (194,233,233) → y=260 (220,250,251)
 *                → y=272 (246,252,254) → y=290 (255,255,255)
 *                也就是 **40px 内从青到纯白**，且前 30% 就走完了七成变化
 *   端头          圆头（半径 = 半宽），不是平切；平切会立刻变成"贴纸条"
 *
 * ── 为什么这样写 ────────────────────────────────────────────────────────
 *   ① **条带比缝隙亮得多，但不能纯白。** 一开始全画 255 白，结果整排像塑料栅栏；
 *      实测顶端是 (172,217,218) —— 它其实是被天空染青的冰，只有下端才融成白。
 *   ② **端点必须圆、长短必须乱。** 端头圆 + 长度乱 = "垂下来"; 端头平 + 长度齐 = "栏杆"。
 *      片中 2/3 的条带在半空收尾，所以短条是常态、长条是点缀，比例别反。
 *   ③ **条带之间要能看见岩石。** 岩石占比 16%，冰帘只占 7.2% —— 冰帘是"缝里长出来的"，
 *      不是一整面墙。第一版我把间距压到 4px，岛直接变成白色冰墙，崖的轮廓没了。
 */

export const MEASURED = {
  frame: 420,
  iceW: 12,            // 单条宽（11–13 取中）
  gapMin: 3,
  gapMed: 12,
  gapMax: 20,
  coverFrac: 0.072,    // 冰帘占岛体包围盒比例
  fullFrac: 0.3,      // 约 1/3 落地
  ramp: [
    [172, 217, 218],   // 0.00 顶端（被天空染青）
    [194, 233, 233],   // 0.15
    [220, 250, 251],   // 0.32
    [246, 252, 254],   // 0.62
    [255, 255, 255],   // 1.00
  ],
  rock: [76, 67, 79],
  rockLit: [96, 86, 99],
  grass: [166, 174, 122],
  water: [107, 128, 137],
  foam: [245, 247, 246],
  tipGlow: [224, 246, 248],
};

const rgba = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const rgbCss = (c) => rgba(c);

function lcg(seed) {
  let s = (seed >>> 0) || 1;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

/** 冰帘颜色。t=0 顶端、t=1 端头。指数 0.5 —— 见文件头"为什么这样写"①。 */
export function iceColor(t, measured = MEASURED) {
  const k = Math.pow(Math.max(0, Math.min(1, t)), 0.5);
  const r = measured.ramp;
  const seg = k * (r.length - 1);
  const i = Math.min(r.length - 2, Math.floor(seg));
  const f = seg - i;
  const a = r[i], b = r[i + 1];
  return [
    Math.round(a[0] + (b[0] - a[0]) * f),
    Math.round(a[1] + (b[1] - a[1]) * f),
    Math.round(a[2] + (b[2] - a[2]) * f),
  ];
}

/**
 * 在 [x0,x1] 这段崖顶上排一排冰帘。
 *
 * 排列方式刻意做成"贪心铺 + 随机留缝"，而**不是**等分：
 * 片中空隙 3–20px 且中位 12px，等分出来的整齐感是这条最容易露馅的地方。
 */
export function makeFringe({ x0, x1, topY, baseY, scale = 1, seed = 5 }) {
  const rnd = lcg(seed);
  const M = MEASURED;
  const items = [];
  // 崖顶边缘在银幕上是**斜的**（等距投影，前脸顶边从左向右往下走）。
  // 所以 topY/baseY 允许传函数：冰帘每一条都从它正上方那条边垂下来，
  // 用同一个 topY 会让整排冰帘悬空/扎进崖里。
  const yTop = typeof topY === 'function' ? topY : () => topY;
  const yBase = typeof baseY === 'function' ? baseY : () => baseY;
  let x = x0;
  while (x < x1) {
    const w = (M.iceW + (rnd() - 0.5) * 2) * scale;
    if (x + w > x1) break;
    const cx = x + w / 2;
    const top = yTop(cx) + (rnd() - 0.5) * 3 * scale;
    const base = yBase(cx);
    const faceH = base - top;
    const full = rnd() < M.fullFrac;
    // 短条是常态：片中位 16px / 崖面高约 68px ≈ 0.24，长条只有 1/3
    const len = full ? faceH * (0.9 + rnd() * 0.12) : faceH * (0.1 + rnd() * 0.3);
    items.push({
      x: cx,
      w,
      y0: top,
      y1: top + len,
      baseY: base,
      reachesWater: full,
      r: w / 2,   // 端头圆角半径 = 半宽（结论②）
    });
    x += w + (M.gapMin + rnd() * (M.gapMax - M.gapMin)) * scale * 0.72;
  }
  return { items, topY: yTop(x0), baseY: yBase(x1), x0, x1, scale };
}

/**
 * 画一排冰帘。
 * 每条 = 竖向渐变 + 圆头；落地的那些在端头点一小块泡沫（片中确有）。
 */
export function paintFringe(ctx, fringe, { opacity = 1 } = {}) {
  const { items, baseY } = fringe;
  ctx.save();
  ctx.globalAlpha = opacity;
  for (const it of items) {
    const g = ctx.createLinearGradient(0, it.y0, 0, it.y1);
    for (let i = 0; i <= 4; i++) g.addColorStop(i / 4, rgba(iceColor(i / 4)));
    ctx.fillStyle = g;
    const r = Math.min(it.r, it.w / 2);
    const h = it.y1 - it.y0;
    ctx.beginPath();
    // 圆头竖条：两条直边 + 底部半圆（不用 roundRect，是为了端头半径能和 widths 对上）
    ctx.moveTo(it.x - r, it.y0);
    ctx.lineTo(it.x - r, it.y1 - r);
    ctx.arc(it.x, it.y1 - r, r, Math.PI, 0);
    ctx.lineTo(it.x + r, it.y0);
    ctx.closePath();
    ctx.fill();
    // 端头那一点更亮的"珠子"（片子放大能看到）。
    // **必须裁进条带轮廓**：不裁的话这个径向渐变会在深色岩面上留一个灰白色的圆盘，
    // 看起来像钉了颗铆钉 —— 第一版就是这样，端头全变成"棒棒糖"。
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(it.x - r, it.y0);
    ctx.lineTo(it.x - r, it.y1 - r);
    ctx.arc(it.x, it.y1 - r, r, Math.PI, 0);
    ctx.lineTo(it.x + r, it.y0);
    ctx.closePath();
    ctx.clip();
    const tg = ctx.createRadialGradient(it.x, it.y1 - r, 0, it.x, it.y1 - r, r * 1.6);
    tg.addColorStop(0, rgba(MEASURED.tipGlow, 0.5));
    tg.addColorStop(1, rgba(MEASURED.tipGlow, 0));
    ctx.fillStyle = tg;
    ctx.fillRect(it.x - r, it.y1 - r * 2.2, r * 2, r * 2.2);
    ctx.restore();

    // 落地的那几条：水面上一小片白（片子里有，且不连成一条线）
    if (it.reachesWater) {
      const base = it.baseY !== undefined ? it.baseY : baseY;
      if (it.y1 > base - 4 * fringe.scale) {
        ctx.fillStyle = 'rgba(248,252,252,0.9)';
        ctx.beginPath();
        ctx.ellipse(it.x, base + 1 * fringe.scale, it.w * 0.75, it.w * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

/* ── 反测：量回条宽、条数、覆盖率 ───────────────────────────────────────── */

/**
 * 反测：在一排冰帘的中段某一行上量白色游程 —— 用来验证"宽 11–13、缝 3–20"。
 * @returns {{widths:number[], gaps:number[], runCover:number, areaCover:number}}
 */
export function probeFringe(ctx, fringe) {
  const { width, height } = ctx.canvas;
  const img = ctx.getImageData(0, 0, width, height).data;
  const at = (x, y) => {
    const i = (y * width + x) * 4;
    return [img[i], img[i + 1], img[i + 2]];
  };
  const isIce = (c) => c[2] > 235 && c[1] > 225 && c[0] > 195;

  // 一、条宽：**逐条在自己 40% 高度处量**。
  // 用一条固定的水平扫描线量不行 —— 崖顶边是斜的、条带又长短不一，
  // 任何一行都会有一半条带已经收尾，量出来是"端头的 1–3px"，条宽会假性变窄。
  const widths = [];
  const rightEdges = [];
  for (const it of fringe.items) {
    const y = Math.round(it.y0 + (it.y1 - it.y0) * 0.4);
    const cx = Math.round(it.x);
    if (y < 0 || y >= height) continue;
    let s = cx, e = cx;
    while (s > 0 && isIce(at(s - 1, y))) s--;
    while (e < width - 1 && isIce(at(e + 1, y))) e++;
    if (e - s >= 2) { widths.push(e - s + 1); rightEdges.push(e); }
  }
  // 二、缝：相邻两条右边缘 → 下一条左边缘的距离
  const gaps = [];
  for (let i = 1; i < rightEdges.length; i++) {
    const g = (rightEdges[i] - widths[i] + 1) - rightEdges[i - 1];
    if (g >= 1) gaps.push(g);
  }
  // 三、面积覆盖率：**包围盒取条带自己的上下界**
  let hit = 0, tot = 0;
  const yA = Math.round(Math.min(...fringe.items.map((it) => it.y0)));
  const yB = Math.round(Math.max(...fringe.items.map((it) => it.y1)));
  const x0 = Math.max(0, Math.round(fringe.x0)), x1 = Math.min(width - 1, Math.round(fringe.x1));
  for (let yy = yA; yy < yB; yy += 3) {
    for (let xx = x0; xx <= x1; xx += 2) {
      tot++;
      if (isIce(at(xx, yy))) hit++;
    }
  }
  return { widths, gaps, areaCover: hit / Math.max(1, tot) };
}

/* ── 重构补充：沿 R 世界的崖边铺冰帘 ─────────────────────────────────────────
 * 片中崖面高约 68px（"短条中位 16px / 崖面高约 68px ≈ 0.24"），条宽 12px —— 宽高比是这条唯一要守的东西。
 * 所以 pxToWorld = 崖高 / 68：两层崖（1.0）上一条冰帘宽 ≈ 0.18，条间缝 ≈ 0.04–0.27。
 * 排列直接复用 makeFringe：把一条格边展开成"片中 px"的一维区间 [0, len/px]，topY=0、baseY=68。
 * 相邻格边各自用不同 seed，不会出现"每格一模一样的栅栏"。
 */
import { cliffEdges, meshBuf, pushDisc } from './coast-edges.js';

export const FACE_PX = 68;

/** 一条崖边上的冰帘（纯数据）。返回 {fringe, pxToWorld, strips:{positions,colors,indices}, foam:{...}} */
export function fringeStrips3D(edge, { seed = 5, lift = 0.01, arcSeg = 5 } = {}) {
  const px = edge.height / FACE_PX;
  const fr = makeFringe({ x0: 0, x1: edge.len / px, topY: 0, baseY: FACE_PX, scale: 1, seed });
  const W = (u, v, out = lift) => [edge.a.x + edge.tx * u * px + edge.nx * out, edge.height - v * px, edge.a.z + edge.tz * u * px + edge.nz * out];
  const strips = meshBuf(), foam = meshBuf();
  for (const it of fr.items) {
    const r = Math.min(it.r, it.w / 2);
    const len = it.y1 - it.y0;
    // 竖条主体：分 4 段走 iceColor 色标（t^0.5，见文件头①）
    let prev = null;
    const yEnd = it.y1 - r;
    for (let k = 0; k <= 4; k++) {
      const y = it.y0 + (yEnd - it.y0) * (k / 4);
      const c = iceColor(len > 0 ? (y - it.y0) / len : 0);
      const l = strips.v(...W(it.x - r, y), c), rr = strips.v(...W(it.x + r, y), c);
      if (prev) strips.quad(prev[0], prev[1], rr, l);
      prev = [l, rr];
    }
    // 圆头（结论②：端头必须圆，半径 = 半宽）
    const cc = iceColor(1);
    const ctr = strips.v(...W(it.x, yEnd), iceColor(len > 0 ? (yEnd - it.y0) / len : 1));
    const arc = [];
    for (let k = 0; k <= arcSeg; k++) {
      const t = Math.PI * (k / arcSeg);
      arc.push(strips.v(...W(it.x - Math.cos(t) * r, yEnd + Math.sin(t) * r), cc));
    }
    for (let k = 0; k < arcSeg; k++) strips.tri(ctr, arc[k], arc[k + 1]);
    // 落地的那几条：水面上一小片白（片子里有，不连成线），椭圆 0.75w × 0.28w
    if (it.reachesWater && it.y1 > FACE_PX - 4) {
      const [x, , z] = W(it.x, FACE_PX, it.w * 0.28 * px);
      pushDisc(foam, x, 0.012, z, it.w * 0.75 * px, it.w * 0.28 * px * 1.6, [248, 252, 252], 0.9, 0.0, 10, edge.tx, edge.tz);
    }
  }
  return { fringe: fr, pxToWorld: px, strips: strips.toArrays(), foam: foam.toArrays() };
}

/* ── 第 58 批（approxa）：相邻崖边交界处连续 ─────────────────────────────────────
 * 补前：每条格边各自从 x=0 贪心排、排不下就停 → 每个交界处都是"上一条边的剩尾（0–27px）+ 下一条边贴边起头"，
 * 拐角两侧各画各的，凸角上条带在角上断开、凹角上互相插进。片中（1007587825024425984）同一面崖是一整排连着垂的。
 * 补后：同高、首尾相接的崖边先连成崖带（cliffChains，按"陆在左"统一方向，闭环也认），整条崖带按弧长一次排
 * （makeFringe 原样），开放崖带剩尾两端各留一半、闭环把接口当一条普通缝、所有缝按同一比例伸缩吃掉剩尾
 * → 交界处只是普通缝（≤ gapMax×0.72）或被条带跨过；
 * 跨过拐角的条带在角点插一列顶点、按两面法线的角平分线外推，网格在角上连续折过去。
 */

/** 把崖边连成崖带：同 top、a/b 点 id 首尾相接。返回 [{segs:[{edge,a,b,s0,len}], closed, len, top, height}] */
export function cliffChains(edges) {
  const segs = edges.map((e) => {
    // 陆在左 ⇔ 水法线 = (tz,-tx)；coastEdges 的 a→b 按格点序，不一定是这个方向
    const flip = Math.abs(e.nx - e.tz) + Math.abs(e.nz + e.tx) > 1e-6;
    return { edge: e, a: flip ? e.b : e.a, b: flip ? e.a : e.b, len: e.len };
  });
  const byA = new Map();
  for (const g of segs) { if (!byA.has(g.a.id)) byA.set(g.a.id, []); byA.get(g.a.id).push(g); }
  const next = new Map(), claimed = new Set();
  for (const g of segs) {
    const n = (byA.get(g.b.id) || []).find((q) => q !== g && q.edge.top === g.edge.top && !claimed.has(q));
    if (n) { next.set(g, n); claimed.add(n); }
  }
  const seen = new Set(), out = [];
  const walk = (start) => {
    const list = []; let g = start;
    while (g && !seen.has(g)) { seen.add(g); list.push(g); g = next.get(g); }
    let s0 = 0;
    const chainSegs = list.map((q) => { const o = { edge: q.edge, a: q.a, b: q.b, s0, len: q.len }; s0 += q.len; return o; });
    out.push({ segs: chainSegs, closed: g === start && list.length > 1, len: s0, top: start.edge.top, height: start.edge.height });
  };
  for (const g of segs) if (!claimed.has(g) && !seen.has(g)) walk(g);   // 开放崖带：从没有前驱的那条起
  for (const g of segs) if (!seen.has(g)) walk(g);                       // 剩下的都是闭环
  return out;
}

/** 崖带上弧长 s（世界单位）处的点与水法线；s 恰在内部角点上时法线取两面角平分（miter） */
function chainAt(ch, s) {
  const { segs } = ch;
  let k = 0;
  if (ch.closed) s = ((s % ch.len) + ch.len) % ch.len;
  while (k < segs.length - 1 && s > segs[k].s0 + segs[k].len) k++;
  const g = segs[k], e = g.edge, t = Math.max(0, Math.min(g.len, s - g.s0));
  const ux = (g.b.x - g.a.x) / g.len, uz = (g.b.z - g.a.z) / g.len;
  let nx = e.nx, nz = e.nz;
  const near = (o) => Math.abs(s - o) < 1e-9;
  const j = near(g.s0) ? k - 1 : near(g.s0 + g.len) ? k + 1 : null;
  const nb = j === null ? null : segs[ch.closed ? (j + segs.length) % segs.length : j];
  if (nb && nb !== g) {
    const mx = nx + nb.edge.nx, mz = nz + nb.edge.nz, ml = Math.hypot(mx, mz);
    if (ml > 1e-6) { const d = Math.max(0.5, (mx * nx + mz * nz) / ml); nx = mx / ml / d; nz = mz / ml / d; }
  }
  return { x: g.a.x + ux * t, z: g.a.z + uz * t, nx, nz, ux, uz, seg: k };
}

/** 一条崖带上的冰帘（纯数据）。返回 {chain, fringe, pxToWorld, strips, foam}；fringe.items 的 x 是崖带弧长（片中 px） */
export function fringeStripsChain(ch, { seed = 5, lift = 0.01, arcSeg = 5 } = {}) {
  const px = ch.height / FACE_PX, L = ch.len / px;
  const fr = makeFringe({ x0: 0, x1: L, topY: 0, baseY: FACE_PX, scale: 1, seed });
  const its = fr.items;
  if (its.length > 1) {
    const end = () => its[its.length - 1].x + its[its.length - 1].w / 2, left = L - end();
    if (ch.closed) {
      // 闭环：接口那条缝按普通缝抽一个 g；所有缝按比例 f 伸缩把剩尾吃掉。f 偏大（剩尾够再放一条）就补一条再算
      const g = (MEASURED.gapMin + lcg(seed ^ 0x5bd1)() * (MEASURED.gapMax - MEASURED.gapMin)) * 0.72;
      const gapsOf = () => its.slice(1).map((it, i) => (it.x - it.w / 2) - (its[i].x + its[i].w / 2));
      let f = 0;
      for (let guard = 0; guard < 8; guard++) {
        const gs = gapsOf(), sum = gs.reduce((p, q) => p + q, 0), avail = sum + (L - end());
        f = avail / (sum + g);
        const src = its[(its.length * 7 + guard) % its.length];
        if (f <= 1.12 || L - end() < g + src.w) break;
        its.push({ ...src, x: end() + g + src.w / 2 });
      }
      const gs = gapsOf();
      let x = its[0].x + its[0].w / 2;
      for (let i = 1; i < its.length; i++) { x += gs[i - 1] * f; its[i].x = x + its[i].w / 2; x += its[i].w; }
    } else {
      // 开放崖带：缝保持 makeFringe 原样（3–20px×0.72），剩尾两端各留一半（两端是真的崖带尽头）
      its.forEach((it) => { it.x += left / 2; });
    }
  }
  const corners = [];
  for (let k = 1; k < ch.segs.length; k++) corners.push(ch.segs[k].s0 / px);
  if (ch.closed) corners.push(L, 0);
  const W = (u, v, out = lift) => { const p = chainAt(ch, u * px); return [p.x + p.nx * out, ch.height - v * px, p.z + p.nz * out]; };
  const strips = meshBuf(), foam = meshBuf();
  for (const it of its) {
    const r = Math.min(it.r, it.w / 2), len = it.y1 - it.y0, yEnd = it.y1 - r;
    const cols = [it.x - r];
    for (const c of corners) if (c > it.x - r + 1e-6 && c < it.x + r - 1e-6) cols.push(c);
    cols.push(it.x + r); cols.sort((a, b) => a - b);
    let prev = null;
    for (let k = 0; k <= 4; k++) {
      const y = it.y0 + (yEnd - it.y0) * (k / 4);
      const c = iceColor(len > 0 ? (y - it.y0) / len : 0);
      const row = cols.map((u) => strips.v(...W(u, y), c));
      if (prev) for (let i = 0; i + 1 < row.length; i++) strips.quad(prev[i], prev[i + 1], row[i + 1], row[i]);
      prev = row;
    }
    const cc = iceColor(1);
    const ctr = strips.v(...W(it.x, yEnd), iceColor(len > 0 ? (yEnd - it.y0) / len : 1));
    const arc = [];
    for (let k = 0; k <= arcSeg; k++) {
      const t = Math.PI * (k / arcSeg);
      arc.push(strips.v(...W(it.x - Math.cos(t) * r, yEnd + Math.sin(t) * r), cc));
    }
    for (let k = 0; k < arcSeg; k++) strips.tri(ctr, arc[k], arc[k + 1]);
    if (it.reachesWater && it.y1 > FACE_PX - 4) {
      const [x, , z] = W(it.x, FACE_PX, it.w * 0.28 * px), p = chainAt(ch, it.x * px);
      pushDisc(foam, x, 0.012, z, it.w * 0.75 * px, it.w * 0.28 * px * 1.6, [248, 252, 252], 0.9, 0.0, 10, p.ux, p.uz);
    }
  }
  return { chain: ch, fringe: fr, pxToWorld: px, strips: strips.toArrays(), foam: foam.toArrays() };
}

/**
 * 交界处缺口（片中 px）：崖带每个内部角点（闭环含接口）所在的"无冰区间"长度，被条带跨过记 0。
 * list 可以是 fringesForWorld 的结果（按崖带），也可以是补前那种逐边结果 [{edge, mesh:fringeStrips3D(...)}]
 * —— 后者按边在崖带里的位置/方向换算到崖带弧长，用来量补前数值。返回 {gaps:number[], inner:number[]}（inner = 普通缝）。
 */
export function junctionGaps(chains, list) {
  const res = { gaps: [], inner: [] }, key = (e) => e.cell + ':' + e.edge;
  for (const ch of chains) {
    const px = ch.height / FACE_PX, L = ch.len / px, iv = [];
    for (const ent of list) {
      if (ent.chain) {
        if (key(ent.chain.segs[0].edge) !== key(ch.segs[0].edge) || ent.chain.segs.length !== ch.segs.length) continue;
        for (const it of ent.mesh.fringe.items) iv.push([it.x - it.w / 2, it.x + it.w / 2]);
        continue;
      }
      const g = ch.segs.find((q) => key(q.edge) === key(ent.edge));
      if (!g) continue;
      const fwd = g.a.id === ent.edge.a.id, s0 = g.s0 / px, l = g.len / px;
      for (const it of ent.mesh.fringe.items) {
        const a = it.x - it.w / 2, b = it.x + it.w / 2;
        iv.push(fwd ? [s0 + a, s0 + b] : [s0 + l - b, s0 + l - a]);
      }
    }
    if (!iv.length) continue;
    iv.sort((p, q) => p[0] - q[0]);
    const free = [];
    for (let i = 1; i < iv.length; i++) free.push([iv[i - 1][1], iv[i][0]]);
    if (ch.closed) free.push([iv[iv.length - 1][1], iv[0][0] + L]);
    const js = [];
    for (let k = 1; k < ch.segs.length; k++) js.push(ch.segs[k].s0 / px);
    if (ch.closed) js.push(L);
    const used = new Set();
    for (const j of js) {
      const f = free.findIndex(([a, b]) => j >= a - 1e-6 && j <= b + 1e-6);
      res.gaps.push(f < 0 ? 0 : Math.max(0, free[f][1] - free[f][0]));
      if (f >= 0) used.add(f);
    }
    free.forEach(([a, b], i) => { if (!used.has(i) && b - a > 1e-6) res.inner.push(b - a); });
  }
  return res;
}

/**
 * 整个世界的冰帘：所有 ≥minTop 层的岩石崖边（玄武岩口径）先连成崖带，每条崖带一个 seed、整条一次排。
 * 返回 [{edge(崖带首边，兼容旧口径), edges, chain, mesh}]；perEdge:true 退回补前的逐边排布（只用于对照量测）。
 */
export function fringesForWorld(world, { minTop = 2, levelHeight = 0.5, seed = 5, perEdge = false } = {}) {
  const edges = cliffEdges(world, { minTop, levelHeight });
  if (perEdge) return edges.map((edge) => ({ edge, mesh: fringeStrips3D(edge, { seed: (seed * 131 + edge.cell * 7 + edge.edge * 3) | 0 }) }));
  return cliffChains(edges).map((chain) => {
    const e0 = chain.segs[0].edge;
    return { edge: e0, edges: chain.segs.map((g) => g.edge), chain, mesh: fringeStripsChain(chain, { seed: (seed * 131 + e0.cell * 7 + e0.edge * 3) | 0 }) };
  });
}

/**
 * 世界版覆盖率（结论③：岩石要露出来）。
 *   width：冰帘条宽合计 / 崖边总长（makeFringe 的排布口径，约 0.6）
 *   area ：冰帘面积 / 崖面面积（长短不一 + 圆头，约 0.3；片中 7.2% 是对整座岛包围盒算的，不可直接比）
 */
export function fringeCoverage(list) {
  let ice = 0, len = 0, iceA = 0, faceA = 0;
  for (const { edge, chain, mesh } of list) {
    const px = mesh.pxToWorld, l = chain ? chain.len : edge.len, h = chain ? chain.height : edge.height;
    len += l; faceA += l * h;
    for (const it of mesh.fringe.items) {
      ice += it.w * px;
      const r = Math.min(it.r, it.w / 2);
      iceA += (it.w * (it.y1 - it.y0 - r) + Math.PI * r * r / 2) * px * px;
    }
  }
  return { width: len > 0 ? ice / len : 0, area: faceA > 0 ? iceA / faceA : 0 };
}
