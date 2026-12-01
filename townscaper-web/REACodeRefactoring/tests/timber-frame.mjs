// R57 build 组：timberframe（木框架：柱宽 0.054、框高 0.85、栏杆高 0.13 × 跨度；墩 → 柱 → 梁 → 墙 → 顶 五阶段）。
import assert from 'node:assert/strict';
import * as TF from '../src/build/timber-frame.js';
import { CAPS } from '../src/capabilities/r57-build.js';
import { blankWorld, cellNear, testWorld, runLayer } from './r57-build-helpers.mjs';
import { runPlan } from '../src/capabilities/registry.js';
import { verifyCandidate } from '../src/capabilities/verify.js';

const v = TF.verify();
assert.equal(v.postWRatio, TF.RATIO.postW);
assert.equal(v.frameHRatio, TF.RATIO.frameH);
assert.equal(v.railHRatio, TF.RATIO.railH);
assert.equal(v.braces, 2);
const f = TF.buildFrame(2);
assert.equal(f.posts.length, 4);
assert.ok(Math.abs(f.h - 2 * TF.RATIO.frameH) < 1e-9);
assert.ok(f.balusters.length >= 8);
assert.deepEqual(Object.keys(TF.STAGE), ['PIER', 'POSTS', 'BEAMS', 'WALLS', 'ROOF']);

// World：陆上楼向外悬挑一格，下面是陆地 → 一架木框架顶住它。
const w = blankWorld(8), a = cellNear(w, 0, 0), b = w.neighbor(a, 0);
for (const c of [a, b]) w.setSolid(c, 1, true, { rock: true });
for (let lv = 2; lv <= 4; lv++) w.setSolid(a, lv, true);
w.setSolid(b, 4, true);
const fr = TF.worldFrames(w, { pitch: 0.46 });
assert.equal(fr.length, 1);
assert.equal(fr[0].cell, b.id);
assert.equal(fr[0].baseY, 0.5);
assert.equal(fr[0].topY, 1.5);
assert.equal(fr[0].frame.posts.length, 4);

// R58：码头（第 1 层建筑）上方悬空的楼按陆上悬空出木构架（补前 ground()=0 → 漏掉）。
const dock = blankWorld(6), dc = cellNear(dock, 0, 0);
dock.setSolid(dc, 1, true); dock.setSolid(dc, 3, true);
assert.equal(TF.worldFrames(dock).length, 1, '码头上的悬空楼出木构架');
assert.equal(TF.worldFrames(dock)[0].baseY, 0.5);
assert.equal(TF.worldFrames(dock, { support: 'rock' }).length, 0, '旧口径 support:rock 仍可用');

// R58：共享测试岛楼都实心落地（补前匹配 0）→ 比邻格陆地高 ≥2 层的楼向外挑一格，外挑格按原判据出架。
{
  const cap = CAPS.find((c) => c.meta.id === 'build.timberframe'), isl = testWorld(), before = testWorld();
  assert.equal(TF.worldFrames(isl).length, 0, '原判据不放宽：共享岛本身没有陆上悬空楼');
  assert.ok(cap.match(isl, {}, {}).length > 0, '共享岛匹配数 > 0');
  const [rep] = runPlan(isl, [{ id: 'build.timberframe' }]);
  assert.equal(rep.status, 'applied');
  const after = TF.worldFrames(isl);
  assert.ok(after.length > 0 && after.every((f) => f.baseY > 0 && f.topY > f.baseY), '外挑后原判据成立：底下有空当、再往下是陆地');
  assert.notEqual(verifyCandidate(before, isl, { touchesBuilt: true }).status, 'fail');
  for (const o of TF.frameOverhangs(before)) assert.ok(o.gap >= 1, '外挑底与地面之间至少空 1 层');
}
const { layer, meshes } = await runLayer('timber-frame', w, 120);
assert.equal(layer.count, 1);
assert.ok(meshes.length > 10);
layer.dispose();
console.log('timber-frame ok', fr[0].sy);
