/**
 * module-census.js — "378 个模块覆盖所有情况"到底是多少情况：把邻居掩码按对称群约简。
 * 重构自 REACode/src/modulecensus.js（实验页 REACode/modulecensuslab.html）。
 * 本仓 src/build/module-catalog-r56.js 已按"每格角上下 8 位签名"列出真实网格用到的件；
 * 这里补原模块的另一条口径：水平邻居掩码在 D4 下的等价类普查（纯函数，只依赖 World 的位掩码字段）。
 *
 * 依据：
 *   1189109278361165825（2019-10-29）"at a count of 378 I've now built enough modules to cover all possible
 *     cases in whatever funky townscape you might want to build with this."
 *   1279107097108635649（2020-07-03）"Here's a tour of the puzzle pieces ... To date, there are 545 of them."
 *   → 件 545、模块 378；"覆盖所有情况"的前提是情况有限且做过对称约简。
 *     8 邻域掩码 256 种，在 D4（旋转 4 + 镜像 4）下只剩 51 类。
 *
 * 规则（原模块"为什么这样写"）：
 *   ① 情况数必须给对称群，否则没有唯一答案。
 *   ② 378 是模块件数（含屋顶 / 门窗 / 海岸等非邻居维度），不是掩码类数，不硬凑。
 *   ③ census 必须能被证伪：换一座城，"用了几类 / 最稀有的一类"就该变。
 *
 * ⚠ RING 偶数下标是斜角、奇数下标才是 4 邻（原模块第一版取反导致 2×2 被标成"尽头 ×4"）。
 */

export const RING = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];
export const EDGE = [1, 3, 5, 7];          // N, E, S, W 的位号
export const N = 1 << 1, E = 1 << 3, S = 1 << 5, W = 1 << 7;
export const MEASURED = { modules: 378, pieces: 545, modulesSrc: '1189109278361165825', piecesSrc: '1279107097108635649', d4Orbits: 51 };

/** D4 的 8 个变换，作用在 (x,z) 上。 */
export const D4 = [
  (x, z) => [x, z], (x, z) => [-z, x], (x, z) => [-x, -z], (x, z) => [z, -x],
  (x, z) => [-x, z], (x, z) => [x, -z], (x, z) => [z, x], (x, z) => [-z, -x],
];

/** 把掩码（bit i = RING[i] 有人）按某个 D4 变换重排，返回新掩码。 */
export function transformMask(mask, f) {
  const pos = new Set();
  for (let i = 0; i < RING.length; i++) if (mask & (1 << i)) pos.add(RING[i][0] + ',' + RING[i][1]);
  let out = 0;
  for (let i = 0; i < RING.length; i++) {
    const [x, z] = f(RING[i][0], RING[i][1]);
    if (pos.has(x + ',' + z)) out |= 1 << i;
  }
  return out;
}

/** 掩码的规范形（8 个变换里最小的那个）。 */
export function canonMask(mask) {
  let best = mask;
  for (const f of D4) { const t = transformMask(mask, f); if (t < best) best = t; }
  return best;
}

export const popcount = (m) => { let n = 0; while (m) { m &= m - 1; n++; } return n; };

/** 掩码空间 → 等价类：{ orbits: Map<canon,count>, bySize, total }。 */
export function maskOrbits() {
  const orbits = new Map();
  for (let m = 0; m < 256; m++) { const c = canonMask(m); orbits.set(c, (orbits.get(c) || 0) + 1); }
  const bySize = {};
  for (const c of orbits.keys()) { const n = popcount(c); bySize[n] = (bySize[n] || 0) + 1; }
  return { orbits, bySize, total: orbits.size };
}

/** 把 4 邻掩码说成人话：独格 / 尽头 / 拐角 / 直通 / T 字 / 四通 */
export function maskLabel(mask) {
  const n = EDGE.filter((b) => mask & (1 << b)).length;
  if (n === 0) return '独格';
  if (n === 1) return '尽头';
  if (n === 2) return ((mask & N) && (mask & S)) ? '直通 N-S' : ((mask & E) && (mask & W)) ? '直通 E-W' : '拐角';
  if (n === 3) return 'T 字';
  return '四通';
}

/**
 * 通用普查：nodes 是件的键，nbrs(key) 返回按环序的 4 个邻居键（不存在为 null）。
 * 件数 / 连通块数 / 件级掩码类数 / 最大块 / 直方图。
 */
export function censusGraph(nodes, nbrs) {
  const set = new Set(nodes), seen = new Set(), clusters = [];
  for (const key of set) {
    if (seen.has(key)) continue;
    const stack = [key], comp = [];
    seen.add(key);
    while (stack.length) {
      const k = stack.pop(); comp.push(k);
      for (const nk of nbrs(k)) if (nk != null && set.has(nk) && !seen.has(nk)) { seen.add(nk); stack.push(nk); }
    }
    clusters.push(comp);
  }
  const hist = new Map();
  for (const key of set) {
    let mask = 0;
    nbrs(key).forEach((nk, i) => { if (i < 4 && nk != null && set.has(nk)) mask |= 1 << EDGE[i]; });
    const c = canonMask(mask);
    hist.set(c, (hist.get(c) || 0) + 1);
  }
  const sorted = [...hist.entries()].sort((a, b) => b[1] - a[1]);
  return {
    pieces: set.size,
    clusters: clusters.length,
    pieceCases: hist.size,
    biggest: clusters.reduce((a, b) => Math.max(a, b.length), 0),
    hist: sorted.map(([mask, n]) => ({ mask, n, label: maskLabel(mask) })),
  };
}

/**
 * 一座城的普查（原模块 census）。town: Map<'x,z', {stories}>；相邻 = 面相邻（4 邻）。
 * 邻居按 N, E, S, W 顺序给出，与 EDGE 位号一一对应。
 */
export function census(town) {
  const nb = (key) => {
    const [x, z] = key.split(',').map(Number);
    return EDGE.map((b) => { const [dx, dz] = RING[b]; const k = (x + dx) + ',' + (z + dz); return town.has(k) ? k : null; });
  };
  return censusGraph([...town.keys()], nb);
}

/**
 * 共享 World 上的普查（重构版接线）：每个建筑体素（格, 层）= 一件；邻居 = 同层、沿格边相邻且也是建筑。
 * 四边形格的 4 条边按环序 → N/E/S/W 位；D4 规范形消掉"从哪条边起算 / 绕向"的差别。
 * 非四边形格（三角格等）只取前 4 条边，并单独计数 nonQuad，让缺口显形而不是悄悄吞掉。
 */
export function censusWorld(world, { builtOnly = true } = {}) {
  const cells = world.grid.cells, nodes = [];
  const has = (id, lv) => id >= 0 && ((world.solid[id] >> (lv - 1)) & 1) === 1 && (!builtOnly || ((world.rock[id] >> (lv - 1)) & 1) === 0);
  let nonQuad = 0;
  for (const c of cells) {
    const m = world.solid[c.id];
    if (!m) continue;
    for (let lv = 1; lv <= 32 - Math.clz32(m); lv++) if (has(c.id, lv)) { nodes.push(c.id * 64 + lv); if (c.n !== 4) nonQuad++; }
  }
  const nb = (key) => {
    const id = Math.floor(key / 64), lv = key % 64, c = cells[id];
    const out = [];
    for (let i = 0; i < 4; i++) { const j = i < c.n ? c.edgeNeighbors[i] : -1; out.push(j >= 0 && has(j, lv) ? j * 64 + lv : null); }
    return out;
  };
  const r = censusGraph(nodes, nb);
  // 每件的类别（给显示层上色）：key → canon mask
  const pieceMask = new Map();
  for (const k of nodes) { let mask = 0; nb(k).forEach((x, i) => { if (x != null) mask |= 1 << EDGE[i]; }); pieceMask.set(k, canonMask(mask)); }
  const fourNbrOrbits = new Set([...Array(16)].map((_, m) => canonMask(EDGE.reduce((s, b, i) => (m & (1 << i) ? s | (1 << b) : s), 0)))).size;
  return { ...r, nonQuad, pieceMask, fourNbrOrbits, gap: fourNbrOrbits - r.pieceCases };
}

/** 造几座测试城：单格、2×2、L 形、长条、带湖的 5×5、6×6 甜甜圈（原模块 sampleTowns）。 */
export function sampleTowns() {
  const mk = (cells) => new Map(cells.map(([x, z]) => [x + ',' + z, { stories: 1 }]));
  return {
    '单格': mk([[0, 0]]),
    '2×2': mk([[0, 0], [1, 0], [0, 1], [1, 1]]),
    'L 形': mk([[0, 0], [1, 0], [0, 1]]),
    '长条 1×5': mk([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]]),
    '5×5 带湖': mk(Array.from({ length: 25 }, (_, i) => [i % 5, (i / 5) | 0]).filter(([x, z]) => !(x === 2 && z === 2))),
    '6×6 甜甜圈': mk(Array.from({ length: 36 }, (_, i) => [i % 6, (i / 6) | 0]).filter(([x, z]) => !(x >= 1 && x <= 4 && z >= 1 && z <= 4))),
  };
}
