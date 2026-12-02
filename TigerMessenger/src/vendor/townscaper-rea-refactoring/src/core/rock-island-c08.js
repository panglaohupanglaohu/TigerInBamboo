// r56 C08 · 1471817524148940807「Some rocky islands. Trying to make the grid natural and readable, yet funky.
// Square, yet hex.」— 原片是方格地形岛：顶面能看到方格线，崖边却是一折一折的「六边形感」轮廓。
// 这里把共享 corner-footprint.js 的切角方案（顶点图二分着色 → 每格切一对对角）真正接进 3D 地形：
// 逐层（level）只切「落在该层区域边界上的」着色顶点，区域内部顶点不切 → 内部方格完整相接、边界一折一折；
// 墙体逐层按该层轮廓挤出。World / 拓扑 / 导航不变（只读几何）。
import { cornerCutPlan, cornerFootprint } from './corner-footprint.js';
import { MAX_LEVEL } from './world.js';

// 顶点色按**线性**直传（three 不会对 color attribute 做色彩空间转换），故这里写的是
// sRGB 意图 (158,184,148) 顶 / (128,140,184) 墙 / 青 (87,214,219) / 黄 (242,230,66) 对应的线性值。
export const ROCK_ISLAND_PALETTE = Object.freeze({
  top: [.342, .477, .296], wall: [.214, .264, .477], cyan: [.094, .673, .710], yellow: [.890, .787, .055],
});

export function rockIslandMesh(world, { cut = .5, L = .5 } = {}) {
  const grid = world.grid, plan = cornerCutPlan(grid);
  if (!plan.bipartite) throw new RangeError('rocky island needs an all-quad bipartite grid');
  const vcells = new Map();
  for (const c of grid.cells) for (const p of c.pts) (vcells.get(p.id) || vcells.set(p.id, []).get(p.id)).push(c);
  const maxG = Math.max(0, ...grid.cells.map((c) => world.ground(c)));
  const P = [], C = [], lines = [];
  const tri = (a, b, c, col) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, d = .55 + .45 * Math.abs((n[0] * .35 + n[1] * .85 + n[2] * .4) / l); for (const q of [a, b, c]) { P.push(...q); C.push(col[0] * d, col[1] * d, col[2] * d); } };
  let cutCorners = 0, walls = 0;
  const TOP = ROCK_ISLAND_PALETTE.top, WALL = ROCK_ISLAND_PALETTE.wall;
  for (let l = 1; l <= maxG; l++) {
    const inR = (c) => world.ground(c) >= l;
    for (const c of grid.cells) {
      if (c.n !== 4 || !inR(c)) continue;
      const corners = c.pts.map((p) => plan.cut.has(p.id) && !vcells.get(p.id).every(inR) && vcells.get(p.id).length >= 1);
      const f = cornerFootprint(c, { cut, corners }); cutCorners += corners.filter(Boolean).length;
      const pts = f.points, y0 = (l - 1) * L, y1 = l * L;
      if (world.ground(c) === l) {
        for (let i = 1; i + 1 < pts.length; i++) tri([pts[0].x, y1, pts[0].z], [pts[i + 1].x, y1, pts[i + 1].z], [pts[i].x, y1, pts[i].z], TOP);
        for (let i = 0; i < 4; i++) { const a = c.pts[i], b = c.pts[(i + 1) % 4]; lines.push(a.x, y1 + .004, a.z, b.x, y1 + .004, b.z); }
      }
      // walls: every footprint segment not lying on an edge shared with an in-region neighbour
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        let shared = false;
        for (let e = 0; e < 4; e++) {
          const p = c.pts[e], q = c.pts[(e + 1) % 4], dx = q.x - p.x, dz = q.z - p.z, len = Math.hypot(dx, dz);
          const off = (r) => Math.abs((r.x - p.x) * dz - (r.z - p.z) * dx) / len;
          if (off(a) < 1e-7 && off(b) < 1e-7) { const n = c.edgeNeighbors[e]; shared = n >= 0 && inR(grid.cells[n]); break; }
        }
        if (shared) continue;
        tri([a.x, y0, a.z], [a.x, y1, a.z], [b.x, y1, b.z], WALL); tri([a.x, y0, a.z], [b.x, y1, b.z], [b.x, y0, b.z], WALL); walls++;
      }
    }
  }
  return { position: P, color: C, lines, cutCorners, walls, levels: maxG };
}

/* ---------------------------------------------------------------------------
 * 阶段流水线（同帖 1471817524148940807 的节拍，r281 按 556 帧联系表读出）：
 *   blank（只剩海面）→ wire（纯白线框：岛轮廓 + 内部三角网）→ shaded（无光照平灰实心）
 *   → cuts（灰实心 + 方格线 + 切角处的青/黄「V」标记 = 二分着色的那一对对角）
 *   → solid（顶面灰绿 / 墙面粉蓝 + 墙面竖缝 + 台地上的白色小方块）→ 环绕运镜 → 换岛重来。
 * solid 与 rockIslandMesh 逐字节相同（测试直接对账），故这层只加「看得见」的附件，不改几何。
 * ------------------------------------------------------------------------- */
export const ROCK_ISLAND_STAGES = Object.freeze(['blank', 'wire', 'shaded', 'cuts', 'solid']);

export function rockIslandStage(world, { cut = .5, L = .3 } = {}) {
  const grid = world.grid, plan = cornerCutPlan(grid);
  if (!plan.bipartite) throw new RangeError('rocky island needs an all-quad bipartite grid');
  const vcells = new Map();
  for (const c of grid.cells) for (const p of c.pts) (vcells.get(p.id) || vcells.set(p.id, []).get(p.id)).push(c);
  const maxG = Math.max(0, ...grid.cells.map((c) => world.ground(c)));
  const P = [], C = [], lines = [], seams = [], MP = [], MC = [];
  const tri = (a, b, c, col) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, d = .55 + .45 * Math.abs((n[0] * .35 + n[1] * .85 + n[2] * .4) / l); for (const q of [a, b, c]) { P.push(...q); C.push(col[0] * d, col[1] * d, col[2] * d); } };
  const mark = (a, b, col) => { MP.push(a[0], a[1], a[2], b[0], b[1], b[2]); MC.push(...col, ...col); };
  let cutCorners = 0, cutTop = 0, walls = 0, marks = 0;
  const TOP = ROCK_ISLAND_PALETTE.top, WALL = ROCK_ISLAND_PALETTE.wall, CYAN = ROCK_ISLAND_PALETTE.cyan, YELLOW = ROCK_ISLAND_PALETTE.yellow;
  for (let l = 1; l <= maxG; l++) {
    const inR = (c) => world.ground(c) >= l;
    for (const c of grid.cells) {
      if (c.n !== 4 || !inR(c)) continue;
      const corners = c.pts.map((p) => plan.cut.has(p.id) && !vcells.get(p.id).every(inR) && vcells.get(p.id).length >= 1);
      const f = cornerFootprint(c, { cut, corners }); cutCorners += corners.filter(Boolean).length;
      const pts = f.points, y0 = (l - 1) * L, y1 = l * L;
      if (world.ground(c) === l) {
        for (let i = 1; i + 1 < pts.length; i++) tri([pts[0].x, y1, pts[0].z], [pts[i + 1].x, y1, pts[i + 1].z], [pts[i].x, y1, pts[i].z], TOP);
        for (let i = 0; i < 4; i++) { const a = c.pts[i], b = c.pts[(i + 1) % 4]; lines.push(a.x, y1 + .004, a.z, b.x, y1 + .004, b.z); }
        // cuts 档的「V」：被切的那一对对角上，各从角点拉两条切边（apex 在角点）
        if (cut > 0) for (let i = 0; i < 4; i++) {
          if (!corners[i]) continue;
          const p = c.pts[i], a = c.pts[(i + 3) % 4], b = c.pts[(i + 1) % 4];
          // 两色按「隔格交替」复现（片中两色语义不可考：切角顶点图二分着色后，同一格的两处切角
          // 恒为对角、同色，故按格 id 交替才对得上片内相邻格一青一黄的观感）
          const col = c.id % 2 ? YELLOW : CYAN;
          mark([p.x, y1 + .006, p.z], [p.x + (a.x - p.x) * cut, y1 + .006, p.z + (a.z - p.z) * cut], col);
          mark([p.x, y1 + .006, p.z], [p.x + (b.x - p.x) * cut, y1 + .006, p.z + (b.z - p.z) * cut], col);
          marks++; cutTop++;
        }
      }
      const walled = new Array(pts.length).fill(false);
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        let shared = false;
        for (let e = 0; e < 4; e++) {
          const p = c.pts[e], q = c.pts[(e + 1) % 4], dx = q.x - p.x, dz = q.z - p.z, len = Math.hypot(dx, dz);
          const off = (r) => Math.abs((r.x - p.x) * dz - (r.z - p.z) * dx) / len;
          if (off(a) < 1e-7 && off(b) < 1e-7) { const n = c.edgeNeighbors[e]; shared = n >= 0 && inR(grid.cells[n]); break; }
        }
        if (shared) continue;
        walled[i] = true; walled[(i + 1) % pts.length] = true;
        tri([a.x, y0, a.z], [a.x, y1, a.z], [b.x, y1, b.z], WALL); tri([a.x, y0, a.z], [b.x, y1, b.z], [b.x, y0, b.z], WALL); walls++;
      }
      // 墙面竖缝：只在真有墙的折点上拉（片中每个折点一条竖线，把墙分成一块块）
      if (y1 > y0) for (let i = 0; i < pts.length; i++) if (walled[i]) seams.push(pts[i].x, y0, pts[i].z, pts[i].x, y1, pts[i].z);
    }
  }
  // 白色小方块：片内十余个白块全落在**最高台地的顶面内部**（边上那一圈没有）→ 取「最高层且
  // 四个邻居也都在同一层」的格。原语义（占位？单位？标记？）不可考，只复现形制与落点范围。
  const blocks = [];
  if (maxG > 0) for (const c of grid.cells) {
    if (world.ground(c) !== maxG) continue;
    let inner = true;
    for (let i = 0; i < c.n; i++) { const n = c.edgeNeighbors[i]; if (n < 0 || world.ground(grid.cells[n]) !== maxG) { inner = false; break; } }
    if (inner) blocks.push({ x: c.cx, y: maxG * L, z: c.cz, cell: c.id });
  }
  // 片内是十余个**互不相连**的白块（不是一整片白台面）→ 贪心按最小间距挑，避免相邻块连成一片
  const q0 = grid.cells.find((c) => c.n === 4) || grid.cells[0];
  const edge = Math.hypot(q0.pts[1].x - q0.pts[0].x, q0.pts[1].z - q0.pts[0].z);
  const kept = [], minD = edge * 1.6;
  for (const b of blocks) { if (kept.every((k) => Math.hypot(k.x - b.x, k.z - b.z) >= minD)) kept.push(b); if (kept.length >= 18) break; }
  return {
    stages: ROCK_ISLAND_STAGES,
    solid: { position: P, color: C },
    lines, seams, cuts: { position: MP, color: MC },
    blocks: kept, blocksPlateau: blocks.length, cutCorners, cutTop, walls, marks, levels: maxG,
  };
}

/* ---------------------------------------------------------------------------
 * 岩岛生成层（同帖 1471817524148940807 的另一半：556 帧是「阶段生成/旋转岩岛」）。
 * REACode/src/squarehex.js 的 islandMask 公式逐点移植到共享格：
 *   land = vnoise(lx*.30, lz*.30, seed)*.72 + vnoise(lx*.62+9, lz*.62+3, seed+11)*.28
 *          - sqrt(nx²*.92 + nz²*1.15) * .62        （land > .02 为陆）
 * 其中 (nx,nz) 是逐轴归一的格心坐标，(lx,lz) 是对应的 lattice 板坐标 —— 在方点阵上
 * 与裁判逐位相等（测试直接 import 裁判 islandMask/countAdjacency 对账）。
 * land 连续值再按等高线分档成台地层写进 World rock 体素，供 rockIslandMesh 切角渲染。
 * 只写 rock 列：格网拓扑 / edgeNeighbors / 导航不变。
 * 原片完整生成器（计时逐步生长那台）从未公开，裁判仓同样只留 islandMask 演示。
 * ------------------------------------------------------------------------- */

const riHash = (x, y, seed) => {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695040888963407) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const riSmooth = (t) => t * t * (3 - 2 * t);
const riNoise = (x, y, seed) => {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = riSmooth(xf), v = riSmooth(yf);
  const a = riHash(xi, yi, seed), b = riHash(xi + 1, yi, seed);
  const c = riHash(xi, yi + 1, seed), d = riHash(xi + 1, yi + 1, seed);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
};
export const ROCK_ISLAND_THRESHOLD = .02;

/** 连续 land 值（nx,nz ∈ 约 [-1,1] 归一坐标）。land > .02 即裁判 islandMask 的陆。 */
export function rockIslandLand(nx, nz, { seed = 7, lattice = 32 } = {}) {
  if (!Number.isFinite(nx) || !Number.isFinite(nz)) throw new TypeError('finite normalized coords required');
  if (!Number.isInteger(lattice) || lattice < 4) throw new RangeError('lattice must be an integer >= 4');
  const lx = (nx + 1) * lattice / 2, lz = (nz + 1) * lattice / 2;
  const n = riNoise(lx * .30, lz * .30, seed);
  const n2 = riNoise(lx * .62 + 9, lz * .62 + 3, seed + 11);
  const r = Math.sqrt(nx * nx * .92 + nz * nz * 1.15);
  return n * .72 + n2 * .28 - r * .62;
}

/** 全格 land 场：逐轴归一（方格盘归一到 [-1,1]²，与裁判 (x-w/2)/(w/2) 同口径）。 */
export function rockIslandField(grid, { seed = 7, lattice = 32 } = {}) {
  let xSpan = 0, zSpan = 0;
  for (const c of grid.cells) { xSpan = Math.max(xSpan, Math.abs(c.cx)); zSpan = Math.max(zSpan, Math.abs(c.cz)); }
  if (!(xSpan > 0) || !(zSpan > 0)) throw new RangeError('degenerate grid span');
  const field = new Float64Array(grid.cells.length);
  for (const c of grid.cells) field[c.id] = rockIslandLand(c.cx / xSpan, c.cz / zSpan, { seed, lattice });
  return { field, xSpan, zSpan };
}

/** land → 台地层数：陆格按等高线分 terraces 档，每档 cliff 层崖（默认 {2,4,6,8}）。0 = 水。 */
export function rockIslandLevels(grid, { seed = 7, lattice = 32, terraces = 4, cliff = 2, peak = .3 } = {}) {
  if (!Number.isInteger(terraces) || terraces < 1) throw new RangeError('terraces must be an integer >= 1');
  if (!Number.isInteger(cliff) || cliff < 1 || terraces * cliff > MAX_LEVEL) throw new RangeError(`need 1 <= cliff and terraces*cliff <= ${MAX_LEVEL}`);
  if (!Number.isFinite(peak) || peak <= ROCK_ISLAND_THRESHOLD) throw new RangeError('peak must exceed land threshold');
  const { field } = rockIslandField(grid, { seed, lattice });
  const level = new Int32Array(grid.cells.length);
  for (const c of grid.cells) {
    const land = field[c.id];
    if (land <= ROCK_ISLAND_THRESHOLD) continue;
    const t = Math.min(1, (land - ROCK_ISLAND_THRESHOLD) / (peak - ROCK_ISLAND_THRESHOLD));
    level[c.id] = (Math.min(terraces - 1, Math.floor(t * terraces)) + 1) * cliff;
  }
  return level;
}

/** 把岩岛写进共享 World（先 reset，同 generateTerrain 约定）：只写 rock 体素列。
 *  返回生成报告：land/water 格数、各层直方图、陆地间共边对数（裁判 countAdjacency 口径）。 */
export function rockIslandGenerate(world, opts = {}) {
  const level = rockIslandLevels(world.grid, opts);
  world.reset();
  const histogram = {};
  let land = 0;
  for (const c of world.cells) {
    if (!level[c.id]) continue;
    world.fill(c, level[c.id], { rock: true });
    land++;
    histogram[level[c.id]] = (histogram[level[c.id]] || 0) + 1;
  }
  let adjacency = 0;
  for (const c of world.cells) {
    if (!level[c.id]) continue;
    for (let i = 0; i < c.n; i++) {
      const n = c.edgeNeighbors[i];
      if (n > c.id && level[n]) adjacency++;
    }
  }
  return { land, water: world.cells.length - land, histogram, adjacency, version: world.version };
}
