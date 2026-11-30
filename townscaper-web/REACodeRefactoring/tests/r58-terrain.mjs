// 第 58 批 c1：原版 engine/terrain.js（buildTerrain）→ R src/terrain/terrace-classic.js，同网格逐格对照。
// 原文："the *same* irregular quad grid as the town. A cell is a cell"。
import assert from 'node:assert/strict';
import { classicWorld, diffTops } from './r58-c1-helpers.mjs';
import { buildTerrain, TERRAIN_PALETTE as P0 } from '../../REACode/engine/terrain.js';
import { generateTerracedTerrain, TERRAIN_PALETTE } from '../src/terrain/terrace-classic.js';

assert.deepEqual(TERRAIN_PALETTE.colors, P0.colors, '梯田色板 15 色一致');
for (const opts of [{}, { seed: 9, levels: 8, coast: 0.95 }, { radius: 10, hexSize: 0.8, seed: 1 }]) {
  const o = { radius: 16, hexSize: 0.62, jitter: 0.22, ...opts };
  const ref = buildTerrain(o);
  const { grid, world } = classicWorld(o);
  const r = generateTerracedTerrain(world, o);
  const d = diffTops(grid.cells, world, ref.town);
  assert.equal(d.tops, 0, `顶层逐格一致 ${JSON.stringify(opts)}`);
  assert.equal(d.colors, 0, `色槽逐格一致 ${JSON.stringify(opts)}`);
  assert.equal(r.filled, ref.filled, '陆地格数一致');
  assert.ok(r.filled > 20, '确有陆地');
  assert.ok(grid.cells.every((c) => world.solid[c.id] === world.rock[c.id]), 'R：梯田列全标 rock');
  // 去坑：不存在比所有邻居都低 ≥2 层的格
  for (const c of grid.cells) { const t = world.top(c); const nb = c.edgeNeighbors.filter((i) => i >= 0).map((i) => world.top(grid.cells[i])); if (nb.length) assert.ok(Math.max(...nb) - t < 3); }
}
console.log('r58-terrain ok');
