// 崖脚冰帘（1007587825024425984，2018-06-15 屏录，逐像素）：
// 条宽 11–13px、缝 3–20px 不等距（中位 12）、约 1/3 落地其余短收、圆头半径 = 半宽、色标 t^0.5 天青→白；
// 崖面 68px ↔ 崖高，R 里沿每条 ≥2 层岩崖的朝水边排一排。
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

const IC = await import('../src/water/icefringe.js');
const M = IC.MEASURED;
// ① 色标：顶端被天空染青，底端纯白
const c0 = IC.iceColor(0), c1 = IC.iceColor(1);
assert.ok(c0[2] > c0[0] + 18); assert.deepEqual(c1, [255, 255, 255]);
// ② 排布：条宽 11–13、端头圆（r = w/2）、缝不等距、约 1/3 落地
const fr = IC.makeFringe({ x0: 0, x1: 4000, topY: 0, baseY: 68, seed: 5 });
const items = fr.items;
assert.ok(items.length > 150);
assert.ok(items.every((it) => it.w >= 11 && it.w <= 13 && it.r === it.w / 2));
const gaps = items.slice(1).map((it, i) => (it.x - it.w / 2) - (items[i].x + items[i].w / 2)).sort((a, b) => a - b);
assert.ok(gaps[0] >= M.gapMin * 0.72 - 1e-9 && gaps[gaps.length - 1] <= M.gapMax * 0.72 + 1e-9);
assert.ok(gaps[gaps.length - 1] - gaps[0] > 8, '缝长短不一，不是等分');
const full = items.filter((it) => it.reachesWater).length / items.length;
assert.ok(full > 0.22 && full < 0.4, '约 1/3 落地：' + full.toFixed(2));
assert.ok(items.filter((it) => !it.reachesWater).every((it) => it.y1 - it.y0 <= 68 * 0.42), '其余是短条');
// 斜崖顶：topY 可传函数，每条都从正上方那条边垂下
const slant = IC.makeFringe({ x0: 0, x1: 300, topY: (x) => x * 0.5, baseY: (x) => x * 0.5 + 68, seed: 2 });
assert.ok(slant.items.every((it) => Math.abs(it.y0 - it.x * 0.5) <= 1.5 + 1e-9));

// ③ 世界：每条岩崖朝水边一排，冰帘不铺满（结论③：岩石要露出来）
const list = IC.fringesForWorld(world);
assert.ok(list.length > 5, '测试岛有岩崖边：' + list.length);
assert.ok(list.every(({ edge }) => edge.top >= 2 && !edge.built));
const cov = IC.fringeCoverage(list);
assert.ok(cov.width > 0.4 && cov.width < 0.8, '条宽覆盖 ' + cov.width.toFixed(2));
assert.ok(cov.area > 0.1 && cov.area < 0.45, '面积覆盖 ' + cov.area.toFixed(2));
/** 点到崖带最近那段的有符号距离（水侧为正） */
function sideOf(chain, x, z) {
  let best = Infinity, sd = 0;
  for (const g of chain.segs) {
    const dx = g.b.x - g.a.x, dz = g.b.z - g.a.z, t = Math.max(0, Math.min(1, ((x - g.a.x) * dx + (z - g.a.z) * dz) / (dx * dx + dz * dz)));
    const d = Math.hypot(x - g.a.x - dx * t, z - g.a.z - dz * t);
    if (d < best - 1e-12) { best = d; sd = (x - g.a.x) * g.edge.nx + (z - g.a.z) * g.edge.nz; }
  }
  return sd;
}
for (const { edge, edges, chain, mesh } of list) {
  assert.ok(edges.length >= 1 && edges.every((e) => e.top === edge.top && e.height === edge.height), '同一崖带同高');
  assert.ok(Math.abs(mesh.pxToWorld - edge.height / IC.FACE_PX) < 1e-12);
  const P = mesh.strips.positions;
  for (let k = 0; k < P.length; k += 3) {
    assert.ok(P[k + 1] <= edge.height + 3 * mesh.pxToWorld && P[k + 1] >= -0.04 * edge.height, '冰帘在崖面高度范围内（落地条可略入水 ≤4%）');
    assert.ok(sideOf(chain, P[k], P[k + 2]) > 0, '冰帘贴在崖面水一侧（拐角处也是）');
  }
  // 落地那几条脚下有白，短条没有
  if (mesh.fringe.items.some((it) => it.reachesWater && it.y1 > IC.FACE_PX - 4)) assert.ok(mesh.foam.indices.length > 0);
}


// ④ 第 58 批：相邻崖边交界处连续。补前逐边排：交界处 = 上一条边剩尾（最多 ~27px）+ 下一条贴边起头，
// 三座岛交界缺口最大 22.4/23.9/24.5px、超过普通缝上限 14.4px 的 5/6/6 处；补后崖带整条排，交界缺口 ≤ 普通缝上限
const gapCap = M.gapMax * 0.72 + 1e-6;
const isles = [[28, 3, world], [20, 3], [24, 7]].map(([radius, seed, w]) => {
  if (!w) { w = new World(decorateCells(buildQuadGrid({ radius, hexSize: 1 }))); generateTerrain(w, { seed }); }
  return w;
});
let spanned = 0, oldOver = 0, newJ = 0;
for (const w of isles) {
  const L2 = IC.fringesForWorld(w), chains = L2.map((f) => f.chain);
  const after = IC.junctionGaps(chains, L2), before = IC.junctionGaps(chains, IC.fringesForWorld(w, { perEdge: true }));
  assert.ok(after.gaps.length >= 15, '岛上有足够多交界：' + after.gaps.length);
  newJ += after.gaps.length;
  assert.ok(Math.max(...after.gaps) <= gapCap, '交界缺口不超过普通缝上限：' + Math.max(...after.gaps).toFixed(2));
  assert.ok(after.inner.every((g) => g <= gapCap + 1e-6), '普通缝仍在 3–20px×0.72 内');
  oldOver += before.gaps.filter((g) => g > gapCap).length;
  const mean = (a) => a.reduce((p, q) => p + q, 0) / a.length;
  assert.ok(mean(after.gaps) < mean(before.gaps) * 0.7, `交界平均缺口 ${mean(before.gaps).toFixed(2)} → ${mean(after.gaps).toFixed(2)}`);
  // 跨角条带在角点上有一列顶点（网格折过去而不是两段各画各的）
  for (const { chain, mesh } of L2) {
    const px = mesh.pxToWorld, P = mesh.strips.positions;
    for (let k = 1; k < chain.segs.length; k++) {
      const c = chain.segs[k].s0 / px, cp = chain.segs[k].a;
      if (!mesh.fringe.items.some((it) => c > it.x - it.w / 2 + 1e-3 && c < it.x + it.w / 2 - 1e-3)) continue;
      spanned++;
      let hit = false;
      for (let q = 0; q < P.length && !hit; q += 3) hit = Math.hypot(P[q] - cp.x, P[q + 2] - cp.z) < 0.03;
      assert.ok(hit, '跨角条带在角点有顶点');
    }
  }
}
assert.ok(oldOver >= 10, '补前逐边排的交界缺口确实超限（量测口径有效）：' + oldOver);
assert.ok(spanned >= 10, '有条带跨过拐角：' + spanned);
assert.ok(list.some((f) => f.chain.closed), '测试岛上有闭环崖带（接口也按普通缝）');

const m = checkCapability('water.icefringe', 'icefringe', '1007587825024425984');
assert.equal(m.targets[0].cells.length, new Set(list.flatMap((f) => f.edges.map((e) => e.cell))).size);
const L1 = checkLayer('icefringe');
assert.equal(L1.count, list.reduce((s, f) => s + f.mesh.fringe.items.length, 0));
checkLayer('icefringe', { legacy: true, minCount: 0 });
console.log(JSON.stringify({ ok: true, chains: list.length, edges: list.reduce((s, f) => s + f.edges.length, 0), junctions: newJ, cornerSpans: spanned, strips: L1.count, cover: cov }));
