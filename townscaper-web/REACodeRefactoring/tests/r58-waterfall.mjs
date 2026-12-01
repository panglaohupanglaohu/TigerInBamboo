// 第 58 批 c1：原版 engine/waterfall.js → R src/water/waterfall-ribbons.js。1007587812462530561「Proper games have waterfalls」。
import assert from 'node:assert/strict';
import { mesaWorld } from './r58-motion-common.mjs';
import { loadThree } from './r58-c1-helpers.mjs';
await loadThree();
const { createWaterfalls: REF } = await import('../../REACode/engine/waterfall.js');
const { createWaterfalls } = await import('../src/water/waterfall-ribbons.js');
const { carveRivers: classicRivers } = await import('../../REACode/engine/rivers.js');   // 原版 world.html 的河
const { carveRivers } = await import('../src/terrain/generate.js');
let total = 0;
for (const seed of [7, 3, 11]) {
  const { world, grid } = await mesaWorld(seed);
  const rivers = classicRivers(world, grid, { seed });
  for (const opt of [{ minDrop: 2, levelHeight: 0.42, width: 0.17 }, { minDrop: 1, intoLow: null, levelHeight: 0.5 }]) {
    const a = REF(world, grid, rivers, opt), b = createWaterfalls(world, grid, rivers, opt);
    assert.deepEqual(b.sites, a.sites, '瀑布落点一致'); assert.deepEqual(b.stats(), a.stats());
    assert.equal(b.group.children.length, a.group.children.length);
    b.group.children.forEach((m, i) => assert.deepEqual([...m.geometry.attributes.position.array], [...a.group.children[i].geometry.attributes.position.array], '缎带/泡沫几何一致'));
    for (const s of b.sites) {
      assert.ok(s.drop >= (opt.minDrop) * opt.levelHeight - 1e-9, '只在落差 ≥ minDrop 级处');
      assert.ok(s.topY > s.bottomY, '从上往下挂');
    }
    if (opt.intoLow !== null) for (const s of b.sites) assert.ok(s.bottomY <= 1 * opt.levelHeight + 1e-9, '只留落进低处的');
    b.update(0, 2.5); assert.equal(b.group.children[0]?.material.uniforms.uTime.value ?? 2.5, 2.5, '滚动条纹相位');
    total += b.sites.length;
    a.dispose(); b.dispose();
  }
}
assert.ok(total > 30, `瀑布数 ${total}`);
// R 网格（buildQuadGrid，c.n 取实际边数）也能跑
const { testWorld } = await import('./r58-c1-helpers.mjs');
const w = testWorld(); carveRivers(w, { seed: 2 });
const r = createWaterfalls(w, w.grid, { cells: w.cells.filter((c) => w.river[c.id]).map((c) => c.id) }, { minDrop: 1, intoLow: null, levelHeight: 0.5 });
console.log('r58-waterfall ok', { classicFalls: total, rWorldFalls: r.stats().falls });
