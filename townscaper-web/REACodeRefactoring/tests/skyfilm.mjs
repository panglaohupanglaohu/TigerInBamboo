// 实测阴云天穹（1243228419162341379「Some moody clouds」）：
// 逐像素推翻三层视差 —— 单一平移解释 86% 相关、漂移 -4.45px/s @512、云 std 4.91（±4% 亮度）、顶 229 → 地平线 211。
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

const SK = await import('../src/core/skyfilm.js');
const F = SK.FILM;
// ① 噪声：x 方向按 period 可循环（云能无缝平移）
for (const y of [0.3, 2.7]) assert.ok(Math.abs(SK.noise3(0, y, 1.1, 8) - SK.noise3(8, y, 1.1, 8)) < 1e-12);
// ② 竖直渐变：顶比地平线亮（平均）
const W = 128, Hh = 128, px = SK.skyPixels(W, Hh, 0);
const rowMean = (r) => { let s = 0; for (let x = 0; x < W; x++) { const i = (r * W + x) * 4; s += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]; } return s / W; };
assert.ok(rowMean(0) > rowMean(56) + 5, `顶 ${rowMean(0).toFixed(1)} > 地平线 ${rowMean(56).toFixed(1)}`);
// ③ 完整反测（与 engine/skylab.html 同一套判据）：std / 半宽 / 顶>地平线 / 漂移 -49±10 / 相关 0.864±0.15
const probe = SK.runSkyProbe({ size: 256 });
assert.ok(probe.pass, JSON.stringify(probe.checks));
assert.ok(Math.abs(probe.dx512 - (-49)) <= 10, '漂移方向与片子一致（往左）：' + probe.dx512);
// ④ lumStats / autocorrHalfWidth 基本行为
const st = SK.lumStats(new Float32Array([1, 2, 3, 4]));
assert.ok(Math.abs(st.mean - 2.5) < 1e-9);

const m = checkCapability('effects.skyfilm', 'skyfilm', '1243228419162341379');
assert.equal(m.count, 1);
const L1 = checkLayer('skyfilm', { ticks: [0.6, 0.6] });
assert.equal(L1.count, 1);
console.log(JSON.stringify({ ok: true, std: +probe.std.toFixed(2), half: probe.half, drift: probe.dx512, checks: probe.checks.length ?? Object.keys(probe.checks).length }));
