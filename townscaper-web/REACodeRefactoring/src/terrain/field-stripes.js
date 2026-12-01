// 第 61 批迁入（node 测试 + 浏览器冒烟）：原版 REACode src/fieldstripes.js → R src/terrain/field-stripes.js；量测常量与实现逐字保留，R 侧接线见 MODULE-REFACTOR-STATUS.md。
/**
 * fieldstripes.js — 田地的「人字纹」条带（暗条压在亮底上，±45°）
 *
 * 原文
 *   1798310423554658732 (2024-06-05) "（帖子无文字说明）" —— 纯画面。
 *   所以下面每个数都是从 1798310423554658732/f016.png（640×640）上量出来的。
 *
 * 为什么是「暗条压亮底」而不是「亮条压暗底」（这是先搞反过一次的地方）
 *   在田地中央 120×100 的块里做主色聚类，只有两簇、且色相/饱和度相同、只有明度差：
 *     亮底 rgb(187,204,138)  L*≈191.5   v=0.80   占多数（直方图 q0.5=183 以上那一侧）
 *     暗条 rgb(171,189,130)  L*≈176.7   v=0.745  占少数
 *   两簇 ΔL=14.8（≈7.7%），色相只差 ~3°（75°→79°）、饱和度 0.33→0.32。
 *   → 条带不是"另一种草色"，而是同一块地**压暗 0.928**。做法：stroke = base × 0.928，
 *     不要去调 hue/sat，否则会出现第二条色带（画面上没有）。
 *   判据来源：把 L>188 的像素涂白、L<180 涂黑，得到的二值图里**白是成片的底、黑是条**，
 *   条比底暗。反过来画会得到"亮条纹路"，与 f016 的观感相反。
 *
 * 几何（同一张 f016，逐行统计游程）
 *   水平扫描 285..425 × 410..560，暗游程 n=596 median 13px、亮游程 n=462 median 20px。
 *   条带与水平夹角 45°（二值图里所有条都是 ±45°，没有水平/垂直条），
 *   所以垂直条宽 W = 13/√2 ≈ 9.2 → 取 9px；条间距（亮游程）20/√2 ≈ 14px。
 *   条长 L：二值图上量 30–36px（放大 3 倍的掩膜里 90–110px）→ 取 27px = 3W。
 *   3:1 是标准 herringbone 的比例，不是巧合：3:1 的砖在 45° 旋转后正好得到
 *   目标图里的"人字/箭头"单元。
 *   行距 = (L+W)/√2 = 36/1.414 ≈ 25.5px（与实测 23px 周期吻合，差在抗锯齿的边缘像素）。
 *
 * 两种铺法都要留（量出来才知道是哪一种）
 *   chevron：相邻行相位**相反** → 箭头首尾相接成链；
 *   basket ：相邻行相位**相同** → 菱形/编织格。
 *   f016 的掩膜里箭头（Λ）在竖直方向连续重复，更像 chevron；
 *   但 lab 里两种都跑了同一套游程统计，用数字定，不靠眼睛定。
 */

/** 实测常量（全部取自 1798310423554658732/f016.png） */
export const FIELD = Object.freeze({
  base: [187, 204, 138], // 亮底（多数簇）
  stroke: [171, 189, 130], // 暗条 = base × 0.928，hue +3°
  darken: 0.928, // v 0.80 → 0.745
  hueShift: 3, // 75° → 79°（很小，别放大）
  w: 9, // 条宽（垂直），= 水平暗游程 13 / √2
  l: 27, // 条长 = 3W
  ang: Math.PI / 4, // ±45°
  // 字形格点（glyph 模式，最终采用）：sx/sy 由 lab 扫出来
  // sx54/sy27 → 暗 13 / 亮 18（目标 13 / 20），是 15 组里误差最小的
  sx: 54,
  sy: 27,
  // 链距（chevron 模式用；这版没采用，留作对照）
  dv: 23,
  // 目标统计：水平扫描下的暗/亮游程中位数
  target: { darkMedian: 13, lightMedian: 20 },
});

const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;

/** 由实测的压暗系数推出条带色（避免手填导致色相漂移） */
export function strokeColor(base = FIELD.base, k = FIELD.darken) {
  return base.map((v) => Math.round(v * k));
}

/** 格点几何：给 lab 打印与扫描用 */
export function lattice(opts = {}) {
  const w = opts.w ?? FIELD.w;
  const l = opts.l ?? FIELD.l;
  const pv = opts.pv ?? FIELD.dv;
  return { w, l, pv, gapV: +(pv - w).toFixed(1), legDx: +(l * Math.cos(FIELD.ang)).toFixed(1) };
}

/**
 * 铺条带：**之字链**（不是格点方阵）。
 *
 * 为什么改过两次
 *   ① 第一版按 (L+W)/√2 的节距紧贴铺满 → 亮游程只有 13px（目标 20），画面是"满条纹"，
 *      与 f016 那种"稀条压亮底"完全不是一回事。
 *   ② 第二版改成 (du,dv) 格点、沿条方向也留 14px 缝 → 游程统计对上了（暗12/亮20），
 *      但画出来是一根根**互不相连的短棍**、等距散点。f016 的掩膜里条是**尖对尖接成
 *      连续人字链**的（Λ 一个接一个），格点方阵做不到这件事，因为 ±45 两种方向的中心
 *      被摆在同一个格子上时，它们只会交叉、不会共用端点。
 *   → 所以改成直接生成"链"：一条链是若干条腿首尾相接，腿在 ±45 交替，
 *     每条腿的起点 = 上一条腿的终点。链与链之间按 pv 层叠、按 stagger 错开半腿，
 *     上一条链的峰正好落进下一条链的谷里 —— 这才是 herringbone 的观感来源。
 *
 * 参数（都可从实测反推）
 *   w  条宽（垂直）= 9px        ← 水平暗游程 13 ÷ √2
 *   l  腿长 = 27px = 3w          ← 掩膜上量 30–36px，含抗锯齿取 3w
 *   pv 链距 = 23px               ← 水平亮游程 20 ÷ √2 ≈ 14px 的法向缝 + w
 *   stagger 相邻链的水平错位 = 半个周期（一条腿的 dx）
 * @param {{x0,y0,x1,y1}} box 覆盖矩形
 * @param {object} opts {w,l,pv,stagger,seed,jitter,mode:'chevron'|'ladder'}
 */
export function buildStripes(box, opts = {}) {
  const w = opts.w ?? FIELD.w;
  const l = opts.l ?? FIELD.l;
  const pv = opts.pv ?? FIELD.dv;
  const ang = opts.ang ?? FIELD.ang;
  const mode = opts.mode ?? 'chevron';
  const jitter = opts.jitter ?? 1.2;
  let seed = (opts.seed ?? 11) | 0;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const strokes = [];
  const dx0 = l * Math.cos(ang);
  const hy0 = l * Math.sin(ang);

  // ---- glyph 模式：格点上一枚枚独立的「Λ」字（腿 ±45 共顶点）----
  // 为什么还要这个模式：之字链（chevron）扫出来的亮游程最多只有 14px，
  // 目标 20px —— 链是连续的，任意一条水平线都会切到很多腿，缝被填掉了。
  // 目标图里 Λ 之间是**留白的**（掩膜上 Λ 周围有 ~14–20px 亮底），所以是
  // 「独立字形 + 格点」而不是「连续链」。sx/sy 由 lab 扫描定。
  if (mode === 'glyph') {
    const sx = opts.sx ?? FIELD.sx;
    const sy = opts.sy ?? FIELD.sy;
    const nx = Math.ceil((box.x1 - box.x0) / sx) + 2;
    const ny = Math.ceil((box.y1 - box.y0) / sy) + 2;
    const ox = (box.x0 + box.x1) / 2;
    const oy = (box.y0 + box.y1) / 2;
    for (let j = -ny; j <= ny; j++) {
      for (let i = -nx; i <= nx; i++) {
        const ax = ox + i * sx + (j & 1 ? sx * 0.5 : 0);
        const ay = oy + j * sy;
        // 一枚 Λ：从顶点向左下、右下各一条腿
        for (const sgn of [-1, 1]) {
          strokes.push({
            cx: ax + (sgn * dx0) / 2,
            cy: ay + hy0 / 2,
            a: (sgn * Math.PI) / 4,
            w: w + (rnd() - 0.5) * jitter,
            l: l + (rnd() - 0.5) * jitter * 2,
          });
        }
      }
    }
    return { strokes, lattice: { w, l, sx, sy, glyph: true } };
  }

  const dx = l * Math.cos(ang);   // 一条腿在 x 上的推进 = 19.1
  const hy = l * Math.sin(ang);   // 一条腿在 y 上的高差 = 19.1
  // ladder：链条不交替升降（全是斜向平行条）；chevron：交替升降成之字
  const stagger = opts.stagger ?? (mode === 'chevron' ? dx : dx * 2);
  const cx0 = (box.x0 + box.x1) / 2;
  const cy0 = (box.y0 + box.y1) / 2;
  const reachY = (box.y1 - box.y0) / 2 + hy * 2;
  const reachX = (box.x1 - box.x0) / 2 + dx * 3;
  const nBand = Math.ceil(reachY / pv) + 1;
  for (let k = -nBand; k <= nBand; k++) {
    const y0 = cy0 + k * pv;
    const startX = (k & 1 ? cx0 + stagger : cx0) - reachX;
    const nLeg = Math.ceil((reachX * 2) / dx) + 2;
    let px = startX;
    let py = y0;
    let rise = 1;
    for (let m = 0; m < nLeg; m++) {
      const ex = px + dx;
      const ey = mode === 'chevron' ? py - rise * hy : py - hy;
      strokes.push({
        cx: (px + ex) / 2,
        cy: (py + ey) / 2,
        a: Math.atan2(ey - py, ex - px),
        w: w + (rnd() - 0.5) * jitter,
        l: l + (rnd() - 0.5) * jitter * 2,
      });
      px = ex;
      py = ey;
      if (mode === 'chevron') rise = -rise;
    }
  }
  return { strokes, lattice: { w, l, pv, dx, hy, stagger } };
}

/** 把条带画进 ctx（调用方负责 clip 到陆地） */
export function drawStripes(ctx, strokes, opts = {}) {
  const col = opts.color ?? strokeColor(opts.base ?? FIELD.base, opts.darken ?? FIELD.darken);
  ctx.save();
  if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
  ctx.fillStyle = rgb(col);
  for (const s of strokes) {
    ctx.save();
    ctx.translate(s.cx, s.cy);
    ctx.rotate(s.a);
    ctx.fillRect(-s.l / 2, -s.w / 2, s.l, s.w);
    ctx.restore();
  }
  ctx.restore();
}

/** 矩形裁剪（Sutherland–Hodgman），用于把条带收进陆地多边形 */
export function clipToPoly(ctx, poly) {
  ctx.beginPath();
  poly.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.clip();
}

/** 与 shorefoam 同构的演示岛（扁平、只用来放纹理） */
export function demoIsland(cx, cy, R, n = 46, seed = 7) {
  const h1 = (x) => {
    const s = Math.sin(x * 12.9898) * 43758.5453;
    return s - Math.floor(s);
  };
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const h = h1(i * 97 + seed);
    const r = R * (0.78 + 0.3 * h + 0.1 * Math.sin(a * 2.7 + seed));
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.66 });
  }
  return pts;
}

/** 游程统计（判据与量测 f016 时完全一致：L<184 = 暗条） */
export function runStats(imageData, thr = 184) {
  const { data, width, height } = imageData;
  const L = (i) => 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  const dark = [];
  const light = [];
  for (let y = 0; y < height; y++) {
    let cur = null;
    let n = 0;
    for (let x = 0; x < width; x++) {
      const l = L((y * width + x) * 4);
      if (l > 205) {
        // 出田地（水面/沙/岩石）
        if (cur === 'D') dark.push(n);
        else if (cur === 'L') light.push(n);
        cur = null;
        n = 0;
        continue;
      }
      const c = l < thr ? 'D' : 'L';
      if (c === cur) n++;
      else {
        if (cur === 'D') dark.push(n);
        else if (cur === 'L') light.push(n);
        cur = c;
        n = 1;
      }
    }
  }
  const med = (a) => (a.length ? a.slice().sort((p, q) => p - q)[a.length >> 1] : 0);
  const filt = (a) => a.filter((x) => x >= 3 && x <= 80);
  return {
    darkN: dark.length,
    lightN: light.length,
    darkMedian: med(filt(dark)),
    lightMedian: med(filt(light)),
  };
}

/** 同机位像素差异百分比 */
export function pixelDiff(a, b) {
  let d = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (Math.abs(a[i] - b[i]) > 6 || Math.abs(a[i + 1] - b[i + 1]) > 6) d++;
  }
  return (100 * d) / (a.length / 4);
}
