// 第 58 批 c1：原版 engine/birds.js → R src/life/birds-orbit.js（1244892370392489989）。
// 与 c2 的 tests/r58-birds.mjs（原版 src/birds.js → src/life/birds.js）不是同一个模块。
import assert from 'node:assert/strict';
import { mesaWorld, matDiff } from './r58-motion-common.mjs';
const { world, grid, houses } = await mesaWorld();
const { createBirds: REF } = await import('../../REACode/engine/birds.js');
const { createBirds } = await import('../src/life/birds-orbit.js');

const both = (a, b, tag) => {
  for (const k of ['perchedBody', 'flyingBody']) assert.equal(matDiff(a.meshes[k], b.meshes[k]), 0, `${tag} ${k}`);
};
let sawPerched = false, sawFlying = false;
for (const opt of [{ count: 16, seed: 16, houses }, { count: 18, seed: 3 }, { count: 8, seed: 9, houses, groundAt: (c) => world.top(c) * 0.42, size: 1.3 }]) {
  const a = REF({ town: world, grid, ...opt }), b = createBirds({ town: world, grid, ...opt });
  let t = 0;
  for (let f = 0; f < 900; f++) {
    t += 1 / 30; a.update(1 / 30, t); b.update(1 / 30, t);
    both(a, b, `f${f}`);
    sawPerched ||= b.meshes.perchedBody.count > 0;
    sawFlying ||= b.meshes.flyingBody.count > 0;
    assert.equal(b.meshes.perchedBody.count + b.meshes.flyingBody.count, opt.count, '每只鸟恰在一种姿态');
  }
  a.dispose?.(); b.dispose?.();
}
assert.ok(sawPerched && sawFlying, '既有停歇也有飞行');

// R 扩展：world= 入参、grid 缺省取 world.grid，结果与 town+grid 写法逐位一致
const a = createBirds({ town: world, grid, houses, count: 12, seed: 4 }), b = createBirds({ world, houses, count: 12, seed: 4 });
for (let f = 0, t = 0; f < 300; f++) { t += 1 / 30; a.update(1 / 30, t); b.update(1 / 30, t); both(a, b, `world= f${f}`); }
console.log('r58-engine-birds ok');
