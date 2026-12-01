// R57 build 组：courtyard（围合后院 → 草地 / 小路 / 树 / 小屋 / 长椅）。原版只在 30×30 栅格上跑，这里另验 World 里的围合裸地院与能力写入。
import assert from 'node:assert/strict';
import * as BY from '../src/build/backyard.js';
import { CAPS } from '../src/capabilities/r57-build.js';
import { verifyCandidate } from '../src/capabilities/verify.js';
import { blankWorld, cellNear, runLayer, testWorld } from './r57-build-helpers.mjs';
import { runPlan } from '../src/capabilities/registry.js';

// 环闭合才有院子；缺一段就漏出去，什么都不长。
assert.equal(BY.detectInterior(30, 30, BY.exampleRing(30, 30)).area, 285);
assert.equal(BY.detectInterior(30, 30, BY.exampleRing(30, 30, { gap: true })).enclosed, false);
assert.equal(BY.planBackyard(30, 30, BY.exampleRing(30, 30, { gap: true })).stats.area, 0);
const p = BY.planBackyard(30, 30, BY.exampleRing(30, 30), { seed: 7 });
assert.ok(p.stats.clearance >= 1, '树离墙至少一格');
assert.ok(p.stats.path > 0 && p.stats.trees > 0 && p.shed, '有路、有树、有小屋');
assert.deepEqual(BY.STAGES.map((s) => s.key), ['grass', 'path', 'tree', 'shed']);

// World：一圈 2–3 层楼围出 44 格裸地。
function yardWorld() {
  const w = blankWorld(10), c0 = cellNear(w, 0, 0), R = 1.6;
  const inside = new Set(w.cells.filter((c) => Math.hypot(c.cx - c0.cx, c.cz - c0.cz) < R).map((c) => c.id));
  for (const c of w.cells) if (Math.hypot(c.cx - c0.cx, c.cz - c0.cz) < R + 1.6) w.setSolid(c, 1, true, { rock: true });
  for (const id of inside) for (const nb of w.cells[id].edgeNeighbors) if (nb >= 0 && !inside.has(nb)) { w.setSolid(w.cells[nb], 2, true); w.setSolid(w.cells[nb], 3, true); }
  return { w, inside };
}
const { w, inside } = yardWorld();
const yards = BY.findWorldYards(w);
assert.equal(yards.length, 1);
assert.equal(yards[0].cells.length, inside.size);
const by = BY.worldBackyard(w, yards[0].cells);
assert.ok(by.points.path.length > 0 && by.points.tree.length > 0 && by.shed && inside.has(by.shed.cell));

const cap = CAPS.find((c) => c.meta.id === 'build.backyard');
const all = cap.match(w, {}, {}), rows = all.filter((r) => !r.walls);
assert.equal(rows.length, 1, '现成封闭院只有一个');
assert.ok(all.every((r) => r === rows[0] || r.score < rows[0].score), '现成封闭院排在补墙院前面');
assert.ok(all.filter((r) => r.walls).every((r) => r.cells.every((id) => !inside.has(id))), '补墙院不拆已围死的院');
// 锁住全部格：不许写。
const locked = blankWorld(10); locked.restore(w.snapshot());
assert.deepEqual(cap.run(locked, { targets: rows, params: {}, ctx: { allowed: new Uint8Array(locked.cells.length) } }).applied, []);
const before = blankWorld(10); before.restore(w.snapshot());
const res = cap.run(w, { targets: rows, params: {} });
assert.equal(res.applied.length, 1);
const shed = by.shed.cell;
assert.ok(w.isBuilt(w.cells[shed], 2), '小屋落在院内那一格的地面上一层');
assert.equal(verifyCandidate(before, w, { touchesBuilt: true }).status, 'pass');

const { layer, meshes } = await runLayer('backyard', before, 10);
assert.equal(layer.count, 1);
assert.ok(meshes.length >= 3);
layer.dispose();

// R58：共享测试岛 / 首页岛上没有现成封闭院（补前匹配 0），原文 "build an enclosed area" → 先补墙围死再填。
{
  const isl = testWorld(), before = testWorld();
  assert.equal(BY.findWorldYards(isl).length, 0, '共享岛本身没有封闭院（原判据不放宽）');
  const m = cap.match(isl, {}, {});
  assert.ok(m.length > 0, '共享岛匹配数 > 0');
  const [rep] = runPlan(isl, [{ id: 'build.backyard' }]);
  assert.equal(rep.status, 'applied');
  const ys = BY.findWorldYards(isl);
  assert.equal(ys.length, 1, '补墙后原判据 findWorldYards 认出这个院');
  assert.notEqual(verifyCandidate(before, isl, { touchesBuilt: true }).status, 'fail');
  // 缺一段墙就不算封闭：撤掉一段补的墙，原判据立刻失效
  const t = m.sort((a, b) => b.score - a.score)[0], gap = t.walls[0];
  for (let k = gap.from; k <= gap.to; k++) isl.setSolid(isl.cells[gap.cell], k, false);
  assert.equal(BY.findWorldYards(isl).length, 0, '漏一段墙的院子不填');
}
console.log('backyard ok', p.stats);
