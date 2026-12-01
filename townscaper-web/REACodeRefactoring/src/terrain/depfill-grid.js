/**
 * depfill-grid.js — 方格版填洼诊断（R44 嫁接补缺：REACode/src/depfill.js 的方格接口，原版只读不改）。
 *
 * 原版 priorityFlood 的算法已在 core/depression-fill.js（多边形邻接 + 显式出口树，Barnes 微坡可选），这里不再写一份 Priority-Flood：
 * priorityFlood(H) 把方格包成 8 邻 cells 调 depressionFill，再按原版的口径交回二维数组。
 * 原版其余导出（演示岛 heights、isLand、localMinima、drained、naiveLift、liftStats、stepEdges、lakeClusters、measure）
 * 是方格上的诊断，搬过来以后两边能对同一个种子逐项对照（TigerMessenger/tests/relief-parity.test.mjs）。
 *
 * 和原版不同（登记在 catalog/parity/relief.valley.json）：
 *   - 原版被困格抬到「当前水位 + EPS」，链式累加 k·EPS；这里抬到溢出面本身（depressionFill.filled，无微坡）。
 *     对照比较 lift / lake 时容差 1e-3（EPS = 1e-4，最长链也远小于这个数）。
 *   - 原版 lakeClusters 把相连的被抬格不分水位并成一个湖；core lakeClusters 按同一溢出面分湖。湖格总数一致，湖的个数可能不同。
 *   - 原版海格高程 WATER − 0.4（负数）；depressionFill 要求高程 ≥ 0，包装时海格记 0（原版也把海种子的水位取 max(H, WATER) = 0）。
 *
 * 第 58 批 terra（GAP「连续微坡、湖水、原规则网格统计/侵蚀」）：上面三条偏差改成可选补齐，默认口径不变。
 *   - priorityFlood(H, { original: true })：原版 Barnes 微坡链逐值复现 ——「邻居比当前水位低 → 抬到水位 + EPS
 *     （这样湖面有唯一出口，不会出现无边平湖）」，同一堆序（只比 z，不按 id 破平），与原版 F 逐格相等。
 *   - lakeClusters(H, F)：传入 F 时按原版「被抬起来的格子按连通（8 邻）合成一个个湖」，返回 cells/area/surf/deep/cx/cy。
 *   - drained(H, { original: true })：原版反向 BFS（边界/近海种子，容差 EPS·8 —— 微坡链上的湖面才判得通）。
 *   - measure(seed, { original: true })：三套统计全部按原版规则；erodeGrid(H) 把方格高度量化成层号后调
 *     core erodeHeights（同一套 stream-power + 填洼），交回同口径二维数组 = 原规则网格上的侵蚀。
 */
import { depressionFill, drainedCells, lakeClusters as coreLakes, erodeHeights } from '../core/depression-fill.js';
import { gridCells } from './river-valley.js';

export const CFG = Object.freeze({ N: 64, WATER: 0, STEP: 0.6, EPS: 1e-4 });
const NB8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

function hash2(x, y, s) {
  let h = (x * 374761393 + y * 668265263 + s * 1442695040888963407) | 0;
  h = (h ^ (h >>> 13)) * 1274126177 | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const smooth = (t) => t * t * (3 - 2 * t);
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = smooth(x - xi), yf = smooth(y - yi);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s);
  const c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return (a * (1 - xf) + b * xf) * (1 - yf) + (c * (1 - xf) + d * xf) * yf;
}
function fbm(x, y, s) {
  let v = 0, amp = 1, f = 1, norm = 0;
  for (let o = 0; o < 5; o++) {
    v += amp * vnoise(x * f, y * f, s + o * 37);
    norm += amp; amp *= 0.5; f *= 2.03;
  }
  return v / norm;
}

/** 原版演示岛：台地量化 + 6 处坑 + 10 个针孔（与原版逐值一致） */
export function heights(seed = 7) {
  const { N, STEP, WATER } = CFG;
  const H = [], raw = [];
  for (let y = 0; y < N; y++) {
    const rowR = [];
    for (let x = 0; x < N; x++) {
      const u = x / N - 0.5, v = y / N - 0.5;
      const r = Math.hypot(u, v) * 2;
      const island = Math.max(0, Math.min(1, (1.06 - r) / 0.62));
      const n = fbm(x * 0.085, y * 0.085, seed) * 1.28 + fbm(x * 0.21, y * 0.21, seed + 11) * 0.42;
      rowR.push(island * (2.0 + n * 4.4) - 0.42);
    }
    raw.push(rowR);
  }
  const basin = [];
  for (let b = 0; b < 6; b++) {
    const cx = 14 + Math.floor(hash2(b, 3, seed) * (N - 28));
    const cy = 14 + Math.floor(hash2(b, 9, seed) * (N - 28));
    const rad = 2.4 + hash2(b, 17, seed) * 1.2;
    const depth = 1.2 + hash2(b, 23, seed) * 1.0;
    basin.push({ x: cx, y: cy, r: rad, d: depth });
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d < rad) raw[y][x] -= depth * (1 - (d / rad) ** 2);
      }
  }
  for (let p = 0; p < 10; p++) {
    const px = 12 + Math.floor(hash2(p, 41, seed) * (N - 24));
    const py = 12 + Math.floor(hash2(p, 47, seed) * (N - 24));
    if (raw[py][px] < 1.6) continue;
    const d = 1.1 + hash2(p, 53, seed) * 0.9;
    raw[py][px] -= d;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) raw[py + dy][px + dx] -= d * 0.35;
  }
  for (let y = 0; y < N; y++) {
    const row = [];
    for (let x = 0; x < N; x++) {
      const h = raw[y][x];
      row.push(h <= WATER ? WATER - 0.4 : Math.round(h / STEP) * STEP + STEP * 0.5);
    }
    H.push(row);
  }
  return { H, basin };
}

export function isLand(H, x, y) {
  const N = H.length;
  return x >= 0 && y >= 0 && x < N && y < N && H[y][x] > CFG.WATER;
}

/** 局部极小：陆地格，8 邻全部是陆地且严格高于自己（同原版） */
export function localMinima(H) {
  const N = H.length, out = [];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      if (!isLand(H, x, y)) continue;
      let low = true, nb = 0;
      for (const [dx, dy] of NB8) {
        if (!isLand(H, x + dx, y + dy)) { low = false; break; }
        nb++;
        if (H[y + dy][x + dx] <= H[y][x]) { low = false; break; }
      }
      if (low && nb === 8) out.push({ x, y, z: H[y][x] });
    }
  return out;
}

const flat = (H) => { const N = H.length, a = new Float64Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) a[y * N + x] = H[y][x] > CFG.WATER ? H[y][x] : 0; return a; };

/** Priority-Flood：调 core/depression-fill.js（8 邻 cells），返回与原版同形的二维数组 F（海格保持原值）。 */
export function priorityFlood(H, { withFill = false, original = false } = {}) {
  if (original) return originalFlood(H);
  const N = H.length, cells = gridCells(N, { diag: true }), hs = flat(H), fill = depressionFill(cells, hs);
  const F = H.map((r, y) => r.map((z, x) => (z > CFG.WATER ? fill.filled[y * N + x] : z)));
  return withFill ? { F, fill, cells, heights: hs } : F;
}

/** 排水率：调 core drainedCells（8 邻 cells）；pct 与原版同口径（百分数） */
export function drained(H, { original = false } = {}) {
  if (original) return originalDrained(H);
  const N = H.length, cells = gridCells(N, { diag: true }), r = drainedCells(cells, flat(H));
  return { ok: r.ok, land: r.land, pct: r.land ? (r.ok / r.land) * 100 : 0, seen: r.seen };
}

/** 反面对照（同原版）：只把极小格抬到最低邻居——极小格数变 0，但湖面不存在 */
export function naiveLift(H) {
  const F = H.map((r) => r.slice());
  for (const m of localMinima(F)) {
    let low = Infinity;
    for (const [dx, dy] of NB8) if (isLand(F, m.x + dx, m.y + dy)) low = Math.min(low, F[m.y + dy][m.x + dx]);
    if (isFinite(low)) F[m.y][m.x] = low;
  }
  return F;
}

export function liftStats(H, F) {
  const N = H.length;
  let raised = 0, sum = 0, max = 0, lake = 0;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const d = F[y][x] - H[y][x];
      if (d > CFG.EPS * 4) { raised++; sum += d; if (d > max) max = d; }
      if (d > CFG.EPS * 4 && H[y][x] > CFG.WATER) lake++;
    }
  return { raised, mean: raised ? sum / raised : 0, max, lake };
}

export function stepEdges(H) {
  const N = H.length;
  let n = 0;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      if (!isLand(H, x, y)) continue;
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        if (!isLand(H, x + dx, y + dy)) continue;
        if (Math.abs(H[y + dy][x + dx] - H[y][x]) >= CFG.STEP * 0.9) n++;
      }
    }
  return n;
}

/** 湖：core lakeClusters（同一溢出面成一个湖），转成原版字段 { area, surf, deep, cx, cy }，按 deep 降序 */
export function lakeClusters(H, F = null) {
  if (F) return connectedLakes(H, F);
  const N = H.length, { fill, cells, heights } = priorityFlood(H, { withFill: true });
  return coreLakes(cells, heights, fill).lakes.map((l) => ({
    area: l.area, surf: l.level, deep: l.depth,
    cx: l.cells.reduce((s, id) => s + (id % N), 0) / l.area, cy: l.cells.reduce((s, id) => s + Math.floor(id / N), 0) / l.area,
  })).sort((a, b) => b.deep - a.deep);
}

export function measure(seed = 7, { original = false } = {}) {
  const { H } = heights(seed);
  const NA = naiveLift(H), PF = priorityFlood(H, { original });
  const pack = (name, F) => { const d = drained(F, { original }); return { name, minima: localMinima(F).length, drain: d, lift: liftStats(H, F), steps: stepEdges(F), land: d.land }; };
  return { raw: pack('原始（量化台地 + 洼地）', H), naive: pack('逐格抬到最低邻居', NA), flood: pack(original ? 'Priority-Flood 填洼（原版 EPS 微坡链）' : 'Priority-Flood 填洼（core/depression-fill.js）', PF), lakes: original ? lakeClusters(H, PF) : lakeClusters(H), H, NA, PF };
}

/* ---------- 第 58 批：原版规则（EPS 微坡链 / 8 邻连通湖 / 容差排水）---------- */
// 原版最小堆：只比 z，同高不破平 —— 微坡链 k·EPS 的累加顺序取决于这个堆序，换堆就不再逐值相等。
function zHeap() {
  const a = [], less = (i, j) => a[i].z < a[j].z, swap = (i, j) => { const t = a[i]; a[i] = a[j]; a[j] = t; };
  return {
    size: () => a.length,
    push(v) { a.push(v); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (!less(i, p)) break; swap(i, p); i = p; } },
    pop() { const top = a[0], last = a.pop(); if (a.length) { a[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < a.length && less(l, m)) m = l; if (r < a.length && less(r, m)) m = r; if (m === i) break; swap(i, m); i = m; } } return top; },
  };
}
function originalFlood(H) {
  const { WATER, EPS } = CFG, N = H.length, F = H.map((r) => r.slice()), done = Array.from({ length: N }, () => new Uint8Array(N)), q = zHeap();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (H[y][x] <= WATER || x === 0 || y === 0 || x === N - 1 || y === N - 1) { q.push({ x, y, z: Math.max(H[y][x], WATER) }); done[y][x] = 1; }
  }
  while (q.size()) {
    const c = q.pop();
    for (const [dx, dy] of NB8) {
      const xx = c.x + dx, yy = c.y + dy;
      if (xx < 0 || yy < 0 || xx >= N || yy >= N || done[yy][xx]) continue;
      done[yy][xx] = 1;
      if (F[yy][xx] < c.z) F[yy][xx] = c.z + EPS;
      q.push({ x: xx, y: yy, z: Math.max(F[yy][xx], c.z) });
    }
  }
  return F;
}
function originalDrained(H) {
  const N = H.length, seen = Array.from({ length: N }, () => new Uint8Array(N)), q = [];
  let land = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (!isLand(H, x, y)) continue;
    land++;
    let shore = x === 0 || y === 0 || x === N - 1 || y === N - 1;
    for (const [dx, dy] of NB8) if (!isLand(H, x + dx, y + dy)) shore = true;
    if (shore) { seen[y][x] = 1; q.push([x, y]); }
  }
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i];
    for (const [dx, dy] of NB8) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= N || yy >= N || seen[yy][xx] || !isLand(H, xx, yy)) continue;
      if (H[yy][xx] < H[y][x] - CFG.EPS * 8) continue;
      seen[yy][xx] = 1; q.push([xx, yy]);
    }
  }
  let ok = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (isLand(H, x, y) && seen[y][x]) ok++;
  return { ok, land, pct: land ? (ok / land) * 100 : 0, seen };
}
function connectedLakes(H, F) {
  const N = H.length, tol = CFG.EPS * 4, seen = Array.from({ length: N }, () => new Uint8Array(N)), out = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (seen[y][x] || F[y][x] - H[y][x] <= tol) continue;
    const cells = [], st = [[x, y]]; seen[y][x] = 1;
    while (st.length) {
      const [cx, cy] = st.pop(); cells.push({ x: cx, y: cy, h: H[cy][cx], f: F[cy][cx] });
      for (const [dx, dy] of NB8) { const xx = cx + dx, yy = cy + dy; if (xx < 0 || yy < 0 || xx >= N || yy >= N || seen[yy][xx] || F[yy][xx] - H[yy][xx] <= tol) continue; seen[yy][xx] = 1; st.push([xx, yy]); }
    }
    out.push({ cells, area: cells.length, surf: Math.max(...cells.map((c) => c.f)), deep: Math.max(...cells.map((c) => c.f - c.h)),
      cx: cells.reduce((s, c) => s + c.x, 0) / cells.length, cy: cells.reduce((s, c) => s + c.y, 0) / cells.length });
  }
  return out.sort((a, b) => b.deep - a.deep);
}

/** 方格侵蚀（1447488323845509121「Erosion valid terrain with no local minimums」）：台地高程 → 层号（海 0，陆地 1..），
 * core erodeHeights（8 邻）→ 交回原版台地高程。返回 { H, F（原版微坡填洼）, lowered, thermal, volume, minimaAfterFill }。 */
export function erodeGrid(H, { passes = 3, m = 0.5, k = 3, talus = Infinity } = {}) {
  const { STEP, WATER } = CFG, N = H.length, cells = gridCells(N, { diag: true });
  const lv = new Float64Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) lv[y * N + x] = H[y][x] > WATER ? Math.max(1, Math.round((H[y][x] - STEP * 0.5) / STEP) + 1) : 0;
  const r = erodeHeights(cells, lv, { passes, m, k, talus });
  const E = H.map((row, y) => row.map((z, x) => (z > WATER ? (r.heights[y * N + x] - 1) * STEP + STEP * 0.5 : z)));
  return { H: E, F: originalFlood(E), lowered: r.lowered, thermal: r.thermal, volume: r.volume, log: r.log, minimaAfterFill: r.minimaAfterFill };
}
