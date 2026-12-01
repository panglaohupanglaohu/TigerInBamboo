// R57 build 组：stilts（水上楼的细高脚：顶色 (24,46,78) 往芯色 (9,31,63) 渐暗，水下 6px 倒影渐回水色，窄楼 1 根、宽楼 2 根）。
import assert from 'node:assert/strict';
import * as ST from '../src/build/stilts.js';
import { CAPS } from '../src/capabilities/r57-build.js';
import { blankWorld, cellNear, testWorld, runLayer } from './r57-build-helpers.mjs';
import { runPlan } from '../src/capabilities/registry.js';
import { verifyCandidate } from '../src/capabilities/verify.js';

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

// R58：码头（第 1 层建筑）上方悬空的楼不是水上楼——补前按岩石 ground()=0 判成高脚柱、柱子穿过码头。
const dock = blankWorld(6), dc = cellNear(dock, 0, 0);
dock.setSolid(dc, 1, true); dock.setSolid(dc, 3, true);
assert.equal(ST.worldStilts(dock).length, 0, '码头上方悬空不长水上高脚柱');
assert.equal(ST.worldStilts(dock, { support: 'rock' }).length, 1, '旧口径 support:rock 仍可用');

// R58：共享测试岛上没有现成悬水楼（补前匹配 0）→ 临水多层楼向水面外挑一格，外挑格按原判据长柱。
{
  const cap = CAPS.find((c) => c.meta.id === 'build.stilts'), isl = testWorld(), before = testWorld();
  assert.equal(ST.worldStilts(isl).length, 0, '原判据不放宽：共享岛本身没有悬水楼');
  assert.ok(cap.match(isl, {}, {}).length > 0, '共享岛匹配数 > 0');
  const [rep] = runPlan(isl, [{ id: 'build.stilts' }]);
  assert.equal(rep.status, 'applied');
  const after = ST.worldStilts(isl);
  assert.ok(after.length > 0 && after.every((s) => s.waterY === 0 && s.floorY >= 0.5 && s.posts.length), '外挑后原判据成立：楼底离水 ≥1 层');
  assert.equal(verifyCandidate(before, isl, { touchesBuilt: true }).status, 'pass');
  for (const o of ST.stiltOverhangs(before)) assert.ok(o.from >= 2 && !before.isSolid(before.cells[o.target], 1), '外挑不占第 1 层');
}
const { layer, meshes } = await runLayer('stilt-legs', w, 5);
assert.equal(layer.count, st[0].posts.length);
assert.ok(meshes.some((m) => m.visible));
layer.dispose();
console.log('stilts ok', st[0].posts.length);
