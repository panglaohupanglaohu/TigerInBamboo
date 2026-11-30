// 硬水线（1666429884208381953「refined version of what I did for Bad North and Townscaper」，逐像素）：
// 浅水带 0px（水色在任何距离上是常数）、陆侧暗缝 (95,111,116) 1–3px、外扩 2px 的 (239,255,246) 白沫、
// 碎沫每 1000px² 一条且越远越少、岛影平涂硬边。
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const THREE = await import('three');
const { buildQuadGrid } = await import('../src/core/grid.js');
const { decorateCells } = await import('../src/core/spatial.js');
const { World } = await import('../src/core/world.js');
const { generateTerrain } = await import('../src/terrain/generate.js');
const { describeCapabilities, matchAll, runPlan, getCapability } = await import('../src/capabilities/registry.js');
const { createLayer, LAYER_NAMES } = await import('../src/capabilities/layers.js');

/** 与 tools/test-capabilities.mjs 同口径的世界：radius 28 四边形网格、seed 3 */
const world = new World(decorateCells(buildQuadGrid({ radius: 28, hexSize: 1 }))); generateTerrain(world, { seed: 3 });

/** 能力登记 + 匹配 + runPlan 只出 layer、不改体素 */
function checkCapability(id, layer3d, source) {
  const meta = describeCapabilities().find((c) => c.id === id);
  assert.ok(meta, '登记了 ' + id);
  assert.equal(meta.kind2, 'layer'); assert.equal(meta.layer3d, layer3d);
  assert.ok(meta.sources.includes(source), '来源帖子 ' + source);
  assert.ok(LAYER_NAMES.includes(layer3d), '显示层工厂已登记 ' + layer3d);
  assert.equal(getCapability(id).run, undefined, '显示层不改体素');
  const m = matchAll(world).find((x) => x.id === id);
  assert.ok(m && m.count > 0, id + ' 在测试岛上有匹配');
  for (const t of m.targets) { assert.ok(t.cells.length > 0 && Number.isFinite(t.focus) && t.reason); }
  const before = Array.from(world.solid);
  const rep = runPlan(world, [{ id }]); const r0 = rep[0] ?? rep.report?.[0];
  assert.deepEqual([r0.status, r0.layer3d], ['layer', layer3d]);
  assert.deepEqual(Array.from(world.solid), before, '计划执行不改体素');
  return m;
}

/** 工厂：建 → refresh → count>0 → update → dispose 后场景清空；宿主可以是没有 rock/top() 的旧 World 副本 */
function checkLayer(name, { legacy = false, minCount = 1, ticks = [0.016] } = {}) {
  const w = legacy ? { grid: world.grid, solid: world.solid, get cells() { return world.grid.cells; }, version: 1 } : world;
  const scene = new THREE.Scene(), host = { scene, world: w, levelHeight: 0.5, uTime: { value: 0 }, uNight: { value: 0 }, chimneys: () => [] };
  const layer = createLayer(name, host); layer.refresh(w);
  for (const dt of ticks) layer.update(dt);
  assert.ok(layer.count >= minCount, name + ' count=' + layer.count);
  let objs = 0; scene.traverse((o) => { if (o.isMesh || o.isLineSegments || o.isSprite) objs++; });
  assert.ok(objs > 0, name + ' 往场景里加了几何');
  const count = layer.count;
  layer.dispose();
  let left = 0; scene.traverse((o) => { if (o !== scene) left++; });
  assert.equal(left, 0, name + ' dispose 后场景清空');
  return { count, objs };
}

const WL = await import('../src/water/waterline.js');
const M = WL.MEASURED;
// ① 负面结论：没有浅水带 —— waterAt 在任何距离都返回同一色
assert.equal(M.shelfWidth, 0);
for (const d of [0, 1, 5, 40, 300]) assert.deepEqual(WL.waterAt(d), M.water);
assert.deepEqual(M.foam, [239, 255, 246], '白沫不是纯白');
// ② 环法线朝水（逆时针方块：外法线），offsetRing(+d) 外扩 d
const sq = [[0, 0], [10, 0], [10, 10], [0, 10]];
const area = (r) => Math.abs(r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2);
const oP = WL.offsetRing(sq, 2), oN = WL.offsetRing(sq, -2);
assert.ok(oP.every((p, i) => Math.abs(Math.hypot(p[0] - sq[i][0], p[1] - sq[i][1]) - 2) < 1e-9), '每点平移 |d|');
assert.ok((area(oP) - 100) * (area(oN) - 100) < 0, '正负偏移一胀一缩');
// ③ 碎沫：长 4–10px、离岸 10–80px，且越远越少
const ring = WL.worldRings(world)[0];
const fl = WL.worldFlecks(ring, { pxToWorld: 0.025, seed: 7 });
assert.ok(fl.length > 20);
assert.ok(fl.every((f) => f.len >= 4 * 0.025 - 1e-9 && f.len <= 10 * 0.025 + 1e-9 && f.dist >= 10 * 0.025 - 1e-9 && f.dist <= 80 * 0.025 + 1e-9));
const near = fl.filter((f) => f.dist < 45 * 0.025).length;
assert.ok(near > fl.length - near, '近岸多、远处少');
// ④ dropShadowRing 是整体平移（硬边、无半影）
const sh = WL.dropShadowRing(sq, 3, 4, 1);
assert.ok(sh.every((p, i) => Math.abs(p[0] - sq[i][0] - 3) < 1e-9 && Math.abs(p[1] - sq[i][1] - 4) < 1e-9));

// ⑤ 世界：每条岸线环一份暗缝 / 白沫 AA / 白沫核；白沫外扩 2px、核宽 2px；岛影只给外环
const d = WL.waterlineForWorld(world);
assert.ok(d.rings.length >= 1);
assert.equal(d.seam.length, d.rings.length); assert.equal(d.foam.length, d.rings.length); assert.equal(d.foamAA.length, d.rings.length);
assert.ok(d.shadow.length >= 1 && d.shadow.length <= d.rings.length);
const p = d.pxToWorld, f0 = d.foam[0].positions;
const coreW = Math.hypot(f0[3] - f0[0], f0[5] - f0[2]);
assert.ok(Math.abs(coreW - 2 * p) < 0.2 * p, '白沫核 2px：' + coreW / p);
// 白沫中线到岸线 = foamOffset，在水一侧（岸线环法线方向）
const nm = WL.ringNormals(d.rings[0]);
const mid = [(f0[0] + f0[3]) / 2, (f0[2] + f0[5]) / 2], r0 = d.rings[0][0];
const outward = (mid[0] - r0[0]) * nm[0][0] + (mid[1] - r0[1]) * nm[0][1];
assert.ok(outward > 1.5 * p && outward < 3.5 * p, '白沫外扩 ~2px：' + (outward / p).toFixed(2));

const m = checkCapability('water.waterline', 'waterline', '1666429884208381953');
assert.equal(m.count, d.rings.length);
const L1 = checkLayer('waterline');
assert.equal(L1.count, d.rings.length);
checkLayer('waterline', { legacy: true });
console.log(JSON.stringify({ ok: true, rings: d.rings.length, flecks: d.flecks.length, shadow: d.shadow.length, objects: L1.objs }));
