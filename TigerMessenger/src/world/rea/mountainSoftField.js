// 圣城山形「地形高度场」段（2026-11-30 用户：高山圣城的山要遵循 REACodeRefactoring 的 地形高度场 + 层级平滑/笼形变形，
// 减少锯齿状阶梯）。8766 的 generateTerrain 链是：连续高度场 → slopeMask 缓坡省/陡崖省 → 量化 → 去毛刺
// → limitSoftSlopes（缓坡省邻差 ≤1 层）→ world.softTops（1 层台阶焊成连续斜面）→ shapeTerrain → buildTerrain。
// 圣城旧计划直接把 7 m 台阶喂进体素：3 m 宽的格子一级 7 m，台阶全是锯齿。这里补上前半段：
//   ① softenPlan：Taubin 平滑把 7 m 台阶还原成连续高度场（建筑 / 轨道 / 栈道走廊格钉住不动），层高改细到 maxH/15；
//   ② prepareSoftLevels：体素层上跑 8766 的去毛刺 + slopeMask + limitSoftSlopes，打开 softTops；
//   ③ makeSoftGround：玩家地面按同一组软角点双线性取高，走在斜面上而不是悬在台阶上。
// ?citadelSoft=0 关掉（A/B 对照旧的 7 m 台阶）。
import { slopeMask, limitSoftSlopes } from '../../vendor/townscaper-rea-refactoring/src/terrain/generate.js';
import { softCorners } from '../../vendor/townscaper-rea-refactoring/src/terrain/soft-tops.js';

export const SOFT_CAP = 15;   // World 层位掩码是 Uint16：最多 16 层，留 1 层余量
export const softEnabled = (search = globalThis.location?.search || '') => !/[?&]citadelSoft=0(&|$)/.test(search);

/** 走廊格（栈道路线 ±0）：踏步按原高修的，不能动 */
export function corridorCells(plan, { n, step, half }) {
  const s = new Set();
  if (Array.isArray(plan?.pathway?.route)) for (const [x, , z] of plan.pathway.route) {
    const i = Math.round((x + half) / step), j = Math.round((z + half) / step);
    if (i >= 0 && j >= 0 && i < n && j < n) s.add(j * n + i);
  }
  return s;
}

/** ① 连续高度场：7 m 台阶计划 → Taubin（λ/μ 交替，不缩山）平滑 → 细层高。已带 terrace.soft 的计划原样返回（幂等）。 */
export function softenPlan(c, plan, { passes = 8, lambda = 0.5, mu = -0.53, search } = {}) {
  if (!plan?.terrace || plan.terrace.soft || !softEnabled(search)) return plan;
  const { n } = c, N = n * n, corr = corridorCells(plan, c);
  const land = new Uint8Array(N), pin = new Uint8Array(N);
  let h = new Float32Array(N);
  for (let q = 0; q < N; q++) {
    const v = plan.h[q];
    if (Number.isFinite(v) && v > 0.3) { land[q] = 1; h[q] = v; }
    if ((c.cls && c.cls[q] !== 0) || corr.has(q)) pin[q] = 1;
  }
  let next = new Float32Array(N);
  for (let p = 0; p < passes * 2; p++) {
    const k = p % 2 ? mu : lambda;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const q = j * n + i; next[q] = h[q];
      if (!land[q] || pin[q]) continue;
      let s = 0, w = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        if (!a && !b) continue;
        const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= n || jj >= n) continue;
        const o = jj * n + ii; if (!land[o]) continue;            // 只在陆地内平均：海岸线不被海面拉低
        const wt = a && b ? 0.7071 : 1; s += h[o] * wt; w += wt;
      }
      if (w) next[q] = Math.max(0.35, h[q] + k * (s / w - h[q]));
    }
    [h, next] = [next, h];
  }
  let maxH = 0; for (let q = 0; q < N; q++) if (land[q]) maxH = Math.max(maxH, h[q]);
  const L = Math.max(3.5, Math.ceil((maxH / SOFT_CAP) * 100) / 100);
  const out = plan.h.map((v, q) => (land[q] ? +h[q].toFixed(2) : v));
  return { ...plan, h: out, terrace: { ...plan.terrace, level: L, soft: { from: plan.terrace.level, passes, cap: SOFT_CAP, seed: 7 } } };
}

/** ② 体素层：8766 generateTerrain 第 4 / 5b 步原样搬来（去毛刺 → slopeMask → limitSoftSlopes），钉住格不参与。 */
export function prepareSoftLevels(cells, level, pinned, { seed = 7, forceSoft = null } = {}) {
  const nb = (c, i) => (c.edgeNeighbors[i] >= 0 ? cells[c.edgeNeighbors[i]] : null);
  let spikes = 0;
  for (let pass = 0; pass < 2; pass++) {
    const copy = level.slice();
    for (const c of cells) {
      const h = copy[c.id]; if (!h || pinned.has(c.id)) continue;
      let maxN = 0, minN = Infinity;
      for (let i = 0; i < c.n; i++) { const o = nb(c, i); if (!o) continue; maxN = Math.max(maxN, copy[o.id]); minN = Math.min(minN, copy[o.id]); }
      if (minN === Infinity) continue;
      if (maxN - h >= 3) { level[c.id] = maxN - 2; spikes++; }
      else if (h - minN >= 4 && minN > 0) { level[c.id] = minN + 2; spikes++; }
    }
  }
  // 缓坡省/陡崖省：8766 的 slopeMask 是随机 fbm 省份（岛屿用），圣城是城山——按真实坡度分省：
  // 邻差 ≤1 层 → 缓坡（softTops 焊成斜面）；邻差 2 层且 fbm 省也是缓坡 → 缓坡（limitSoftSlopes 削 1 层）；其余才是陡崖。
  const fbmMask = slopeMask(cells, seed), sharp = new Float32Array(cells.length).fill(1);
  for (const c of cells) {
    const h = level[c.id]; if (!h) continue;
    let d = 0; for (let i = 0; i < c.n; i++) { const o = nb(c, i); if (o && level[o.id]) d = Math.max(d, Math.abs(level[o.id] - h)); }
    if (d <= 1 || (d === 2 && fbmMask[c.id] < 0.5)) sharp[c.id] = 0;
  }
  if (forceSoft) for (const id of forceSoft) sharp[id] = 0;   // 栈道走廊：整条焊成斜坡，踏步贴坡铺
  for (const id of pinned) sharp[id] = 1;   // 建筑格永远是平台：不和邻格焊成斜面，地基不歪
  const limited = limitSoftSlopes(cells, level, sharp, { pinned: (c) => pinned.has(c.id) });
  let softShare = 0, landN = 0; for (const c of cells) if (level[c.id]) { landN++; if (sharp[c.id] < 0.5) softShare++; }
  return { sharp, stats: { spikes, lowered: limited.lowered, softShare: landN ? +(softShare / landN).toFixed(3) : 0 } };
}

/** ③ 软地面：格内按 4 个（软）角点双线性取高；与 terrainmesh 顶面扇同一组角高（XZ 笼形扰动忽略）。 */
export function makeSoftGround(world, { n, step, half, L }) {
  const soft = softCorners(world, { L }), cells = world.cells;
  const fn = (sx, sz) => {
    const fi = (sx + half) / step, fj = (sz + half) / step, i = Math.round(fi), j = Math.round(fj);
    if (i < 0 || j < 0 || i >= n || j >= n) return null;
    const c = cells[j * n + i], g = world.ground(c); if (!g) return null;
    const tx = Math.min(1, Math.max(0, fi - i + 0.5)), tz = Math.min(1, Math.max(0, fj - j + 0.5));
    const y = c.pts.map((p) => soft.y(c.id, p.id) ?? g * L);   // pts: (x0,z0) (x1,z0) (x1,z1) (x0,z1)
    return (y[0] * (1 - tx) + y[1] * tx) * (1 - tz) + (y[3] * (1 - tx) + y[2] * tx) * tz;
  };
  fn.stats = { softVertices: soft.vertices, softGroups: soft.groups };
  return fn;
}
