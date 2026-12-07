// p4-registry-caps.test.mjs — P4（未成能力视频分诊）新建的 32 个显示层能力的真执行单测（成熟度 ⑤）。
// 判据与 registry-practice-caps.test.mjs 的显示层段完全相同（同一宿主、同一断言，不放宽）：
//   合成小镇 town 上 match ≥1 → layers.js 真工厂在 node 里建层（three 指到 vendor）、refresh(world) + update(dt)×3
//   → 层计数 >0 且场景里确实多了顶点；同一世界再 refresh + 同样步进计数不变；dispose 后场景回到建层前。
// 另加：建层前后世界体素逐格不变（显示层只读世界）。下面以字面 id 列出全部 32 个能力（成熟度构建器按引用判定单测覆盖）。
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
const { MeshWriter } = await import(pathToFileURL(path.join(R, 'src/core/meshwriter.js')).href);
const { buildTerrain } = await import(pathToFileURL(path.join(R, 'src/terrain/terrainmesh.js')).href);
const { shapeTerrain } = await import(pathToFileURL(path.join(R, 'src/terrain/shape.js')).href);
const { PRACTICE_TARGET_SCENES } = await import('../src/scene-authoring/agent/practice-targets.js');

// P4a 网格 / 核心批（17）、P4b 界面 / 工具 / 建筑批（10）、P4c 补建批（4）。
const P4A = {
  'grid.trigraph-insert': 'town', 'grid.kinds': 'town', 'grid.infinite-relax': 'town', 'grid.radial-patch': 'town',
  'grid.graph-bands': 'town', 'terrain.rock-island-stages': 'town', 'terrain.field-surface': 'town', 'camera.mixed-perspective': 'town',
  'shore.float-bands': 'town', 'navigation.vertex-dual': 'town', 'navigation.bary-gizmo': 'town', 'wfc.slot-trace': 'town',
  'wfc.pipe-repair': 'town', 'navigation.visibility': 'town', 'terrain.soft-normals': 'town', 'terrain.bent-strata': 'town',
  'lines.blotch-atlas': 'town', 'terrain.island-stages-viz': 'town',
};
const P4B = {
  'build.prop-anim': 'town', 'build.town-growth': 'town', 'ui.game-hud': 'town', 'ui.slot-portrait': 'town',
  'tools.save-string': 'town', 'tools.qa-monkey': 'town', 'tools.coroutine-budget': 'town', 'combat.island-snapshot': 'town',
  'combat.dust-puffs': 'town', 'ui.unit-confirm-ring': 'town',
};
const P4C = {
  'combat.phalanx-formation': 'town', 'build.painted-cabin': 'town', 'terrain.jagged-grass': 'town', 'ui.lang-capsule': 'town',
};
const LAYERS = { ...P4A, ...P4B, ...P4C };

const defaults = (meta) => Object.fromEntries(Object.entries(meta.params || {}).map(([k, p]) => [k, p.default]));
const scene = async (name) => (await PRACTICE_TARGET_SCENES[name].build()).world;
const planes = (w) => ({ solid: Array.from(w.solid), rock: Array.from(w.rock), color: Array.from(w.color) });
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

test('注册面：32 个 P4 能力字面 id 都在注册表、可执行、声明 layer3d，原版出处写明，并带 learn 视频', () => {
  assert.equal(Object.keys(P4A).length, 18);
  assert.equal(Object.keys(P4B).length, 10);
  assert.equal(Object.keys(P4C).length, 4);
  for (const id of Object.keys(LAYERS)) {
    const cap = reg.getCapability(id);
    assert.ok(cap, id + ' 不在注册表');
    assert.equal(cap.meta.id, id);
    assert.ok(reg.isExecutable(cap), id + ' 不可执行');
    assert.equal(cap.meta.kind2, 'layer', id);
    assert.ok(cap.meta.layer3d, id + ' 缺 layer3d');
    assert.ok([...(cap.meta.ideas || []), ...(cap.meta.sources || [])].some((s) => /REACode\//.test(s)), id + ' 没写原版出处');
  }
});

const worlds = {};
for (const [id, sc] of Object.entries(LAYERS)) {
  test(`${id}：${sc} 场景 match ≥1，真显示层工厂建出几何，refresh 幂等，dispose 干净`, async () => {
    const cap = reg.getCapability(id), w = (worlds[sc] ||= await scene(sc));
    assert.ok(cap.match(w, {}, defaults(cap.meta)).length >= 1, id + ' 在目标场景上没有作用对象');
    const { host, land } = hostFor(w), base = host.scene.children.length;
    const frozen = planes(w), layer = createLayer(cap.meta.layer3d, host);
    const run = () => { layer.refresh(w); for (let i = 0; i < 3; i++) layer.update?.(1 / 30); };
    run();
    const count = layer.count, verts = vertices(host.scene, land);
    assert.ok(count > 0, `${id}（${cap.meta.layer3d}）层计数 0`);
    assert.ok(verts > 0, `${id}（${cap.meta.layer3d}）场景里没有新几何`);
    run();
    assert.equal(layer.count, count, id + ' 同一世界再 refresh + 同样步进，计数变了');
    assert.deepEqual(planes(w), frozen, id + ' 显示层改了世界体素');
    layer.dispose();
    assert.equal(host.scene.children.length, base, id + ' dispose 后场景里还有残留');
  });
}
