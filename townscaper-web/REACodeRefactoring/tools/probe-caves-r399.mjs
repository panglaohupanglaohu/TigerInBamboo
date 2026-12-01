// 只读探针（r399）：洞穴岛 `tests/bncaves-island-battle.mjs` 第 36 行红的原因归因。
// 用法：node tools/probe-caves-r399.mjs
// 输出：每条穿山隧道的 floor f、逐格 top/ground/实心性、navFix 台账；不写任何文件。
const { buildQuadGrid, buildMixedGrid } = await import('../src/core/grid.js');
const { decorateCells } = await import('../src/core/spatial.js');
const { generateBadNorth } = await import('../src/badnorth/island.js');
const { World } = await import('../tests/fixtures/g5-battle.mjs');

for (const kind of ['quad', 'mixed']) {
  const grid = (kind === 'mixed' ? buildMixedGrid : buildQuadGrid)({ radius: kind === 'mixed' ? 9 : 8, seed: 7 });
  decorateCells(grid);
  const world = new World(grid);
  generateBadNorth(world, 7, { caves: 3 });
  const through = world.bnCaves.filter((t) => t.through);
  const out = { kind, tunnels: world.bnCaves.length, through: through.length, navFix: world.bnNavFix, tunnelsInfo: [] };
  for (const tn of through) {
    const f = tn.floor;
    const rows = [];
    for (const id of tn.cells) {
      const c = world.cells[id];
      const solid = [0, 1, 2, 3, 4].map((d) => (world.isSolid(c, f + d) ? 1 : 0));
      rows.push({ id, top: world.top(c), ground: world.ground(c), f, solidFromF: solid.join(''), len: tn.cells.length });
    }
    // 按「实心从 f 起 1 0 0 1」标准分档统计
    const ok = rows.filter((r) => r.solidFromF.startsWith('1001')).length;
    out.tunnelsInfo.push({ floor: f, cells: tn.cells.length, okCells: ok, sample: rows.slice(0, 6) });
  }
  console.log(JSON.stringify(out, null, 1));
}
