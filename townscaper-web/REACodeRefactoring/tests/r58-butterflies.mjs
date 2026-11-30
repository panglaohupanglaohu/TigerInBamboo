// 第 58 批 c1：原版 engine/butterflies.js → R src/life/butterflies-orbit.js。1273520600221433857。
import assert from 'node:assert/strict';
import { mesaWorld, matDiff } from './r58-motion-common.mjs';
const { world, grid, houses } = await mesaWorld();
const { createButterflies: REF } = await import('../../REACode/engine/butterflies.js');
const { createButterflies } = await import('../src/life/butterflies-orbit.js');
for (const opt of [{ count: 16, seed: 16, avoid: houses }, { count: 14, seed: 5 }, { count: 6, seed: 3, groundAt: (c) => world.top(c) * 0.5, scale: 1.4 }]) {
  const a = REF({ town: world, grid, ...opt }), b = createButterflies({ town: world, grid, ...opt });
  assert.deepEqual(b.stats(), a.stats(), '初始落点一致');
  let t = 0;
  const start = b.stats().spots.map((s) => s.x + ',' + s.z).join();
  for (let f = 0; f < 600; f++) {
    t += 1 / 30; a.update(1 / 30, t); b.update(1 / 30, t);
    assert.equal(matDiff(a.mesh ?? a.group.children[0], b.mesh ?? b.group.children[0]), 0, `矩阵 f${f}`);
  }
  assert.deepEqual(b.stats(), a.stats(), '20 s 后落点一致');
  assert.notEqual(b.stats().spots.map((s) => s.x + ',' + s.z).join(), start, '② 换落点漂移');
  // 蝴蝶不会飞到屋顶高度：离落点格地面 ≤ 0.12+0.4+bob
  const lh = opt.groundAt ? 0.5 : 0.42, maxTop = Math.max(...grid.cells.map((c) => world.top(c)));
  for (const s of b.stats().spots) assert.ok(s.y <= maxTop * lh + 0.53, `落点高度 ${s.y}`);
  a.dispose(); b.dispose();
}
console.log('r58-butterflies ok');
