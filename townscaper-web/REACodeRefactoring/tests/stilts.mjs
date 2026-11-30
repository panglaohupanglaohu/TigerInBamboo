// R57 build 组：stilts（水上楼的细高脚：顶色 (24,46,78) 往芯色 (9,31,63) 渐暗，水下 6px 倒影渐回水色，窄楼 1 根、宽楼 2 根）。
import assert from 'node:assert/strict';
import * as ST from '../src/build/stilts.js';
import { CAPS } from '../src/capabilities/r57-build.js';
import { blankWorld, cellNear, testWorld, runLayer } from './r57-build-helpers.mjs';

assert.deepEqual(ST.legShade(0), ST.MEASURED.legTop);
assert.deepEqual(ST.legShade(1), ST.MEASURED.legCore);
const ramp = ST.reflectionRamp(ST.MEASURED.legTop, ST.MEASURED.water, 6);
assert.equal(ramp.length, 6);
assert.equal(ramp[5].css, `rgba(${ST.MEASURED.water.join(',')},1)`, '倒影末端回到水色');
assert.equal(ST.postsForFootprint({ x0: 0, x1: 20, floorY: 0, waterY: 70 }).length, 1);
assert.equal(ST.postsForFootprint({ x0: 0, x1: 200, floorY: 0, waterY: 70 }).length, 2);
assert.ok(Math.abs(ST.solveAlpha([178, 178, 178], [100, 100, 100]).alpha - 0.5) < 0.01, '半透明幽灵块反解 α≈0.5');

// World：一栋 3 层楼贴着水，向外悬挑一格（第 2–3 层），悬挑格底下是水 → 一组脚。
const w = blankWorld(8), a = cellNear(w, 0, 0), b = w.neighbor(a, 0);
for (let lv = 1; lv <= 3; lv++) w.setSolid(a, lv, true);
w.setSolid(b, 2, true); w.setSolid(b, 3, true);
const st = ST.worldStilts(w, { pitch: 0.46 });
assert.equal(st.length, 1);
assert.equal(st[0].cell, b.id);
assert.equal(st[0].floorY, 0.5);
assert.equal(st[0].waterY, 0);
assert.ok(st[0].posts.length >= 1);
for (const p of st[0].posts) assert.ok(Math.abs(p.len - 0.5) < 1e-9 && p.w > 0);
assert.equal(ST.worldStilts(w, { overWater: true }).filter((s) => s.cell === a.id).length, 0, '落地楼不长脚');

assert.equal(CAPS.find((c) => c.meta.id === 'build.stilts').match(testWorld(), {}, {}).length, 0, '共享测试岛没有悬挑');
const { layer, meshes } = await runLayer('stilt-legs', w, 5);
assert.equal(layer.count, st[0].posts.length);
assert.ok(meshes.some((m) => m.visible));
layer.dispose();
console.log('stilts ok', st[0].posts.length);
