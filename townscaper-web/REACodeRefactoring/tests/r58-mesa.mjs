// 第 58 批 c1：原版 engine/mesa.js → R src/terrain/mesa-classic.js，同一张原版网格上逐格对照（顶层 / 色槽 / 房子）。
// 原文："A mesa is a *thresholded* field … the sides come out vertical"；"a cliff is a column that noise placed"。
import assert from 'node:assert/strict';
import { classicWorld, diffTops } from './r58-c1-helpers.mjs';
import { buildMesa, MESA_PALETTE as P0, WALL_SLOTS as W0, TOP_SLOTS as T0 } from '../../REACode/engine/mesa.js';
import { generateMesaClassic, MESA_PALETTE, WALL_SLOTS, TOP_SLOTS, CLASSIC_MAX_HEIGHT } from '../src/terrain/mesa-classic.js';

assert.deepEqual(MESA_PALETTE.colors, P0.colors, '台地色板 16 色与原版一致');
assert.deepEqual([...WALL_SLOTS], [...W0]); assert.deepEqual([...TOP_SLOTS], [...T0]);
assert.equal(CLASSIC_MAX_HEIGHT, 9, '原版 Town MAX_HEIGHT = 9');

for (const opts of [{}, { seed: 3, towers: 5, caves: 4, houses: 8 }, { radius: 12, hexSize: 0.6, seed: 11, maxLevels: 8 }]) {
  const o = { radius: 19, hexSize: 0.46, jitter: 0.2, ...opts };
  const ref = buildMesa(o);
  const { grid, world } = classicWorld(o);
  const r = generateMesaClassic(world, o);
  const d = diffTops(grid.cells, world, ref.town);
  assert.equal(d.tops, 0, `顶层逐格一致 ${JSON.stringify(opts)}`);
  assert.equal(d.colors, 0, `色槽逐格一致 ${JSON.stringify(opts)}`);
  // 打洞：底部 1-2 层被挖空的格（top ≥3 但 1 层不实）与原版同一批
  const caves = (t, s) => grid.cells.filter((c) => t.top(c) >= 3 && !s(c)).map((c) => c.id).join();
  assert.equal(caves(world, (c) => world.isSolid(c, 1)), caves(ref.town, (c) => ref.town.isSolid(c, 1)), '洞口同位置');
  assert.deepEqual(r.houses.map((h) => [h.cell.id, h.top, h.spire]), ref.houses.map((h) => [h.cell.id, h.top, h.spire]), '平顶房子同格同高同尖塔');
  const maxTop = Math.max(...grid.cells.map((c) => world.top(c)));
  assert.ok(maxTop <= 9, '柱高按原版截断到 9');
  assert.ok(grid.cells.some((c) => world.top(c) >= 4), '有高台');
  assert.ok(grid.cells.every((c) => world.solid[c.id] === world.rock[c.id]), 'R：台地列全标 rock（按地形画，不当建筑）');
}
console.log('r58-mesa ok');
