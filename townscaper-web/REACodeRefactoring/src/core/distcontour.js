/**
 * distcontour.js（重构自 townscaper-web/REACode/src/distcontour.js，对应 REACode/contourlab.html 与 distcontourlab.html；算法与常数原样保留）— 距离场等值线：把"到边界多远"画成一圈圈发光线
 *
 * ── 原文 ─────────────────────────────────────────────────────────────────
 *   902103473365417984（2017-08-28）
 *   "Ok, one more visualization. Distances this time. I really should get back
 *    to proper work now"
 *   → 只说明这是"距离可视化"，是调试屏，不是游戏画面。2017 年那批 Bad North
 *     可视化截图之一（同批还有 913407568730615808 / 978194866520944641）。
 *
 * ── 帧实测（420×420 · 902103473365417984 f007，4× 放大复核）──────────────
 *   ① 线是**等距等值线**，不是描边。沿垂直方向切过岸线外侧那组平行线：
 *        y=187–188 峰 (232,254,240)/(234,255,250)
 *        y=193–194 峰 (217,233,234)/(236,248,248)
 *      两条线**中心距 6px**，也就是说 1 个等值步长在屏幕上是 6px。
 *   ② 开阔地那组线间距 22px（x=130 竖切：峰在 207 与 229）。同一个距离场，
 *      间距随地势/透视从 6px 张开到 22px —— 说明等值线是**世界空间定间隔**，
 *      不是屏幕空间等距，写死 6px 只在岸边对。
 *   ③ 核心 1px，色 (234,255,250) 偏绿白（和这条片子水线白 239,255,246 同族，
 *      说明这套调试线复用了同一个白）。核心两侧各 1px 降到 ~(198,220,218)，
 *      再外还有约 3px 的**叠加晕**（相邻像素抬 10–20 灰阶）→ 是 additive 叠的。
 *   ④ 底色地面 (151,173,177)，线核心比地面亮 +83 灰阶，靠"亮"而不是"色"读出来。
 *
 * ── 为什么这样写 ────────────────────────────────────────────────────────
 *   · 距离场用 **3-4 chamfer 两趟扫描**，不用 BFS/EDT：等值线要的是"整格量化"，
 *     欧氏 EDT 会让 45° 方向的线在整数级上抖成台阶（第一版就是这样，
 *     斜边上的线宽在 1px / 3px 之间跳）。
 *   · 等值线用 **marching squares 按 4 个格角组合查表**，而不是逐像素判断
 *     `round(d) == level`：后者在等值线斜过格子时会出现"点状虚线"。
 *   · 每级等值线**先画晕再画芯**，晕用 `lighter` 合成，芯用 source-over。
 *     顺序反了（先芯后晕）会把芯冲淡到 (200,220,218) 那一档，实测峰就没了。
 *   · 等值步长按**格**计（默认 1 格），像素步长 = 间隔 × 格子尺寸，
 *     这样地势一压缩就自动从 6px 张到 22px，和 ② 的观察一致。
 */

import { distanceField } from './distance-isolines.js';
import { pointInQuad } from './spatial.js';

export const MEASURED = {
  ref: [420, 420],
  pitchNear: 6,        // 岸边那组的相邻等值线间距（px；两线峰在 y=187.5 / 193.5）
  pitchOpen: 22,       // 开阔地那组（px）
  core: [234, 255, 250],
  coreW: 2,        // 实测核心 2px（y=187,188 两行都在 +76）
  aa: [198, 220, 218],
  haloW: 2,
  haloGain: 0.28,      // 晕的相对亮度（叠加；实测线间那档只抬 +18 灰阶）
  base: [151, 173, 177],
  lift: 83,            // 核心相对地面的灰阶提升
  intervalCells: 1,
};

const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/**
 * 3-4 chamfer 距离变换。occ 里 1 = 实心（距离 0），0 = 空。
 * 距离单位 = 格；对角步长取 1.4142（不用 3/4 的近似，等值线会看出来）。
 */
export function chamfer(occ, w, h) {
  const D = new Float32Array(w * h);
  const BIG = 1e9;
  for (let i = 0; i < w * h; i++) D[i] = occ[i] ? 0 : BIG;
  const a = 1, b = Math.SQRT2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      let d = D[i];
      if (x > 0) d = Math.min(d, D[i - 1] + a);
      if (y > 0) d = Math.min(d, D[i - w] + a);
      if (x > 0 && y > 0) d = Math.min(d, D[i - w - 1] + b);
      if (x < w - 1 && y > 0) d = Math.min(d, D[i - w + 1] + b);
      D[i] = d;
    }
  }
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      let d = D[i];
      if (x < w - 1) d = Math.min(d, D[i + 1] + a);
      if (y < h - 1) d = Math.min(d, D[i + w] + a);
      if (x < w - 1 && y < h - 1) d = Math.min(d, D[i + w + 1] + b);
      if (x > 0 && y < h - 1) d = Math.min(d, D[i + w - 1] + b);
      D[i] = d;
    }
  }
  return D;
}

/** 格点周围距离场的双线性采样（格坐标）。 */
export function sampleField(F, w, h, x, y) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  if (x0 < 0 || y0 < 0 || x0 >= w - 1 || y0 >= h - 1) return 0;
  const fx = x - x0, fy = y - y0;
  const i = y0 * w + x0;
  const a = F[i], b = F[i + 1], c = F[i + w], d = F[i + w + 1];
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}

/**
 * marching squares 单级等值线。
 * 返回线段数组 [[x0,y0,x1,y1]]（格坐标，未乘格子尺寸）。
 * 4 个格角的 16 种组合全部覆盖，鞍点（5/10）用中心值决定走向。
 */
export function marchingSquares(F, w, h, iso, valid = null) {
  const segs = [];
  const grab = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : F[y * w + x]);
  for (let y = 0; y < h - 1; y++) {
    for (let x = 0; x < w - 1; x++) {
      // valid（第 58 批）：四角有一个在世界外就不出线 —— 世界边界不是等值线的来源
      if (valid && !(valid[y * w + x] && valid[y * w + x + 1] && valid[(y + 1) * w + x] && valid[(y + 1) * w + x + 1])) continue;
      const a = grab(x, y), b = grab(x + 1, y), c = grab(x + 1, y + 1), d = grab(x, y + 1);
      let idx = 0;
      if (a >= iso) idx |= 1;
      if (b >= iso) idx |= 2;
      if (c >= iso) idx |= 4;
      if (d >= iso) idx |= 8;
      if (idx === 0 || idx === 15) continue;
      const top = () => [x + (iso - a) / (b - a), y];
      const bot = () => [x + (iso - d) / (c - d), y + 1];
      const lef = () => [x, y + (iso - a) / (d - a)];
      const rig = () => [x + 1, y + (iso - b) / (c - b)];
      switch (idx) {
        case 1: case 14: segs.push([...lef(), ...top()]); break;
        case 2: case 13: segs.push([...top(), ...rig()]); break;
        case 3: case 12: segs.push([...lef(), ...rig()]); break;
        case 4: case 11: segs.push([...rig(), ...bot()]); break;
        case 6: case 9:  segs.push([...top(), ...bot()]); break;
        case 7: case 8:  segs.push([...lef(), ...bot()]); break;
        case 5: { // 鞍点：a,c 在内
          const mid = (a + b + c + d) / 4;
          if (mid < iso) { segs.push([...lef(), ...top()]); segs.push([...rig(), ...bot()]); }
          else { segs.push([...lef(), ...bot()]); segs.push([...top(), ...rig()]); }
          break;
        }
        case 10: { // 鞍点：b,d 在内
          const mid = (a + b + c + d) / 4;
          if (mid < iso) { segs.push([...top(), ...rig()]); segs.push([...lef(), ...bot()]); }
          else { segs.push([...lef(), ...top()]); segs.push([...rig(), ...bot()]); }
          break;
        }
        default: break;
      }
    }
  }
  return segs;
}

/** 多级：level = interval, 2*interval, ... 直到 field 最大值。 */
export function isoLines(F, w, h, opt = {}) {
  const interval = opt.interval ?? MEASURED.intervalCells;
  const max = opt.max ?? 64;
  const from = opt.from ?? interval;
  const out = [];
  for (let lv = from; lv <= max; lv += interval) {
    const segs = marchingSquares(F, w, h, lv, opt.valid ?? null);
    if (segs.length) out.push({ level: lv, segs });
  }
  return out;
}

/**
 * 画等值线：先叠加晕，再画核心。
 * @param {object} opt cell=格子像素尺寸, haloW/haloGain/core 可覆盖实测值
 */
export function drawContours(ctx, lines, opt = {}) {
  const cell = opt.cell ?? 6;
  const haloW = (opt.haloW ?? MEASURED.haloW);
  const coreW = (opt.coreW ?? MEASURED.coreW) * (opt.coreScale ?? 1);
  const haloAlpha = opt.haloGain ?? MEASURED.haloGain;
  const core = opt.core ?? MEASURED.core;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // ① 晕（additive）
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgb(core, haloAlpha);
  ctx.lineWidth = haloW * (opt.haloScale ?? 1);
  for (const L of lines) {
    ctx.beginPath();
    for (const s of L.segs) {
      ctx.moveTo(s[0] * cell, s[1] * cell);
      ctx.lineTo(s[2] * cell, s[3] * cell);
    }
    ctx.stroke();
  }

  // ② 芯
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = rgb(core, 1);
  ctx.lineWidth = coreW;
  for (const L of lines) {
    ctx.beginPath();
    for (const s of L.segs) {
      ctx.moveTo(s[0] * cell, s[1] * cell);
      ctx.lineTo(s[2] * cell, s[3] * cell);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** 统计等值线段总长（格为单位），用来做"线量"回归。 */
export function totalLength(lines) {
  let n = 0;
  for (const L of lines) {
    for (const s of L.segs) n += Math.hypot(s[2] - s[0], s[3] - s[1]);
  }
  return n;
}

/* ── 重构补充：接到 R 的世界（格网 → 栅格 → 距离场 → 世界坐标等值线）───────────── */

/* 第 58 批（approxa）：世界边界不出线。
 * 原版（REACode/distcontourlab.html）的源只有岛（occ=inIsland），画幅边既不是源、也不画线。
 * 补前 R 的 worldRaster 把"世界外（栅格里不属于任何格的 pad 区）"也记成源 → 陆地碰到世界边缘处长出一排平行于
 * 世界边界的等值线（距边界 1、2、3… 格）；source='built' 时 pad 区还会从建筑一路往世界外扩线；
 * edt 口径则把画幅外一圈当源。补后：世界外不当源（boundary:'none'，默认），marching squares 跳过任一角在世界外
 * 的方格（valid），edt 走 distanceField(frame:false)。boundary:'source' 保留补前口径只作对照。
 */

/**
 * 距离场二选一：
 *   'chamfer'（默认，原帖口径）—— 整格量化，45° 方向不抖台阶；边界外不当源。
 *   'edt'     —— 复用 core/distance-isolines.distanceField 的精确 EDT（frame 默认 true 时把画幅外一圈当成距离 0 的源，
 *                图边也会长出一圈等值线；worldContours 传 frame:false。原帖说过 EDT 斜边会抖，这里只作对照）。
 * @param {ArrayLike<number>} occ 1 = 实心（距离 0）
 */
export function distanceGrid(occ, w, h, { method = 'chamfer', frame = true } = {}) {
  if (method === 'edt') {
    const mask = Array.from(occ, (v) => !v);
    return distanceField(mask, { w, h, frame }).dist;
  }
  return chamfer(occ, w, h);
}

const topOf = (world, id) => { const m = world.solid[id]; return m === 0 ? 0 : 32 - Math.clz32(m); };

/**
 * 把 R 的 World 栅格化成 occ + 高度图。res = 每世界单位多少栅格。
 * 帖子 902103473365417984 是"到边界多远"：默认 source='shore' —— 水格/岛外是 0，等值线一圈圈往岛内走；
 * source='built' 则以"有建筑的格"为源，等值线在空地上往外扩（同一批调试屏的另一种读法）。
 * boundary：'none'（默认，第 58 批）世界外不当源；'source' 补前口径（世界外也是距离 0 的源，只作对照）。
 * @returns {{w,h,res,x0,z0,occ:Uint8Array,top:Uint8Array,cellOf:Int32Array,valid:Uint8Array}}  valid = 栅格点在世界格内
 */
export function worldRaster(world, { res = 2, source = 'shore', pad = 1, boundary = 'none' } = {}) {
  const cells = world.grid.cells;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const c of cells) for (const p of c.pts) { x0 = Math.min(x0, p.x); z0 = Math.min(z0, p.z); x1 = Math.max(x1, p.x); z1 = Math.max(z1, p.z); }
  x0 -= pad; z0 -= pad; x1 += pad; z1 += pad;
  const w = Math.max(2, Math.ceil((x1 - x0) * res)), h = Math.max(2, Math.ceil((z1 - z0) * res));
  const occ = new Uint8Array(w * h), top = new Uint8Array(w * h), cellOf = new Int32Array(w * h).fill(-1);
  for (const c of cells) {
    let bx0 = Infinity, bz0 = Infinity, bx1 = -Infinity, bz1 = -Infinity;
    for (const p of c.pts) { bx0 = Math.min(bx0, p.x); bz0 = Math.min(bz0, p.z); bx1 = Math.max(bx1, p.x); bz1 = Math.max(bz1, p.z); }
    const gx0 = Math.max(0, Math.floor((bx0 - x0) * res)), gx1 = Math.min(w - 1, Math.ceil((bx1 - x0) * res));
    const gz0 = Math.max(0, Math.floor((bz0 - z0) * res)), gz1 = Math.min(h - 1, Math.ceil((bz1 - z0) * res));
    const t = topOf(world, c.id);
    for (let gz = gz0; gz <= gz1; gz++) for (let gx = gx0; gx <= gx1; gx++) {
      const i = gz * w + gx;
      if (cellOf[i] >= 0) continue;
      if (!pointInQuad(c.pts, x0 + (gx + 0.5) / res, z0 + (gz + 0.5) / res)) continue;
      cellOf[i] = c.id; top[i] = t;
    }
  }
  for (let i = 0; i < w * h; i++) {
    const c = cellOf[i], t = top[i];
    if (source === 'built') occ[i] = c >= 0 && t > 0 && ((world.rock[c] >> (t - 1)) & 1) === 0 ? 1 : 0;
    else occ[i] = (c < 0 ? boundary === 'source' : t === 0) ? 1 : 0;
  }
  const valid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) valid[i] = cellOf[i] >= 0 ? 1 : 0;
  return { w, h, res, x0, z0, occ, top, cellOf, valid };
}

/**
 * 世界版等值线：栅格距离场 → marching squares → 世界坐标线段（y 贴在所在格顶面上方一点）。
 * 等值步长按世界单位给（帖子结论②：世界空间定间隔，透视自然把 6px 张到 22px）。
 * @returns {{raster, field:Float32Array, lines:Array<{level:number,segs:number[][]}>, segments:Float32Array, levels:number[], length:number}}
 *   segments：每 6 个数一段 (x,y,z,x,y,z)，直接喂 LineSegments。length 以世界单位计。
 */
export function worldContours(world, { res = 2, interval = 1, maxLevel = 12, source = 'shore', method = 'chamfer', levelHeight = 0.5, lift = 0.03, boundary = 'none' } = {}) {
  const raster = worldRaster(world, { res, source, boundary });
  const { w, h, x0, z0, top } = raster;
  const legacy = boundary === 'source';
  const field = distanceGrid(raster.occ, w, h, { method, frame: legacy });
  // 距离场单位是"栅格"，换成世界单位再取等值（res 改了，线距不变）
  const lines = isoLines(field, w, h, { interval: interval * res, max: maxLevel * res, from: interval * res, valid: legacy ? null : raster.valid });
  const pts = [];
  let length = 0;
  const yAt = (gx, gy) => {
    const ix = Math.min(w - 1, Math.max(0, Math.round(gx))), iy = Math.min(h - 1, Math.max(0, Math.round(gy)));
    return top[iy * w + ix] * levelHeight + lift;
  };
  // 栅格采样点在格心（+0.5）
  const X = (gx) => x0 + (gx + 0.5) / res, Z = (gy) => z0 + (gy + 0.5) / res;
  for (const L of lines) {
    for (const sg of L.segs) {
      const ax = X(sg[0]), az = Z(sg[1]), bx = X(sg[2]), bz = Z(sg[3]);
      const y = Math.max(yAt(sg[0], sg[1]), yAt(sg[2], sg[3]));
      pts.push(ax, y, az, bx, y, bz);
      length += Math.hypot(bx - ax, bz - az);
    }
  }
  return { raster, field, lines, segments: new Float32Array(pts), levels: lines.map((l) => l.level / res), length };
}
