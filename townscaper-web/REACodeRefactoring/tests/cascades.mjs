// 崖上小瀑布（1007587828992266240，2018-06-15 屏录，无一句实现描述，全部数字来自逐像素）：
// 槽口 17px、落水带 5→7→10px（t^1.8，变宽在最后 20%）、色标 t^0.45（只有上三成是青）、基部 30×8px 白扇；
// R 里按"崖高 = 落差 60px"把比例搬到岩石崖朝水边上。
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

const CA = await import('../src/water/cascades.js');
const M = CA.MEASURED;
// ① 宽度曲线：顶 5px、底 10px，中点（t=0.5）还没到 7px —— 变宽集中在末段
assert.equal(CA.halfWidth(0) * 2, M.ribTopW); assert.equal(CA.halfWidth(1) * 2, M.ribBotW);
assert.ok(CA.halfWidth(0.5) * 2 < M.ribMidW, '中段仍窄：' + CA.halfWidth(0.5) * 2);
// ② 色标 t^0.45：出水口青（B 比 R 高 >18），t=0.3 已过第三档，入水纯白
const c0 = CA.fallColor(0), c3 = CA.fallColor(0.3), c1 = CA.fallColor(1);
assert.ok(c0[2] > c0[0] + 18, '出水口是青'); assert.ok(c3[0] >= 220, 't=0.3 已接近白：' + c3); assert.deepEqual(c1, [255, 255, 255]);
// ③ makeCascade：slot 起点在崖顶下 11px、槽口 17px、白扇宽 ≈30px（±10%）、落差够长才有暗缝
const cs = CA.makeCascade({ x: 100, topY: 0, baseY: 60, seed: 3, mode: 'slot' });
assert.equal(cs.startY, 11); assert.equal(cs.notch.w, 17); assert.equal(cs.sway.length, 6);
assert.ok(cs.sway.every((s) => Number.isFinite(s.x) && Number.isFinite(s.y)), 'sway 每点带 x（原模块踩过的 NaN 坑）');
assert.ok(cs.fan.rx * 2 >= 27 && cs.fan.rx * 2 <= 33);
assert.equal(CA.makeCascade({ x: 0, topY: 0, baseY: 30, mode: 'ledge' }).slit, null, '短落差无暗缝');
const set = CA.cascadeSet({ x0: 0, x1: 400, topY: 0, baseY: 60, seed: 3 });
assert.ok(set.length >= 2 && set.every((c) => c.x >= 0 && c.x <= 400));

// ④ 世界：选点都在 ≥2 层岩石崖、彼此隔开；网格按崖高缩放（顶宽 5px、底宽 10px）
const sites = CA.cascadeSites(world);
assert.ok(sites.length >= 1, '测试岛上有可挂瀑布的岩崖');
assert.ok(sites.every((s) => s.top >= 2 && !s.built && Math.abs(s.height - s.top * 0.5) < 1e-9));
for (let i = 0; i < sites.length; i++) for (let j = i + 1; j < sites.length; j++) assert.ok(Math.hypot(sites[i].mx - sites[j].mx, sites[i].mz - sites[j].mz) >= 3 - 1e-9, '瀑布彼此隔开');
const list = CA.cascadesForWorld(world);
for (const { site, mesh } of list) {
  const P = mesh.ribbon.positions, px = mesh.pxToWorld;
  assert.ok(Math.abs(px - site.height / M.drop) < 1e-12);
  const w0 = Math.hypot(P[3] - P[0], P[5] - P[2]) / px, n = P.length / 3;
  const wN = Math.hypot(P[(n - 1) * 3] - P[(n - 2) * 3], P[(n - 1) * 3 + 2] - P[(n - 2) * 3 + 2]) / px;
  assert.ok(Math.abs(w0 - 5) < 0.01 && Math.abs(wN - 10) < 0.01, `顶 ${w0} / 底 ${wN}`);
  // 落水带最低点到水面（y=0）、最高点不超过崖顶
  let ymin = Infinity, ymax = -Infinity; for (let k = 1; k < P.length; k += 3) { ymin = Math.min(ymin, P[k]); ymax = Math.max(ymax, P[k]); }
  assert.ok(Math.abs(ymin) < 1e-6 && ymax <= site.height + 1e-9);
  // 白扇贴水、中心 alpha 0.98 → 边缘 0（无描边）
  assert.ok(mesh.fan.positions[1] < 0.02 && Math.abs(mesh.fan.colors[3] - 0.98) < 1e-6 && mesh.fan.colors[7] === 0);
  // 所有带的顶点都在崖面的水一侧
  for (let k = 0; k < P.length; k += 3) assert.ok((P[k] - site.mx) * site.nx + (P[k + 2] - site.mz) * site.nz > 0, '落水带在崖面外侧');
}

const m = checkCapability('water.cascades', 'cascades', '1007587828992266240');
assert.equal(m.count, sites.length);
const L1 = checkLayer('cascades');
assert.equal(L1.count, sites.length);
checkLayer('cascades', { legacy: true, minCount: 0 }); // 旧 World 没有 rock：不判岩/建筑也不抛
console.log(JSON.stringify({ ok: true, sites: sites.length, modes: sites.map((s) => s.mode), objects: L1.objs }));
