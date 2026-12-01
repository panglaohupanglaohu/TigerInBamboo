/**
 * chart-tight-pack.js — r57 · REACode engine/spritepack.js 缺口「填充率 < 0.5」。
 *
 * 1593215065423245313 原文（spritepack 同帖）："sorting UV-charts by size, then placing them radially"——
 *   原作是径向放置；uv-charts.js 的 radialChartPack 忠实迁了它，但在 Bad North 式低模地形上
 *   （几百上千片侧墙小条带、UV 投影基任意朝向）典型填充只有 ~0.28。
 * 1478114309263839244（共享 Atlas / 精灵页）：烘焙页要放进同一张图集，页越紧越省纹素。
 *
 * 这里是同一输出口径的**紧打包**（不是原作算法，是补缺口的工程做法，xatlas / Blender「紧凑」打包同类）：
 *   1. 最小外接矩形对齐：每片的 UV 先绕凸包选面积最小的外接矩形方向转正（旋转卡壳）——斜放的墙条不再占一整块斜包围盒；
 *   2. 保守栅格足迹：三角 / 格子 SAT 触碰即占（与 radialChartPack 'raster' 同一判定，保证 0 重叠）；
 *   3. 单侧膨胀 [0, gap]²：两片足迹不相交 ⇔ 核心格之差 ∉ [-gap, gap]² ⇔ 两片之间至少空 gap 格。
 *      （径向版是两侧各膨胀 gap，等于两片之间空 2·gap 格；这里 gap 语义 = 片间空格数。烘焙 gutter 需要 ≤ gap·texels/cell 像素。）
 *   4. 位图左下优先放置（bottom-left first fit）：按面积从大到小，4 个 90° 朝向里取最低（再最左）的空位；
 *      页宽在 √(足迹总格数) 附近试几档，取 fill 最高的一档（确定性）。
 * 返回与 radialChartPack 同形：{ placements, uv(triId), bounds{minX,minY,maxX,maxY,side}, fill, texelScale, _placedTris }，
 * 所以 uv-bake.js 的 bakeChartPage 与 uv-charts.js 的 countChartOverlaps 直接可用。纯函数，不 import three。
 */

// 触碰判定容差：恰好贴着格边（含浮点误差 ≤1e-10）不算占格；countChartOverlaps 的「贴边不算重叠」容差是 1e-9，仍保证 0 重叠。
const EPS = 1e-10;

function hull(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

/** 旋转卡壳：凸包每条边方向试一次，返回外接矩形面积最小的转角（弧度，点要转 -angle 才对齐 x 轴）。 */
export function minAreaRectAngle(pts) {
  const h = hull(pts);
  if (h.length < 3) return 0;
  let best = Infinity, ang = 0;
  for (let i = 0; i < h.length; i++) {
    const a = h[i], b = h[(i + 1) % h.length], th = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(th), s = Math.sin(th);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of h) { const x = p[0] * c + p[1] * s, y = -p[0] * s + p[1] * c; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const area = (x1 - x0) * (y1 - y0);
    if (area < best - 1e-12) { best = area; ang = th; }
  }
  return ang;
}

function triTouchesCell(t, x, y, cell) {
  const bx0 = x * cell, by0 = y * cell, bx1 = bx0 + cell, by1 = by0 + cell;
  for (let i = 0; i < 3; i++) {
    const p = t[i], q = t[(i + 1) % 3], nx = -(q[1] - p[1]), ny = q[0] - p[0];
    const pt = [t[0][0] * nx + t[0][1] * ny, t[1][0] * nx + t[1][1] * ny, t[2][0] * nx + t[2][1] * ny];
    const pb = [bx0 * nx + by0 * ny, bx1 * nx + by0 * ny, bx1 * nx + by1 * ny, bx0 * nx + by1 * ny];
    if (Math.max(...pb) <= Math.min(...pt) + EPS * Math.hypot(nx, ny) || Math.min(...pb) >= Math.max(...pt) - EPS * Math.hypot(nx, ny)) return false;
  }
  return true;
}

/** 一片在某朝向下的足迹：局部三角（左下格对齐到 (0,0)）、核心格、单侧膨胀后的格（按行排好便于快速拒绝）。 */
function footprint(tris, cell, gap) {
  let mx = Infinity, my = Infinity;
  for (const t of tris) for (const p of t) { mx = Math.min(mx, p[0]); my = Math.min(my, p[1]); }
  // 左下角正好压在格角上：轴对齐的条带不会因为跨半格多占一行 / 一列
  const ox = mx, oy = my;
  const local = tris.map((t) => t.map((p) => [p[0] - ox, p[1] - oy]));
  const core = new Set();
  let w = 0, h = 0;
  for (const t of local) {
    const xs = t.map((p) => p[0]), ys = t.map((p) => p[1]);
    const x0 = Math.max(0, Math.floor(Math.min(...xs) / cell)), x1 = Math.floor(Math.max(...xs) / cell), y0 = Math.max(0, Math.floor(Math.min(...ys) / cell)), y1 = Math.floor(Math.max(...ys) / cell);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) if (!core.has(y * 65536 + x) && triTouchesCell(t, x, y, cell)) core.add(y * 65536 + x);
  }
  const cells = new Set();
  for (const k of core) { const x = k % 65536, y = (k / 65536) | 0; for (let dy = 0; dy <= gap; dy++) for (let dx = 0; dx <= gap; dx++) cells.add((y + dy) * 65536 + x + dx); }
  const list = [...cells].map((k) => [k % 65536, (k / 65536) | 0]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  for (const [x, y] of list) { w = Math.max(w, x + 1); h = Math.max(h, y + 1); }
  return { local, cells: list, core: core.size, w, h, row0: list.length && list[0][1] === 0 ? list[0][0] : 0 };
}

function packOnce(items, width, maxHeight) {
  // occ：占用位图；first[y]：第 y 行最左空格（只增不减），整行占满的前缀行由 floor 跳过
  let H = 64, occ = new Uint8Array(width * H), first = new Int32Array(H), floor = 0, usedH = 0, usedW = 0;
  const grow = (need) => {
    if (need <= H) return;
    let nh = H; while (nh < need) nh *= 2;
    const o = new Uint8Array(width * nh); o.set(occ); occ = o;
    const f = new Int32Array(nh); f.set(first); first = f; H = nh;
  };
  const fits = (fp, gx, gy) => { for (const [x, y] of fp.cells) if (occ[(y + gy) * width + x + gx]) return false; return true; };
  const out = [];
  for (const it of items) {
    let best = null;
    for (const fp of it.options) {
      if (fp.w > width) continue;
      const lim = best ? best.gy : Infinity, r0 = fp.row0;
      for (let gy = floor; gy <= lim && gy < maxHeight; gy++) {
        grow(gy + fp.h);
        let hit = -1;
        // 第 0 行最左足迹格 r0 必须落在空格上 → gx ≥ first[gy] - r0
        for (let gx = Math.max(0, first[gy] - r0); gx + fp.w <= width; gx++) if (!occ[gy * width + gx + r0] && fits(fp, gx, gy)) { hit = gx; break; }
        if (hit >= 0) { if (!best || gy < best.gy || (gy === best.gy && hit < best.gx)) best = { fp, gx: hit, gy }; break; }
      }
    }
    if (!best) return null;
    const { fp, gx, gy } = best;
    grow(gy + fp.h);
    for (const [x, y] of fp.cells) occ[(y + gy) * width + x + gx] = 1;
    for (let y = gy; y < gy + fp.h; y++) { let f = first[y]; while (f < width && occ[y * width + f]) f++; first[y] = f; }
    usedH = Math.max(usedH, gy + fp.h); usedW = Math.max(usedW, gx + fp.w);
    while (floor < H && first[floor] >= width) floor++;
    out.push({ it, fp, gx, gy });
  }
  return { out, usedW, usedH };
}

/**
 * 紧打包。charts 来自 uv-charts.js buildCharts（只读）。
 * cell：占用栅格边长（世界单位）；gap：片间至少空几格（整数 ≥ 0）；widths：页宽试探倍数（相对 √足迹格数）；
 * order：'area'（默认）| 'height' | 'cells' 排序键。
 * 默认 cell .04 × gap 2 = 片间 ≥ 0.08 世界单位（与 radialChartPack({cell:.04,gap:1}) 两侧膨胀的片间空隙相同），
 * uv-bake 典型页（混合网格 radius 6）填充 ≈ 0.54；同空隙的径向版 ≈ 0.50 且慢 4 倍以上；旧默认（.1 / gap 1 径向）≈ 0.28。
 */
export function tightChartPack(charts, { cell = 0.04, gap = 2, align = true, widths = [0.96, 1.04, 1.12], order = 'area' } = {}) {
  if (!Array.isArray(charts) || !charts.length) throw new RangeError('charts required');
  if (!(cell > 0) || !Number.isInteger(gap) || gap < 0 || !Array.isArray(widths) || !widths.length || !widths.every((v) => v > 0) || !['area', 'height', 'cells'].includes(order)) throw new RangeError('invalid tight pack options');
  const rot = (p, r) => (r === 0 ? p : r === 1 ? [-p[1], p[0]] : r === 2 ? [-p[0], -p[1]] : [p[1], -p[0]]);
  const items = [...charts].sort((a, b) => b.area - a.area || a.id - b.id).map((c) => {
    let base = c.triangles.map((t) => c.uv.get(t));
    const ang = align ? minAreaRectAngle(base.flat()) : 0;
    if (ang) { const cs = Math.cos(ang), sn = Math.sin(ang); base = base.map((t) => t.map((p) => [p[0] * cs + p[1] * sn, -p[0] * sn + p[1] * cs])); }
    const options = [0, 1, 2, 3].map((r) => ({ r, ...footprint(base.map((t) => t.map((p) => rot(p, r))), cell, gap) }));
    return { chart: c, ang, options };
  });
  const key = (it) => order === 'height' ? Math.min(...it.options.map((o) => Math.max(o.w, o.h))) : order === 'cells' ? it.options[0].cells.length : it.chart.area;
  items.sort((a, b) => key(b) - key(a) || b.chart.area - a.chart.area || a.chart.id - b.chart.id);
  let total = 0, maxW = 0;
  for (const it of items) { total += Math.min(...it.options.map((o) => o.cells.length)); maxW = Math.max(maxW, Math.min(...it.options.map((o) => Math.max(o.w, o.h)))); }
  let best = null;
  for (const f of widths) {
    const width = Math.max(maxW, Math.ceil(Math.sqrt(total) * f));
    const res = packOnce(items, width, width * 8);
    if (!res) continue;
    const side = Math.max(res.usedW, res.usedH);
    if (!best || side < best.side) best = { ...res, side, width };
  }
  if (!best) throw new RangeError('tight pack failed');
  const placedTris = [], placements = [];
  for (const { it, fp, gx, gy } of best.out) {
    const ox = gx * cell, oy = gy * cell, moved = fp.local.map((t) => t.map((p) => [p[0] + ox, p[1] + oy]));
    for (const t of moved) placedTris.push({ chart: it.chart.id, t });
    placements.push({ chart: it.chart.id, area: it.chart.area, rotation: fp.r, align: it.ang, offset: [ox, oy], cells: fp.cells.length, core: fp.core, tris: moved, triIds: it.chart.triangles });
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, used = 0;
  for (const { t } of placedTris) { for (const p of t) { minX = Math.min(minX, p[0]); minY = Math.min(minY, p[1]); maxX = Math.max(maxX, p[0]); maxY = Math.max(maxY, p[1]); } used += Math.abs((t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0])) / 2; }
  const side = Math.max(maxX - minX, maxY - minY) || 1, uvOf = new Map();
  for (const p of placements) p.triIds.forEach((id, i) => uvOf.set(id, p.tris[i].map(([x, y]) => [(x - minX) / side, (y - minY) / side])));
  return {
    placements: placements.map(({ tris, triIds, ...rest }) => rest),
    uv: (triId) => uvOf.get(triId),
    bounds: { minX, minY, maxX, maxY, side }, fill: used / (side * side), texelScale: 1 / side,
    page: { width: best.width, usedW: best.usedW, usedH: best.usedH, cell, gap },
    _placedTris: placedTris,
  };
}
