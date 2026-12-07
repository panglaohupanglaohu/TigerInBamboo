// registry-practice-caps.test.mjs — 重构库 capabilities 注册表里第 57/58/61/62 批 67 个能力的真执行单测（成熟度 ⑤）。
// 场景 = 系统工坊实践用的确定性目标场景（agent/practice-targets.js：合成小镇 town / 小镇 + 悬空楼环 loop / 河网岛 river），
// 每个能力在登记的那一座上真跑，不用假数据：
//   几何类（有 run）：match 出 ≥1 个目标 → registry.runPlan 真改体素（applied ≥1、体素位面有变化）→ verify.js 验证没有 fail（build.* 按 orchestrator 口径声明改建筑）
//                     → 同场景再建一次重跑，体素逐格相同（确定性）。
//   显示层（layer3d）：match 出 ≥1 个目标 → layers.js 的真工厂在 node 里建层（three 指到 vendor）、refresh(world) + update(dt)×3
//                     → 层计数 >0 且场景里确实多了顶点；同一世界再 refresh + 同样步进计数不变；dispose 后场景回到建层前。
// 下面 CASES 以字面 id 列出全部 67 个能力（成熟度构建器按引用判定单测覆盖）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';

const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../townscaper-web/REACodeRefactoring');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(path.join(R, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const THREE = await import(pathToFileURL(path.join(R, 'vendor/three.module.js')).href);
const reg = await import(pathToFileURL(path.join(R, 'src/capabilities/registry.js')).href);
const { createLayer } = await import(pathToFileURL(path.join(R, 'src/capabilities/layers.js')).href);
const { verifyCandidate } = await import(pathToFileURL(path.join(R, 'src/capabilities/verify.js')).href);
const { MeshWriter } = await import(pathToFileURL(path.join(R, 'src/core/meshwriter.js')).href);
const { buildTerrain } = await import(pathToFileURL(path.join(R, 'src/terrain/terrainmesh.js')).href);
const { shapeTerrain } = await import(pathToFileURL(path.join(R, 'src/terrain/shape.js')).href);
const { PRACTICE_TARGET_SCENES } = await import('../src/scene-authoring/agent/practice-targets.js');

// 能力 → 场景。几何类按 PRACTICE_TARGETS 的登记；显示层默认合成小镇，小镇里没有作用对象的（塔冠、瀑布带）用河网岛。
const GEOMETRY = {
  'build.backyard': 'town', 'build.loop-support': 'loop', 'build.lsystem-dragon': 'town', 'build.multitile-tower': 'town',
  'build.stilts': 'town', 'build.timberframe': 'town', 'terrain.river-joint-rebuild': 'river',
};
const LAYERS = {
  'asset.uv-tight-pack': 'town', 'build.buildanim': 'town', 'build.candles': 'town', 'build.italian-wires': 'town', 'build.lightcap': 'town',
  'build.lighthouse-site': 'town', 'build.mesh-merge': 'town', 'build.module-census': 'town', 'build.palette-author': 'town', 'build.texture-slots': 'town',
  'build.tower-crown': 'river', 'combat.ballistic-candidates': 'town', 'combat.ballistic-lut': 'town', 'combat.berth-schedule': 'town', 'combat.crowd-fluid': 'town',
  'combat.keyframe-rig': 'town', 'combat.melee-poses': 'town', 'combat.poly-flow': 'town', 'debug.job-clock': 'town', 'effects.backlit-rim': 'town',
  'effects.birds': 'town', 'effects.blood-field': 'town', 'effects.decal-boil': 'town', 'effects.planetatmo': 'town', 'effects.skyfilm': 'town',
  'effects.splash-rings': 'town', 'effects.vox-debug': 'town', 'grid.distcontour': 'town', 'grid.halfedge-arrows': 'town', 'grid.mixed-tri-quad': 'town',
  'grid.straight-runs': 'town', 'life.birds-orbit': 'town', 'life.butterflies-orbit': 'town', 'life.butterfly-flock': 'town', 'life.grass-cards': 'town',
  'lines.dark-contour': 'town', 'lines.grass-edge': 'town', 'lines.grass-plot': 'town', 'lines.loop-tint': 'town', 'lines.paint-blotch': 'town',
  'lines.rim': 'town', 'lines.view-modes': 'town', 'render.stroke-lines': 'town', 'terrain.field-stripes': 'town', 'terrain.final-rings': 'town',
  'terrain.ground-patches': 'town', 'terrain.quad-surface-nets': 'town', 'terrain.stepped-soft-slopes': 'town', 'terrain.terrace-slabs': 'town', 'ui.bind-chain': 'town',
  'ui.order-badge': 'town', 'water.cascades': 'town', 'water.icefringe': 'town', 'water.tideflat': 'town', 'water.waterfall-ribbons': 'river',
  'water.waterline': 'town', 'world.cube-sphere': 'town', 'world.ladder-climb': 'town', 'world.occupancy-mask': 'town', 'world.voxel-shell': 'town',
};

const defaults = (meta) => Object.fromEntries(Object.entries(meta.params || {}).map(([k, p]) => [k, p.default]));
const scene = async (name) => (await PRACTICE_TARGET_SCENES[name].build()).world;
const planes = (w) => ({ solid: Array.from(w.solid), rock: Array.from(w.rock), color: Array.from(w.color) });
const voxelDelta = (a, b) => { let n = 0; for (let i = 0; i < a.solid.length; i++) n += (a.solid[i] !== b.solid[i]) + (a.rock[i] !== b.rock[i]) + (a.color[i] !== b.color[i]); return n; };
const vertices = (root, skip) => { let n = 0; root.traverse((o) => { if (o === skip) return; const p = o.geometry?.getAttribute?.('position'); if (p) n += p.count; if (o.isSprite) n++; }); return n; };

// 候选在实景里叠在地形网格上：宿主场景先放一块真地形网格（R terrainmesh，带 aEdge），依赖它的层（逆光描边）才有东西可挂。
function hostFor(world) {
  const scene = new THREE.Scene(), mw = new MeshWriter();
  buildTerrain(mw, world, { L: 0.5, shape: shapeTerrain(world) });
  const land = new THREE.Mesh(mw.toGeometry(), new THREE.MeshBasicMaterial()); land.name = 'land'; scene.add(land);
  return { host: { scene, world, index: world.index, levelHeight: 0.5, uTime: { value: 0 }, uNight: { value: 0 }, chimneys: () => [] }, land };
}

// 蜡烛层在主线程用 2D canvas 画一张贴图；node 里给一块记录调用的画布，断言原版画法真的落了笔。
const drawCalls = [];
globalThis.document ??= {
  createElement: (tag) => {
    assert.equal(tag, 'canvas');
    const gradient = () => ({ addColorStop: () => drawCalls.push('addColorStop') });
    const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (...a) => { drawCalls.push(String(k)); return /Gradient$/.test(String(k)) ? gradient() : undefined; }), set: (t, k, v) => { t[k] = v; return true; } });
    return { width: 0, height: 0, getContext: () => ctx };
  },
};

test('注册面：67 个能力字面 id 都在注册表、可执行，几何类有 run、显示层声明 layer3d，原版出处写明', () => {
  const all = { ...GEOMETRY, ...LAYERS };
  assert.equal(Object.keys(all).length, 67);
  for (const id of Object.keys(all)) {
    const cap = reg.getCapability(id);
    assert.ok(cap, id + ' 不在注册表');
    assert.equal(cap.meta.id, id);
    assert.ok(reg.isExecutable(cap), id + ' 不可执行');
    assert.ok([...(cap.meta.ideas || []), ...(cap.meta.sources || [])].some((s) => /REACode\//.test(s)), id + ' 没写原版出处');
    if (id in GEOMETRY) assert.equal(typeof cap.run, 'function', id + ' 缺 run');
    else { assert.equal(cap.meta.kind2, 'layer', id); assert.ok(cap.meta.layer3d, id + ' 缺 layer3d'); }
  }
});

for (const [id, sc] of Object.entries(GEOMETRY)) {
  test(`${id}：${sc} 场景 match → run 真改体素，验证无 fail，重跑逐格相同`, async () => {
    const cap = reg.getCapability(id), before = await scene(sc), w = await scene(sc), again = await scene(sc);
    assert.ok(cap.match(w, {}, defaults(cap.meta)).length >= 1, id + ' 在目标场景上没有作用对象');
    const [step] = reg.runPlan(w, [{ id }]);
    assert.equal(step.status, 'applied', `${id} 没生效：${JSON.stringify(step).slice(0, 200)}`);
    assert.ok(step.applied.length >= 1);
    const d = voxelDelta(planes(before), planes(w));
    assert.ok(d > 0, id + ' 体素一格没变');
    // 与 agent/orchestrator.js 同口径：build.* 步骤声明会改建筑（加高 / 改色记 warn，删建筑仍是 fail）。
    const v = verifyCandidate(before, w, { touchesBuilt: id.startsWith('build.') });
    assert.notEqual(v.status, 'fail', `${id} 验证不通过：${v.checks.filter((c) => c.status === 'fail').map((c) => c.detail).join('；')}`);
    const [step2] = reg.runPlan(again, [{ id }]);
    assert.deepEqual(step2.applied, step.applied);
    assert.deepEqual(planes(again), planes(w), id + ' 重跑结果不同');
  });
}

const worlds = {};
for (const [id, sc] of Object.entries(LAYERS)) {
  test(`${id}：${sc} 场景 match ≥1，真显示层工厂建出几何，refresh 幂等，dispose 干净`, async () => {
    const cap = reg.getCapability(id), w = (worlds[sc] ||= await scene(sc));
    assert.ok(cap.match(w, {}, defaults(cap.meta)).length >= 1, id + ' 在目标场景上没有作用对象');
    const { host, land } = hostFor(w), base = host.scene.children.length, calls0 = drawCalls.length;
    const layer = createLayer(cap.meta.layer3d, host);
    const run = () => { layer.refresh(w); for (let i = 0; i < 3; i++) layer.update?.(1 / 30); };
    run();
    const count = layer.count, verts = vertices(host.scene, land);
    assert.ok(count > 0, `${id}（${cap.meta.layer3d}）层计数 0`);
    assert.ok(verts > 0, `${id}（${cap.meta.layer3d}）场景里没有新几何`);
    if (id === 'build.candles') assert.ok(drawCalls.length > calls0, '蜡烛贴图没有落笔');
    run();
    assert.equal(layer.count, count, id + ' 同一世界再 refresh + 同样步进，计数变了');
    layer.dispose();
    assert.equal(host.scene.children.length, base, id + ' dispose 后场景里还有残留');
  });
}
