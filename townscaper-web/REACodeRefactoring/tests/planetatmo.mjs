// 星球边光 + 两层云壳（768886648625061889，竖扫量到 11 点边光表）：
// 半宽 6.4% R、20.4% R 回到背景；颜色恒定只动 alpha；经度取 atan2(x,z)（atan2(dy,dx) 会出风车星芒）。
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

const PA = await import('../src/sphere/planet-atmo.js');
// ① 边光表：d=0 最亮、单调递减、表尾回 0
assert.ok(PA.haloAlpha(0) > 0.5);
const prof = PA.haloProfile(40);
for (let i = 1; i < prof.length; i++) assert.ok(prof[i][1] <= prof[i - 1][1] + 1e-9, '单调递减');
assert.ok(prof[prof.length - 1][1] < 0.02 && PA.haloAlpha(0.5) === 0);
// ② 逐像素反测（与原 lab 同一探针）：half ≈6.4% R（±2%）、end ≈20.4% R（±4%）
const size = 400, R = 157;
const px = PA.renderPlanetPixels(size, R, 0);
const h = PA.probeHalo(px, size, R);
assert.ok(Math.abs(h.half - 0.064) < 0.02, 'half ' + h.half.toFixed(3));
assert.ok(Math.abs(h.end - 0.204) < 0.04, 'end ' + h.end.toFixed(3));
assert.ok(h.edgeL > h.bg + 30, '轮廓外亮于背景');
// 关掉 atm：轮廓外立刻是背景
const h0 = PA.probeHalo(PA.renderPlanetPixels(size, R, 0, { atm: false }), size, R);
assert.ok(h0.end < 0.01);
// ③ alphaBg：背景透明、边光处 alpha = 边光强度、球内不透明（给 3D 精灵用）
const pa = PA.renderPlanetPixels(64, 24, 0, { alphaBg: true });
assert.equal(pa[3], 0); assert.equal(pa[(32 * 64 + 32) * 4 + 3], 255);
const edgeA = pa[((32 - 25) * 64 + 32) * 4 + 3]; assert.ok(edgeA > 60 && edgeA < 255, '边光 alpha ' + edgeA);
// ④ 云会动：t 不同，球面像素不同；海陆两阈值硬边 → terrainColor 只有有限几档
const p1 = PA.renderPlanetPixels(64, 24, 400);
let diff = 0; for (let i = 0; i < p1.length; i += 4) diff += Math.abs(p1[i] - pa[i]);
assert.ok(diff > 0);
const tc = new Set(); for (let n = 0; n <= 1; n += 0.01) tc.add(PA.terrainColor(n).join());
assert.ok(tc.size <= 4, '海陆硬边：' + tc.size + ' 档');

const m = checkCapability('effects.planetatmo', 'planetatmo', '768886648625061889');
assert.equal(m.count, 1);
const L1 = checkLayer('planetatmo', { ticks: [0.3, 0.3] });
assert.equal(L1.count, 1);
console.log(JSON.stringify({ ok: true, half: +h.half.toFixed(4), end: +h.end.toFixed(4), edgeL: +h.edgeL.toFixed(1) }));
