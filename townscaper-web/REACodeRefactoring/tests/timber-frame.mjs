// R57 build 组：timberframe（木框架：柱宽 0.054、框高 0.85、栏杆高 0.13 × 跨度；墩 → 柱 → 梁 → 墙 → 顶 五阶段）。
import assert from 'node:assert/strict';
import * as TF from '../src/build/timber-frame.js';
import { CAPS } from '../src/capabilities/r57-build.js';
import { blankWorld, cellNear, testWorld, runLayer } from './r57-build-helpers.mjs';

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

assert.equal(CAPS.find((c) => c.meta.id === 'build.timberframe').match(testWorld(), {}, {}).length, 0, '共享测试岛没有陆上悬挑');
const { layer, meshes } = await runLayer('timber-frame', w, 120);
assert.equal(layer.count, 1);
assert.ok(meshes.length > 10);
layer.dispose();
console.log('timber-frame ok', fr[0].sy);
