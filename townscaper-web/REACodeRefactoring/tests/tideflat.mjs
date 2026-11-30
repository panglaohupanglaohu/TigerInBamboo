// 岛脚沙裙 + 湿边 + 断续泡沫（1007587817021636609 / 1007587821220229120，2018-06-15 屏录，逐像素）：
// 沙裙沿岸外扩 16–35px 的瓣（余弦插值）、贴水 7px 湿边是"提亮"不是压暗、泡沫中位 5px 且只有 53% 的行有。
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

const TF = await import('../src/water/tideflat.js');
const M = TF.MEASURED;
// ① 湿边提亮：sandWet 每通道都 ≥ sandIn（结论③）
assert.ok(M.sandWet.every((v, i) => v >= M.sandIn[i]) && M.sandWet[1] - M.sandIn[1] >= 8);
// ② makeApron：等距椭圆（x 1.2247 / y 0.7071，不是 0.5），半径在 lobeMin..lobeMax 之间、且相邻点连续
const ap = TF.makeApron({ cx: 0, cy: 0, r: 100, seed: 11, lobes: 11 });
assert.equal(ap.pts.length, 220);
for (const [x, y] of ap.pts) { const rr = Math.hypot(x / M.isoX, y / M.isoY); assert.ok(rr >= 50 - 1e-6 && rr <= 100 + 1e-6); }
const rs = ap.pts.map(([x, y]) => Math.hypot(x / M.isoX, y / M.isoY));
assert.ok(Math.max(...rs.map((r, i) => Math.abs(r - rs[(i + 1) % rs.length]))) < 6, '余弦插值：圆滑鼓包无跳变');
assert.ok(Math.max(...rs) - Math.min(...rs) > 15, '瓣状而不是等宽圆环');
// ③ makeFoam：断续（不是一条 stroke）
const foam = TF.makeFoam(ap, { seed: 17 });
assert.ok(foam && Object.keys(foam).length);
// ④ lobeProfile：周期闭合、取值 0.5..1
const prof = TF.lobeProfile({ seed: 11, lobes: 9 });
assert.ok(Math.abs(prof(0) - prof(1)) < 1e-9);
for (let u = 0; u < 1; u += 0.01) assert.ok(prof(u) >= M.lobeMin - 1e-9 && prof(u) <= M.lobeMax + 1e-9);

// ⑤ 世界：每条岸线环一份；≥3 层的崖脚不铺沙（宽 0），泡沫断续（有块的点占比接近 rimRows）
const list = TF.apronsForWorld(world);
assert.ok(list.length >= 1);
let zero = 0, total = 0, blobs = 0, eligible = 0;
for (const { ring, mesh } of list) {
  const sub = mesh.samples / ring.pts.length;
  mesh.widths.forEach((w, i) => {
    total++;
    const e = Math.floor(i / sub), cliff = ring.tops[e] >= 3;
    if (cliff && i % sub !== 0) assert.equal(w, 0, '崖脚不铺沙');
    if (w === 0) zero++;
    assert.ok(w <= 0.42 + 1e-9);
    if (w > 0.42 * 0.05) eligible++;
  });
  blobs += mesh.blobs;
  // 沙裙颜色：内圈 sandIn、外圈 sandWet
  const C = mesh.sand.colors;
  assert.ok(Math.abs(C[0] * 255 - M.sandIn[0]) < 0.5 && Math.abs(C[8] * 255 - M.sandWet[0]) < 0.5);
  assert.ok(mesh.sand.positions.every((v, k) => k % 3 !== 1 || Math.abs(v - 0.016) < 1e-6), '贴水面');
}
const rows = blobs / eligible;
assert.ok(rows > 0.35 && rows < 0.7, '泡沫断续，占比 ' + rows.toFixed(2) + '（片中 0.53）');

const m = checkCapability('water.tideflat', 'tideflat', '1007587817021636609');
assert.ok(m.count <= list.length);
const L1 = checkLayer('tideflat');
checkLayer('tideflat', { legacy: true });
console.log(JSON.stringify({ ok: true, rings: list.length, samples: total, cliffZero: zero, foamRows: +rows.toFixed(3), items: L1.count }));
