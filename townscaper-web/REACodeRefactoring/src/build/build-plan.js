/**
 * build-plan.js — 「岛是怎么一块块长出来的」的**静层**（r65 先静后动）：
 * 实测常量（PASSES / MEASURED / WEIGHT / INTERIOR / FOAM / PALETTES）、模块清单（makeTown / worldBuildModules）
 * 与分趟计划（planBuild）。全部是岛形的纯函数，不含时间；计划生成后冻结，动层 build-grow.js 只读它。
 * 出处与实测见 build-anim.js 头注（818857408848130048 / 802496920790777856 / 806856212260278272）。
 */

/** 构建趟。at = 该趟结束时累计体量（占最终 100），mode = 该趟怎么提交。 */
export const PASSES = [
  { key: 'plate', label: '底板', at: 10, mode: 'stream', t0: 0 },
  { key: 'walls', label: '墙 / 门洞', at: 18, mode: 'stream', t0: 0.03 },
  // 后面三趟的**内容**片子分辨不出来（802 只证明"盖板晚于墙"），只知道是整批提交，
  // 所以标签只写它排在墙之后，不硬安名字。
  { key: 'decks', label: '盖板 / 屋顶', at: 43, mode: 'flush', t0: 0.933 },
  { key: 'batch', label: '第二批（线脚 / 台阶 / 门廊）', at: 80, mode: 'flush', t0: 0.966 },
  { key: 'foam', label: '岸线泡沫', at: 100, mode: 'flush', t0: 1.0 },
];

/** 片中实测的两条进度曲线（秒 → 面积 %）。 */
export const MEASURED = {
  818857408848130048: [[1.287, 0.09], [1.686, 0.84], [2.186, 2.03], [2.787, 3.02], [3.487, 4.81],
    [3.587, 5.12], [3.687, 7.05], [3.787, 8.96], [3.986, 15.43], [4.087, 21.81],
    [4.186, 40.2], [4.285, 50.47]],
  806856212260278272: [[3.289, 15.47], [3.489, 16.55], [3.589, 19.29], [3.689, 23.35], [3.789, 26.08],
    [3.889, 26.1], [3.989, 27.53], [4.089, 34.42], [4.189, 39.01], [4.288, 40.57],
    [4.389, 47.37], [4.489, 51.41], [4.589, 59.12], [4.689, 72.71], [4.789, 73.95]],
};

/** 敞口内部色：802 帧里量化到的两簇黑。 */
export const INTERIOR = '#232222';
export const INTERIOR_DARK = '#1c1c1b';

/** 岸线泡沫：带厚 / 岛宽 = 2.3%（818 量到 7px / 299px）。 */
export const FOAM = { widthRatio: 0.023, color: '#eef3f4', delayAfterDeck: 0.1 };

/**
 * 806 里同一栋建筑换了三套色板（f018/f019/f020）。
 * 关键不是三个颜色，而是**明度几乎不动、动的是色相和饱和**：
 *   陶土 #c46f58 h13 s0.55 v0.77 ／ 丁香 #b9acd5 h259 s0.19 v0.84 ／ 薄荷 #81dfba h156 s0.42 v0.87
 * 所以换色板 = 保 v、最短弧转 h、重映射 s。这也解释了片子里换色时"体块感不变、只是变了色"。
 */
export const PALETTES = {
  terracotta: { wall: '#c46f58', h: 13, s: 0.55, v: 0.77 },
  lilac: { wall: '#b9acd5', h: 259, s: 0.19, v: 0.84 },
  mint: { wall: '#81dfba', h: 156, s: 0.42, v: 0.87 },
};

/**
 * 体量权重。**这组是按实测曲线反解的，不是物理面积**（每趟一个参数，5 个参数对 11 个采样点）。
 * 反解的理由：真实像素面积由相机决定，换机位全变；而"每趟占最终体量的多少"是构建器的属性。
 * 既然拟合了，就必须给不拟合的基线做对照 —— lab 里同时算 'equal'（每块一样重）和
 * 'linear'（不分趟、匀速铺）两条基线的 RMS，模型的解释力 = 基线 RMS / 本模型 RMS。
 */
// 键是模块的 kind（不是 pass 名），线脚那趟的 kind 叫 trim —— 名字对不上就会静默退化成 1.0，
// 一开始就是这么错的：batch 那趟算出来只有 15.0，把台阶位置整体拖低了 5 个点。
export const WEIGHT = { plate: 0.16, wall: 0.17, deck: 0.5, trim: 1.45, foam: 0.29 };

/**
 * 造一个可建的小镇：footprint 是一块 10×10 的有机团（818 的岛就是这种轮廓），
 * 上面十几栋楼，每栋 1–5 层。模块按五趟分好。
 */
export function makeTown(seed = 7) {
  let s = seed;
  const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const N = 10;
  const cells = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = x - (N - 1) / 2, dy = y - (N - 1) / 2;
    const r = Math.hypot(dx, dy) + (rnd() - 0.5) * 1.6;   // 有机边界：半径带抖动
    if (r < 4.4) cells.push({ x, y });
  }
  const isCell = new Set(cells.map((c) => c.x + ',' + c.y));
  const modules = [];

  for (const c of cells) modules.push({ pass: 'plate', kind: 'plate', x: c.x, y: c.y, z: 0 });

  // 楼：越靠里越高（片子里的塔都在中间）
  const builds = [];
  for (const c of cells) {
    const d = Math.hypot(c.x - (N - 1) / 2, c.y - (N - 1) / 2);
    if (d > 3.1 || rnd() < 0.55) continue;
    builds.push({ ...c, floors: Math.max(1, Math.round(4.6 - d + rnd() * 1.2)) });
  }
  for (const b of builds) {
    for (let f = 0; f < b.floors; f++) {
      modules.push({ pass: 'walls', kind: 'wall', x: b.x, y: b.y, z: f, floors: b.floors });
    }
  }
  for (const b of builds) modules.push({ pass: 'decks', kind: 'deck', x: b.x, y: b.y, z: b.floors, floors: b.floors });
  for (const b of builds) modules.push({ pass: 'batch', kind: 'trim', x: b.x, y: b.y, z: b.floors, floors: b.floors });
  // 泡沫：只沿"有格子但邻居不是格子"的边，每条边一段
  for (const c of cells) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!isCell.has((c.x + dx) + ',' + (c.y + dy))) {
        modules.push({ pass: 'foam', kind: 'foam', x: c.x, y: c.y, z: 0, dx, dy });
      }
    }
  }
  for (const m of modules) m.area = WEIGHT[m.kind] ?? 1;
  return { cells, builds, modules, N };
}

/** 把模块分趟；趟内按体量从小到大（818 的画面就是小碎片先落、大面后落）。 */
export function planBuild(modules) {
  const byPass = new Map(PASSES.map((p) => [p.key, []]));
  for (const m of modules) byPass.get(m.pass)?.push(m);
  const order = [];
  for (let i = 0; i < PASSES.length; i++) {
    const list = byPass.get(PASSES[i].key) || [];
    list.sort((a, b) => a.area - b.area);
    for (const m of list) order.push({ ...m, passIndex: i });
  }
  const total = order.reduce((s, m) => s + m.area, 0) || 1;
  return Object.freeze({ order: Object.freeze(order.map(Object.freeze)), total, counts: Object.freeze(PASSES.map((p) => (byPass.get(p.key) || []).length)) });
}

// ─── R57：接入共享 World ───────────────────────────────────────────────────
/**
 * 把共享 World 拆成与 makeTown 同口径的五趟模块（818857408848130048 的「零件一片片出现 → 合拢 → 最后才出现白岸线」）：
 *   plate = 每块陆地（第 1 层实心）一块底板；wall = 每个建筑体素一块墙；
 *   deck/trim = 每根建筑列顶一块盖板 + 一圈线脚；foam = 陆地格朝水/网格外的每条边一段岸线泡沫。
 * x/y 用格心 (cx, cz)，z 用层号；cell 记格 id，显示层按它定位。权重仍是 WEIGHT（按实测曲线反解）。
 */
export function worldBuildModules(world) {
  const modules = [], builds = [], cells = [];
  for (const c of world.cells) {
    if (!world.isLand(c)) continue;
    cells.push({ x: c.cx, y: c.cz, cell: c.id });
    const g = world.ground(c);
    modules.push({ pass: 'plate', kind: 'plate', cell: c.id, x: c.cx, y: c.cz, z: g });
    const t = world.top(c);
    let floors = 0;
    for (let lv = 1; lv <= t; lv++) if (world.isBuilt(c, lv)) floors++;
    if (floors) {
      builds.push({ x: c.cx, y: c.cz, cell: c.id, floors });
      for (let lv = 1; lv <= t; lv++) if (world.isBuilt(c, lv)) modules.push({ pass: 'walls', kind: 'wall', cell: c.id, x: c.cx, y: c.cz, z: lv, floors });
      if (world.topIsBuilt(c)) {
        modules.push({ pass: 'decks', kind: 'deck', cell: c.id, x: c.cx, y: c.cz, z: t, floors });
        modules.push({ pass: 'batch', kind: 'trim', cell: c.id, x: c.cx, y: c.cz, z: t, floors });
      }
    }
    for (let i = 0; i < c.n; i++) {
      const nb = world.neighbor(c, i);
      if (!nb || !world.isLand(nb)) modules.push({ pass: 'foam', kind: 'foam', cell: c.id, edge: i, x: c.cx, y: c.cz, z: g });
    }
  }
  for (const m of modules) m.area = WEIGHT[m.kind] ?? 1;
  return { cells, builds, modules };
}
