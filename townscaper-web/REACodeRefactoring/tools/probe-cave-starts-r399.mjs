// 只读探针（r399 第二支）：`carveBadNorthCaves` 在 mixed 网格上「0 条穿山隧道」的归因。
// 复刻 carve 的筛选条件（不改 src），输出起始格数量、可穿山候选、以及实际 carve 结果逐格实心性。
const { buildQuadGrid, buildMixedGrid } = await import('../src/core/grid.js');
const { decorateCells } = await import('../src/core/spatial.js');
const { generateBadNorth } = await import('../src/badnorth/island.js');
const { World } = await import('../tests/fixtures/g5-battle.mjs');

for (const kind of ['quad', 'mixed']) {
  const grid = (kind === 'mixed' ? buildMixedGrid : buildQuadGrid)({ radius: kind === 'mixed' ? 9 : 8, seed: 7 });
  decorateCells(grid);
  const world = new World(grid);
  // 先只生地形 + 玩法层，但不挖洞 —— 通过 caves: 0 拿「洞前」地形
  generateBadNorth(world, 7, { caves: 0 });
  const cells = world.cells, nb = (c) => c.edgeNeighbors.filter((id) => id >= 0).map((id) => cells[id]);
  const low = (c, f) => world.top(c) >= 1 && world.top(c) <= f + 1 && world.top(c) >= f;
  const high = (c, f) => world.top(c) >= f + 2 && world.isSolid(c, f + 1) && world.isSolid(c, f + 2) && world.isSolid(c, f);
  const starts = [];
  for (const c of cells) for (const f of [1, 2]) if (high(c, f) && nb(c).some((o) => world.top(o) === f)) { starts.push([c.id, f, world.top(c)]); break; }
  // 对每个起点算：能否在 maxLen=4 内走出一条「另一侧有低地」的路（不消耗 rng，穷举）
  const best = (s, f) => {
    let out = { through: false, len: 0 };
    const seen = new Set([s.id]);
    const walk = (cur, depth, carved) => {
      const mouth = nb(cur).filter((o) => world.top(o) === f);
      const other = nb(cur).filter((o) => low(o, f) && !mouth.includes(o) && !carved.has(o.id));
      if (other.length && depth > 0) { out.through = true; out.len = Math.max(out.len, depth); }
      if (depth + 1 >= 4) return;
      for (const o of nb(cur)) {
        if (carved.has(o.id) || !high(o, f)) continue;
        walk(o, depth + 1, new Set([...carved, o.id]));
      }
    };
    walk(s, 1, new Set([s.id]));
    return out;
  };
  const fits = starts.map(([id, f]) => ({ id, f, top: cells[id] ? world.top(cells[id]) : null, ...best(cells[id], f) }));
  const throughPossible = fits.filter((x) => x.through);
  // 洞前的地形高度分布（f=1 起点的邻格高度直方图）
  const hist = {};
  for (const c of cells) { const t = world.top(c); hist[t] = (hist[t] || 0) + 1; }
  console.log(JSON.stringify({ kind, cells: cells.length, starts: starts.length, throughPossible: throughPossible.length,
    throughIds: throughPossible.slice(0, 8), maxLenPossible: throughPossible.map((x) => x.len).sort((a, b) => b - a)[0] ?? 0,
    topHist: hist, unreachable: world.bnNavFix?.unreachableAfter }, null, 1));
}
