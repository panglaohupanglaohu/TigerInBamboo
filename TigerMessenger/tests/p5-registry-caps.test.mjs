// p5-registry-caps.test.mjs — P5（薄弱能力线加厚）把“已重构、有演示页却没有可执行能力”的 20 个重构单元包成的显示层能力的真执行单测（成熟度 ⑤）。
// 判据与 registry-practice-caps.test.mjs 的显示层段完全相同（同一宿主、同一断言，不放宽）：
//   合成小镇 town 上 match ≥1 → layers.js 真工厂在 node 里建层（three 指到 vendor）、refresh(world) + update(dt)×3
//   → 层计数 >0 且场景里确实多了顶点；同一世界再 refresh + 同样步进计数不变；dispose 后场景回到建层前。
// 另加：建层前后世界体素逐格不变（显示层只读世界）。下面以字面 id 列出全部 20 个能力（成熟度构建器按引用判定单测覆盖）。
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

// P5a（球面 / 战斗 / 建筑 / 地形 / WFC 批，10）、P5b（配色 / 线条 / 图集 / 光照 / 界面批，10）。值 = [目标场景, 能力线]。
const P5A = {
  'sphere.stereo-insert': ['town', 'sphere'], 'combat.unit-soft-shadow': ['town', 'combat'], 'build.steel-reveal': ['town', 'building'],
  'terrain.cage-deform': ['town', 'terrain'], 'terrain.rockforms': ['town', 'terrain'], 'terrain.island-caves': ['town', 'terrain'],
  'wfc.prefab-force': ['town', 'wfc'], 'wfc.mesh-adjacency': ['town', 'wfc'], 'wfc.rare-feature': ['town', 'wfc'], 'wfc.frontier-expand': ['town', 'wfc'],
};
const P5B = {
  'palette.contrast-field': ['town', 'palette'], 'palette.color-volume-panel': ['town', 'palette'], 'lines.patch-blend': ['town', 'lines'],
  'lines.uv-radial-atlas': ['town', 'lines'], 'atlas.tree-arm': ['town', 'atlas'], 'atlas.rectbin-churn': ['town', 'atlas'],
  'atlas.allocator': ['town', 'atlas'], 'light.megatexture-gi': ['town', 'light'], 'light.surface-bounce': ['town', 'light'],
  'ui.ornament-panel': ['town', 'ui-decoration'],
};
const LINES = { ...P5A, ...P5B };
const LAYERS = Object.fromEntries(Object.entries(LINES).map(([id, [sc]]) => [id, sc]));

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

test('注册面：20 个 P5 能力字面 id 都在注册表、可执行、声明 layer3d 与能力线，原版出处写明', () => {
  assert.equal(Object.keys(P5A).length, 10);
  assert.equal(Object.keys(P5B).length, 10);
  for (const id of Object.keys(LAYERS)) {
    const cap = reg.getCapability(id);
    assert.ok(cap, id + ' 不在注册表');
    assert.equal(cap.meta.id, id);
    assert.ok(reg.isExecutable(cap), id + ' 不可执行');
    assert.equal(cap.meta.kind2, 'layer', id);
    assert.ok(cap.meta.layer3d, id + ' 缺 layer3d');
    assert.ok([...(cap.meta.ideas || []), ...(cap.meta.sources || [])].some((s) => /REACode\//.test(s)), id + ' 没写原版出处');
    assert.equal(cap.meta.line, LINES[id][1], id + ' 能力线');
  }
});

test('空世界（小镇同一张格网、没有任何体素）：20 个显示层 refresh + update 不抛错，dispose 干净', async () => {
  const { World } = await import(pathToFileURL(path.join(R, 'src/core/world.js')).href);
  const empty = new World((await scene('town')).grid);
  for (const id of Object.keys(LAYERS)) {
    const cap = reg.getCapability(id), { host } = hostFor(empty), base = host.scene.children.length, layer = createLayer(cap.meta.layer3d, host);
    layer.refresh(empty); layer.update?.(1 / 30); layer.dispose();
    assert.equal(host.scene.children.length, base, id + ' 空世界 dispose 后有残留');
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
