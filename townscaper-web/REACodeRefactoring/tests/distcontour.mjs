// 距离场等值线（902103473365417984「Distances this time」，逐像素）：
// chamfer 两趟扫（对角 √2，不用 3/4 近似）、marching squares 16 例含鞍点、世界空间定间隔、先晕后芯 (234,255,250)。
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

const DC = await import('../src/core/distcontour.js');
// ① chamfer：单点源 → 横向 k 格距离 k、对角 k 格距离 k√2
const W = 21, H = 21, occ = new Uint8Array(W * H); occ[10 * W + 10] = 1;
const F = DC.chamfer(occ, W, H);
assert.equal(F[10 * W + 10], 0); assert.ok(Math.abs(F[10 * W + 17] - 7) < 1e-6);
assert.ok(Math.abs(F[17 * W + 17] - 7 * Math.SQRT2) < 1e-3, '对角步长 √2：' + F[17 * W + 17]);
// ② 等值线：单点源的 iso=5 是一个闭合近圆，周长 ≈ 2π·5（八边形近似 ±10%）
const lines = DC.isoLines(F, W, H, { interval: 5, max: 5 });
assert.equal(lines.length, 1); assert.equal(lines[0].level, 5);
const len = DC.totalLength(lines);
assert.ok(Math.abs(len - 2 * Math.PI * 5) / (2 * Math.PI * 5) < 0.1, '周长 ' + len.toFixed(2));
// ③ marching squares 鞍点：对角两角高 → 两段，不是一段
const sad = new Float32Array([2, 0, 0, 2]);
assert.equal(DC.marchingSquares(sad, 2, 2, 1).length, 2, '鞍点两段');
// ④ sampleField 双线性
assert.ok(Math.abs(DC.sampleField(new Float32Array([0, 2, 0, 2]), 2, 2, 0.5, 0.5) - 1) < 1e-9);
// ⑤ distanceGrid 的 edt 选项与 chamfer 在轴向上一致（EDT 把画幅外一圈当源，所以只比离边界远的点）
const E = DC.distanceGrid(occ, W, H, { method: 'edt' });
assert.ok(Math.abs(E[10 * W + 13] - 3) < 0.05 && Math.abs(E[10 * W + 13] - F[10 * W + 13]) < 0.05);

// ⑥ 世界：以水为源的到岸距离；等值线间距 = interval（世界单位），res 改了线距不变；高度跟着体素顶层
const a = DC.worldContours(world, { res: 2 }), b = DC.worldContours(world, { res: 3 });
assert.ok(a.lines.length >= 3 && a.segments.length > 0);
assert.deepEqual(a.levels.slice(0, 3), [1, 2, 3], '定间隔 1 格');
assert.deepEqual(b.levels.slice(0, 3), [1, 2, 3], '换分辨率线距不变');
assert.ok(Math.abs(a.length - b.length) / a.length < 0.15, `换分辨率总长相近 ${a.length.toFixed(1)} / ${b.length.toFixed(1)}`);
let ys = new Set(); for (let k = 1; k < a.segments.length; k += 3) ys.add(Math.round((a.segments[k] - 0.03) / 0.5));
assert.ok(ys.size >= 2 && [...ys].every((y) => y >= 1), '线贴在各层顶面上：' + [...ys]);
// 线都在陆地上（距水 ≥1 格的点必在陆格里）
const { raster } = a; let land = 0; for (const v of raster.occ) if (!v) land++;
assert.ok(land > 0);

const m = checkCapability('grid.distcontour', 'distcontour', '902103473365417984');
assert.ok(m.targets[0].cells.length > 100);
const L1 = checkLayer('distcontour');
assert.equal(L1.count, a.lines.length);
checkLayer('distcontour', { legacy: true });
console.log(JSON.stringify({ ok: true, levels: a.levels, segs: a.segments.length / 6, length: +a.length.toFixed(1) }));
