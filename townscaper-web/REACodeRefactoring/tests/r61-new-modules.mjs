// 第 61 批：REACode 234fee3ab 新增 22 个模块 + 管线接线（岸线接触带 / 按块铺地 / 血迹贴图 / 蝴蝶群 / r61 能力组显示层）实跑。
// 数值断言都来自原作模块在 REACode 里的同参输出（逐项对照见 CHANGELOG 第 61 批 b）。
import assert from 'node:assert/strict';
import { loadThree, testWorld, fakeHost } from './r58-c1-helpers.mjs';
const THREE = await loadThree();

// ---- 纯函数模块 ----
const mt = await import('../src/build/multitile-ao.js');
const mv = mt.verify();
assert.equal(mv.cells, 68); assert.equal(mv.modules, 6); assert.equal(mv.topFaces, 36);
assert.deepEqual(mv.aoHist, [68, 0, 64, 12]); assert.equal(mv.carve1Parts, 1); assert.equal(mv.carve2Parts, 2); assert.equal(mv.removeCascade, 4);

const us = await import('../src/ui/undo-stack.js');
const uv = us.verify(240);
assert.equal(uv.mismatch, 0); assert.equal(uv.keyframes, 8); assert.ok(uv.avgMoves < uv.avgMovesBare / 3, '关键帧把平均重放步数压到 1/3 以下');

const pal = await import('../src/core/palette15.js');
const PAL = pal.PALETTE15 ?? pal.PALETTE ?? pal.default;
assert.equal(PAL.length, 15);
const near = pal.nearest([200, 60, 50]);
assert.equal(near.i ?? near.index ?? near, 0);

const plaza = await import('../src/terrain/plaza-patch.js');
const pcells = []; for (let x = 0; x < 12; x++) for (let z = 0; z < 12; z++) pcells.push({ cx: x, cz: z });
const pc = plaza.toneCensus(pcells);
assert.equal(pc.blocks, 36); assert.equal(pc.seamPct, 75);
assert.equal(plaza.plazaShade(3, 4), 0.86);

const ls = await import('../src/ui/lang-switch.js');
assert.equal(ls.LANGS.length, 8); assert.equal(ls.cycle(0, -1), 7); assert.equal(ls.cycle(7, 1), 0);
assert.deepEqual(ls.fitText(200, 100), { px: 7.5, scale: 0.5, clipped: true });

const hf = await import('../src/badnorth/hit-fx.js');
assert.equal(hf.flashAmount(0), 1); assert.equal(hf.flashAmount(5), 0);
assert.equal(hf.dustDiameter(0), 0); assert.ok(Math.abs(hf.dustDiameter(0.2) - 30) < 1.5);

const pf = await import('../src/build/pipe-frame.js');
const fr = pf.buildFrame();
assert.deepEqual([fr.posts, fr.rungs, fr.beams, fr.hooks, fr.braces, fr.cushions].map((a) => a.length ?? a), [8, 32, 10, 12, 2, 2]);

const tc = await import('../src/build/tower-crown.js');
assert.equal(tc.crownProfile().length, 4); assert.equal(tc.merlons(100).length, 8);
const cp = await import('../src/build/church-porch.js');
assert.deepEqual(cp.courses(), [25, 50, 75, 100, 125, 150]);
const fs = await import('../src/terrain/field-stripes.js');
assert.deepEqual([fs.lattice().w, fs.lattice().l, fs.lattice().pv], [9, 27, 23]);
assert.equal(fs.demoIsland(0, 0, 100).length, 46);
const sf = await import('../src/terrain/shore-foam.js');
const foam = sf.buildFoam(fs.demoIsland(200, 200, 120));
for (const k of ['rim', 'blobs', 'band', 'shadowPx']) assert.ok(k in foam, 'buildFoam.' + k);
const gp = await import('../src/terrain/ground-patches.js');
const patches = gp.buildPatches({ x0: 0, y0: 0, x1: 200, y1: 200 });
assert.ok(patches.length > 10 && patches.every((p) => p.poly.length >= 3));
const cr = await import('../src/terrain/cliff-rock.js');
assert.equal(cr.buildTerraces(150, 140, [150, 116, 84, 56], [24, 14, 11, 9]).length, 4);
const ct = await import('../src/terrain/cliff-tex-shade.js');
for (const k of ['top', 'base', 'w', 'h', 'seed', 'stripes']) assert.ok(k in ct.makeCliff(), 'makeCliff.' + k);
const mb = await import('../src/badnorth/melee-blood.js');
assert.equal(mb.formation(7, 2).length, 14);

const ox = await import('../src/tools/obj-town-export.js');
assert.equal(typeof ox.toObj, 'function'); assert.equal(typeof ox.parseObj, 'function');

// ---- 管线接线：岸线接触带（REACode 第 51 轮 shore.js） ----
const { buildShore, makeSkirtMaterial } = await import('../src/water/shore.js');
const { buildCellIndex } = await import('../src/core/spatial.js');
const w = testWorld();
const idx = buildCellIndex(w.grid);
const on = buildShore(w, w.grid, idx), off = buildShore(w, w.grid, idx, { contact: false });
assert.equal(on.rings.contact, true); assert.equal(off.rings.contact, false);
assert.ok(Math.abs(on.rings.haloTarget / off.rings.haloTarget - 0.45 / 1.35) < 1e-9, '接触带收窄到 0.45d');
const tint = new THREE.Color(0.4, 0.6, 0.6);
const mOn = makeSkirtMaterial(tint), mOff = makeSkirtMaterial(tint, { contact: false });
const uOn = mOn.uniforms?.uTint?.value ?? mOn.userData?.uTint?.value, uOff = mOff.uniforms?.uTint?.value ?? mOff.userData?.uTint?.value;
if (uOn && uOff) assert.ok(Math.abs(uOn.r / uOff.r - 0.45) < 1e-6, '接触带色 = 水色 × 0.45');

// ---- r61 能力组：选址 + 显示层工厂 ----
const { CAPS, lighthouseSite, towerTops } = await import('../src/capabilities/r61.js');
const { FACTORIES } = await import('../src/capabilities/r61-layers.js');
const { LAYER_NAMES } = await import('../src/capabilities/layers.js');
for (const c of CAPS) if (c.meta.layer3d) assert.ok(FACTORIES[c.meta.layer3d] && LAYER_NAMES.includes(c.meta.layer3d), '显示层工厂已登记 ' + c.meta.id);
const { top } = await import('../src/capabilities/ops.js');
const site = lighthouseSite(w);
assert.ok(site >= 0, '测试岛有灯塔候选');
const sc = w.grid.cells[site];
assert.ok(top(w, site) >= 3 && sc.edgeNeighbors.some((n) => top(w, n) === 0), '灯塔站在岸线高列');
for (const c of w.grid.cells) if (top(w, c.id) > top(w, site) && c.edgeNeighbors.some((n) => top(w, n) === 0)) assert.fail('灯塔应取最高岸线列');
for (const id of towerTops(w)) assert.ok(w.grid.cells[id].edgeNeighbors.every((n) => top(w, n) < top(w, id)));

const host = await fakeHost(w);
const counts = {};
for (const name of Object.keys(FACTORIES)) {
  const L = FACTORIES[name](host);
  L.refresh(w);
  for (let i = 0; i < 60; i++) L.update(1 / 30);
  counts[name] = L.count;
  L.dispose();
}
let left = 0; host.scene.traverse((o) => { if (/^r61-/.test(o.name)) left++; });
assert.equal(left, 0, 'dispose 后不残留');
assert.ok(counts.butterflyflock > 0, '蝴蝶群在测试岛上起飞');
assert.equal(counts.lighthousetower, 1);
for (const k of ['towercrown', 'terraceslabs', 'fieldstripes', 'groundpatches']) assert.ok(counts[k] >= 0);
console.log('✓ r61 新模块 + 接线', JSON.stringify({ ...counts, haloRatio: +(on.rings.haloTarget / off.rings.haloTarget).toFixed(3), site }));
