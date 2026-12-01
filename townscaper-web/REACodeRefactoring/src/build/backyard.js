/* R57 重构（build 组）：原 REACode/src/courtyard.js（帖子 1238474550511308800「后院」）全部导出保留，
 * 追加 worldBackyard(world)：复用 R 的 core/courtyards.js classifyCourtyards 求封闭院子，
 * 把格子图上的院子栅格化后跑同一个 planBackyard（小路/树/小屋/长椅）。能力 build.backyard。 */
/**
 * courtyard.js — 「建出封闭区域 → 它变成后院」。
 *
 * 原文（1238474550511308800，2020-03-13）：
 *   "I needed some more greenery, so now if you build an enclosed area it
 *    becomes a backyard!"
 *   —— 触发条件是**封闭（enclosed）**，不是"内部有一块空地"。所以判定
 *   必须是可达性（洪水填充），不是数周围有几个建筑。
 *
 * 画面观察（512×512，6.66s，24 帧）：
 *   · 一圈红屋顶房子围出一个院子，俯视 45°。院子地面先是**石板灰**
 *     (100,110,120)，上面有一排排小短横（像是排水缝/踏步）。
 *   · 0.831s 还是石板 → 0.914s 整块变成**草地** (86,122,102)：
 *     是**一次性铺满**，不是从边缘长出来（中间帧里没有半草半石）。
 *   · 0.982s 出现**小路**（浅暖灰 190,162,148）：不是一条线，是一张
 *     **带闭环的网**——右上有一个三角形回路，另外有支路通向墙边的长椅。
 *     路宽约 5–7 px，占院子 ~20%。
 *   · 1.065s 出现**树/灌木**：几十团小圆球，全部避开小路并留一圈空隙
 *     （没有一棵压在路上），也不贴墙。
 *   · 1.581s 出现一栋**小木屋**（红顶、占 2×3 格），压在草地空处。
 *   · 全程相机不动，变化只有院子内部 —— 所以这是"区域内容生成"，
 *     不是镜头动画。
 *
 * 时间轴（同上，单位秒，从石板态起算）：
 *   草地 0.000 → 小路 +0.083 → 树 +0.234 → 小木屋 +0.750。
 *   实测在 24 帧采样下，草地在两帧之间就铺完了（<0.1s），
 *   所以这里不做"生长"动画，直接切。
 *
 * 路网为什么用 Voronoi 边（推断）：片子里的小路围出**多边形闭环**，
 * 端点是三叉路口 —— 这正是"散点图的 Voronoi 边"的形态；
 * 如果是随机游走或最短路径，几乎不会自带闭环。地块 = Voronoi 胞，
 * 树 = 胞内部散点 —— 于是"树永远不压路"是构造保证的，不用靠碰撞检测。
 */

export const STAGES = [
  { key: 'grass', at: 0.0 },
  { key: 'path', at: 0.083 },
  { key: 'tree', at: 0.234 },
  { key: 'shed', at: 0.75 },
];

/** 片子里量到的颜色。 */
export const YARD = {
  slate: [100, 110, 120],   // 未触发时的石板地
  grass: [86, 122, 102],    // 草地
  path: [190, 162, 148],    // 小路（暖浅灰）
  shedRoof: [196, 92, 74],
  trunk: [92, 66, 54],
  leaf: [78, 128, 84],
};

/**
 * 判定哪些空格属于「被建筑围住的内部」。
 * 从边界上的空格做 4 邻域洪水填充，填不到的才是内部 —— 有一个缺口就漏，
 * 这正好是片子里"必须先围起来"的语义。
 */
export function detectInterior(w, h, solid) {
  const seen = new Uint8Array(w * h);
  const stack = [];
  const push = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = y * w + x;
    if (solid[i] || seen[i]) return;
    seen[i] = 1; stack.push(i);
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }

  while (stack.length) {
    const i = stack.pop();
    const x = i % w, y = (i / w) | 0;
    push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
  }

  const interior = new Uint8Array(w * h);
  let area = 0;
  for (let i = 0; i < w * h; i++) {
    if (!solid[i] && !seen[i]) { interior[i] = 1; area++; }
  }
  return { interior, area, enclosed: area > 0 };
}

/** 到建筑的距离（4 邻域 BFS）——用于"贴墙一圈"和小屋选址。 */
export function depthFromWalls(w, h, solid, interior) {
  const d = new Int16Array(w * h).fill(-1);
  const q = [];
  for (let i = 0; i < w * h; i++) {
    if (!interior[i]) continue;
    const x = i % w, y = (i / w) | 0;
    const near = (xx, yy) => xx < 0 || yy < 0 || xx >= w || yy >= h || solid[yy * w + xx];
    if (near(x + 1, y) || near(x - 1, y) || near(x, y + 1) || near(x, y - 1)) {
      d[i] = 1; q.push(i);
    }
  }
  for (let head = 0; head < q.length; head++) {
    const i = q[head];
    const x = i % w, y = (i / w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      const j = yy * w + xx;
      if (!interior[j] || d[j] !== -1) continue;
      d[j] = d[i] + 1; q.push(j);
    }
  }
  return d;
}

/** 确定性哈希（同一 seed 出同一张院子，才能做 A/B）。 */
function hash2(x, y, seed) {
  // 全部走 32 位整数（Math.imul），避免超 2^53 后丢精度导致"同 seed 不同结果"
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export const RING_PTS = [[7, 5], [20, 4], [24, 10], [25, 20], [19, 25], [8, 24], [4, 16], [4, 9]];

/** 多边形内的格子（射线法）。用来画"地面已经铺了石板、但还没变成后院"的状态。 */
export function pointInRing(x, y, pts = RING_PTS) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * 演示用的一圈房子（不规则八边形环、2 格厚）。gap=true 时去掉第一段，
 * 用来证明"判定靠可达性"—— 同一个院子上开个门洞，内容立刻全没。
 */
export function exampleRing(w, h, { gap = false } = {}) {
  const solid = new Uint8Array(w * h);
  const pts = RING_PTS;
  for (let p = 0; p < pts.length; p++) {
    if (gap && p === 0) continue;
    const [x0, y0] = pts[p], [x1, y1] = pts[(p + 1) % pts.length];
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2;
    for (let s = 0; s <= steps; s++) {
      const x = Math.round(x0 + ((x1 - x0) * s) / steps);
      const y = Math.round(y0 + ((y1 - y0) * s) / steps);
      for (const [dx, dy] of [[0, 0], [0, 1], [-1, 0], [-1, 1]]) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < w && yy < h) solid[yy * w + xx] = 1;
      }
    }
  }
  return solid;
}

/**
 * 院子里生成内容。
 * 返回 path / tree / shed / bench 四张掩码 + 统计。
 */
export function planBackyard(w, h, solid, opts = {}) {
  const { seed = 7, pathWidth = 1.0, treeDensity = 0.55, perimeter = false } = opts;
  const { interior, area, enclosed } = detectInterior(w, h, solid);
  const out = {
    enclosed, area,
    interior,
    path: new Uint8Array(w * h),
    tree: new Uint8Array(w * h),
    shed: new Uint8Array(w * h),
    bench: new Uint8Array(w * h),
    sites: [],
    stats: {},
  };
  if (!enclosed) { out.stats = { area: 0, path: 0, pathPct: 0, trees: 0, clearance: 0 }; return out; }

  const depth = depthFromWalls(w, h, solid, interior);

  // —— 1. 选站点：最远点采样（比随机稳，院子里不会出现两块大小差十倍的胞）
  const cells = [];
  for (let i = 0; i < w * h; i++) if (interior[i]) cells.push(i);
  const k = Math.max(3, Math.round(area / 62));   // 片子里一个胞 ≈ 60~70 格
  const sites = [cells[Math.floor(hash2(1, 1, seed) * cells.length)]];
  while (sites.length < k && sites.length < cells.length) {
    let best = -1, bestD = -1;
    for (const i of cells) {
      const x = i % w, y = (i / w) | 0;
      let dmin = Infinity;
      for (const s of sites) {
        const sx = s % w, sy = (s / w) | 0;
        dmin = Math.min(dmin, (x - sx) ** 2 + (y - sy) ** 2);
      }
      if (dmin > bestD) { bestD = dmin; best = i; }
    }
    sites.push(best);
  }
  out.sites = sites.map((i) => [i % w, (i / w) | 0]);

  // —— 2. Voronoi 边 → 小路（d2−d1 小的地方就是胞边界）
  let pathCount = 0;
  for (const i of cells) {
    const x = i % w, y = (i / w) | 0;
    let d1 = Infinity, d2 = Infinity;
    for (const s of sites) {
      const sx = s % w, sy = (s / w) | 0;
      const d = Math.hypot(x - sx, y - sy);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    if (d2 - d1 < pathWidth) { out.path[i] = 1; pathCount++; }
  }
  // 贴墙一圈也算路（片子里建筑边上有一条浅色窄带）
  if (perimeter) {
    for (const i of cells) if (depth[i] === 1 && !out.path[i]) { out.path[i] = 1; pathCount++; }
  }

  // —— 3. 树：落在草地上、且离路至少 1 格（片子里没有一棵压路）
  const pathNear = new Uint8Array(w * h);
  for (const i of cells) {
    if (!out.path[i]) continue;
    const x = i % w, y = (i / w) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      pathNear[yy * w + xx] = 1;
    }
  }

  // —— 4. 小屋：挑一块离墙最远的草地的 2×3 脚印（片子 1.581s 才出现）
  let shedAt = null, bestClear = -1;
  for (const i of cells) {
    if (out.path[i] || pathNear[i]) continue;
    const x = i % w, y = (i / w) | 0;
    if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) continue;
    const fits = [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]].every(([dx, dy]) => {
      const j = (y + dy) * w + (x + dx);
      return interior[j] && !out.path[j];
    });
    if (!fits) continue;
    const c = depth[i] + hash2(x, y, seed) * 0.9;
    if (c > bestClear) { bestClear = c; shedAt = [x, y]; }
  }
  let trees = 0;
  for (const i of cells) {
    const x = i % w, y = (i / w) | 0;
    if (out.path[i] || pathNear[i] || depth[i] < 2) continue;
    if (shedAt) {
      const [sx, sy] = shedAt;
      if (x >= sx - 1 && x <= sx + 2 && y >= sy - 1 && y <= sy + 3) continue;
    }
    if (hash2(x, y, seed) < treeDensity) { out.tree[i] = 1; trees++; }
  }
  if (shedAt) {
    const [sx, sy] = shedAt;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]]) {
      out.shed[(sy + dy) * w + (sx + dx)] = 1;
    }
  }

  // —— 5. 长椅：沿路、每隔一段放一张（片子里路边有深色小方块）
  let benches = 0;
  for (const i of cells) {
    if (!out.path[i]) continue;
    const x = i % w, y = (i / w) | 0;
    if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) continue;
    if (hash2(x, y, seed + 31) > 0.965 && !out.tree[i] && !out.shed[i]) {
      out.bench[i] = 1; benches++;
    }
  }

  // —— 统计：树到路的最小格距（片子里没有一棵压路，所以这个应该 ≥1）
  let clearance = 99;
  for (let i = 0; i < w * h; i++) {
    if (!out.tree[i]) continue;
    const x = i % w, y = (i / w) | 0;
    for (let r = 1; r <= 4; r++) {
      let hit = false;
      for (let dy = -r; dy <= r && !hit; dy++) for (let dx = -r; dx <= r && !hit; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        if (out.path[yy * w + xx]) hit = true;
      }
      if (hit) { clearance = Math.min(clearance, r); break; }
    }
  }
  out.stats = {
    area,
    path: pathCount,
    pathPct: (pathCount / area) * 100,
    trees,
    benches,
    shed: shedAt,
    clearance: trees ? clearance : 0,
    cellsPerYard: k,
  };
  return out;
}

// ─── R57：接入共享 World ───────────────────────────────────────────────────
import { classifyCourtyards } from '../core/courtyards.js';
import { buildCellIndex } from '../core/spatial.js';

/** 网格的平均边长（格距），把「片中格」换成世界单位。 */
export function cellPitch(world) {
  let s = 0, n = 0;
  for (const c of world.cells) { for (let i = 0; i < c.n; i++) { const a = c.pts[i], b = c.pts[(i + 1) % c.n]; s += Math.hypot(b.x - a.x, b.z - a.z); n++; } if (n > 4000) break; }
  return n ? s / n : 1;
}

/**
 * 找 World 里的「后院」：被建筑围死的一块地。两种来源都收：
 *   ① R 已有 core/courtyards.js classifyCourtyards 的封闭铺地院（顶 1 层建筑铺地、四周 ≥2 层墙）；
 *   ② 裸地院：顶是岩石（没盖房）的连通地块（同一地面高度），它的每条外边都贴着比它高的建筑列 —— 1238474550511308800 里
 *      「封闭的院子自动长草、生路、长树、出小屋」，围合是前提（漏一条边就整块不填）。
 * 返回 [{kind:'paved'|'garden', cells:[id]}]。maxCells 限制单院大小（太大就不是后院了）。
 */
export function findWorldYards(world, { maxCells = 600, minCells = 4 } = {}) {
  const out = [];
  for (const comp of classifyCourtyards(world).components) {
    if (comp.length >= minCells && comp.length <= maxCells) out.push({ kind: 'paved', cells: comp.map((c) => c.id) });
  }
  const cells = world.cells, seen = new Uint8Array(cells.length);
  const bare = (c) => { const t = world.top(c); return t >= 1 && world.isRock(c, t) && !world.river[c.id]; };
  for (const s of cells) {
    if (seen[s.id] || !bare(s)) continue;
    const g = world.top(s), comp = [], stack = [s];
    let closed = true;
    seen[s.id] = 1;
    while (stack.length) {
      const c = stack.pop(); comp.push(c.id);
      for (let i = 0; i < c.n; i++) {
        const nb = world.neighbor(c, i);
        if (!nb) { closed = false; continue; }
        if (bare(nb) && world.top(nb) === g) { if (!seen[nb.id]) { seen[nb.id] = 1; stack.push(nb); } continue; }
        // 围墙 = 顶是建筑且比院地高；否则（水、更低的地、同高铺地、岩坎）都算缺口
        if (!(world.topIsBuilt(nb) && world.top(nb) > g)) closed = false;
      }
    }
    if (closed && comp.length >= minCells && comp.length <= maxCells) out.push({ kind: 'garden', cells: comp });
  }
  return out;
}

/**
 * 把一个格子院栅格化（每格距 px 个像素）后跑原版 planBackyard，结果映射回世界坐标。
 * 返回 {plan, px, points:{path,tree,bench}, shed:{x,z,cell}|null, w, h}。
 */
export function worldBackyard(world, yardCells, { px = 4, index = null, seed = 7, pathWidth = 1.0, treeDensity = 0.55 } = {}) {
  const idx = index || buildCellIndex(world.grid);
  const set = new Set(yardCells), cs = yardCells.map((id) => world.cells[id]);
  const step = cellPitch(world) / px;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const c of cs) { x0 = Math.min(x0, c.minX ?? c.cx); x1 = Math.max(x1, c.maxX ?? c.cx); z0 = Math.min(z0, c.minZ ?? c.cz); z1 = Math.max(z1, c.maxZ ?? c.cz); }
  x0 -= step * 2; z0 -= step * 2; x1 += step * 2; z1 += step * 2;
  const w = Math.max(3, Math.ceil((x1 - x0) / step)), h = Math.max(3, Math.ceil((z1 - z0) / step));
  const solid = new Uint8Array(w * h).fill(1), owner = new Int32Array(w * h).fill(-1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = idx.cellAt(x0 + (x + 0.5) * step, z0 + (y + 0.5) * step);
    if (c && set.has(c.id) && x > 0 && y > 0 && x < w - 1 && y < h - 1) { solid[y * w + x] = 0; owner[y * w + x] = c.id; }
  }
  const plan = planBackyard(w, h, solid, { seed, pathWidth, treeDensity });
  const toW = (i) => ({ x: x0 + ((i % w) + 0.5) * step, z: z0 + (((i / w) | 0) + 0.5) * step, cell: owner[i] });
  const points = { path: [], tree: [], bench: [] };
  for (let i = 0; i < w * h; i++) { if (plan.path[i]) points.path.push(toW(i)); if (plan.tree[i]) points.tree.push(toW(i)); if (plan.bench[i]) points.bench.push(toW(i)); }
  let shed = null;
  if (plan.stats.shed) {
    const [sx, sy] = plan.stats.shed;
    const x = x0 + (sx + 1) * step, z = z0 + (sy + 1.5) * step;
    const c = idx.cellAt(x, z);
    shed = { x, z, cell: c && set.has(c.id) ? c.id : owner[sy * w + sx] };
  }
  return { plan, px, step, w, h, x0, z0, points, shed };
}

/**
 * R58：原文 1238474550511308800 "if you build an enclosed area it becomes a backyard"——触发是**把一块地围起来**。
 * findWorldYards 只认已经围死的院（原判据，不放宽）；共享岛 / 首页岛上没有现成的封闭院，能力跑不到。
 * 这里找「贴着现有楼、补几段墙就能围死」的院：从紧贴建筑的裸地格出发，在同高裸地里按 BFS 取 size 格，
 * 外圈每格要么已是比院地高的建筑（现成墙），要么是可加墙的陆地（非河道、非水、不在网格边）；
 * 补墙 = 外圈格从其顶层往上加建筑体素到院地 +1 层（落地成列，不悬空）。补完后 findWorldYards 原判据成立。
 * 返回 [{cells, g, walls:[{cell, from, to}], existing, ring}]，existing/ring 越大越接近「半围合院」。
 */
export function enclosableYards(world, { size = 6, maxLevel = 11 } = {}) {
  const cells = world.cells, out = [], keys = new Set();
  const taken = new Set(findWorldYards(world).flatMap((y) => y.cells));   // 已围死的院不再拆分围墙
  const bare = (c) => { const t = world.top(c); return t >= 1 && world.isRock(c, t) && !world.river[c.id] && !taken.has(c.id); };
  const isWall = (c, g) => world.topIsBuilt(c) && world.top(c) > g;
  for (const s of cells) {
    if (!bare(s)) continue;
    const g = world.top(s);
    let touches = false;
    for (let i = 0; i < s.n; i++) { const nb = world.neighbor(s, i); if (nb && isWall(nb, g)) touches = true; }
    if (!touches) continue;
    const yard = [s], inYard = new Set([s.id]);
    for (let q = 0; q < yard.length && yard.length < size; q++) {
      const c = yard[q];
      for (let i = 0; i < c.n && yard.length < size; i++) {
        const nb = world.neighbor(c, i);
        if (nb && !inYard.has(nb.id) && bare(nb) && world.top(nb) === g) { inYard.add(nb.id); yard.push(nb); }
      }
    }
    if (yard.length < size) continue;
    const key = yard.map((c) => c.id).sort((a, b) => a - b).join(',');
    if (keys.has(key)) continue;
    keys.add(key);
    const ring = new Map();
    let ok = true;
    for (const c of yard) for (let i = 0; i < c.n; i++) {
      const nb = world.neighbor(c, i);
      if (!nb) { ok = false; break; }
      if (!inYard.has(nb.id)) ring.set(nb.id, nb);
    }
    if (!ok) continue;
    const walls = [];
    let existing = 0;
    for (const r of ring.values()) {
      if (isWall(r, g)) { existing++; continue; }
      const t = world.top(r);
      if (t < 1 || world.river[r.id] || taken.has(r.id) || t + 1 > maxLevel) { ok = false; break; }
      walls.push({ cell: r.id, from: t + 1, to: Math.max(t + 1, g + 1) });
    }
    if (!ok) continue;
    out.push({ cells: yard.map((c) => c.id), g, walls, existing, ring: ring.size });
  }
  return out.sort((a, b) => b.existing / b.ring - a.existing / a.ring || a.walls.length - b.walls.length);
}
