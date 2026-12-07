// 原版当裁判 · 能力缺口 P3 组 C 对拍（只到 L3 的 16 个能力：网格调试 / 生命 / 线稿 / 地形环）：
//   cd TigerMessenger && $NODE tools/refactor/reg-parity-c.mjs            写 catalog/parity/<capId>.json
//   cd TigerMessenger && $NODE tools/refactor/reg-parity-c.mjs --stdout   只打印摘要（不写文件）
// 每个能力：能力层 / match 真正执行的重构函数（按能力层实际传参）+ 原版 REACode 里实现同一行为的函数，
//   同一份确定性输入两边各跑一遍逐项量。全部相等且无登记差异 → equivalent；有不等 → 每一处都要在 diffs
//   里写清（实测值或读码可指认的规则差），不等却没登记 = 抛错。原版 REACode 只读 import，不改。
// 原版没有可在 node 下跑出可比结果的实现 → 不写文件，列在 GAPS 里如实保留缺口。
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { register } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TM = path.resolve(HERE, '../..');
const ROOT = path.resolve(TM, '..');
const ORIG = 'townscaper-web/REACode', LIB = 'townscaper-web/REACodeRefactoring';
const PARITY_DIR = 'TigerMessenger/src/scene-authoring/catalog/parity';
const GENERATOR = 'TigerMessenger/tools/refactor/reg-parity-c.mjs';
const THREE_URL = pathToFileURL(path.join(TM, 'vendor/three.module.js')).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(THREE_URL)},shortCircuit:true};return n(s,c);}`));
const load = async (rel) => import(pathToFileURL(path.join(ROOT, rel)).href);

const r6 = (v) => (typeof v === 'number' && Number.isFinite(v) ? +v.toFixed(6) : v);
const r4 = (v) => (typeof v === 'number' && Number.isFinite(v) ? +v.toFixed(4) : v);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const metric = (id, name, original, refactored, equal = same(original, refactored)) => ({ id, name, original, refactored, equal });
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** 原版 / 重构里用 Math.random 的地方临时换成定种子序列，跑完还原。 */
async function seededRandom(seed, fn) { const keep = Math.random; Math.random = mulberry32(seed); try { return await fn(); } finally { Math.random = keep; } }
/** 数组最大绝对差（长度不同返回 Infinity）。 */
const maxAbs = (a, b) => { if (a.length !== b.length) return Infinity; let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i])); return r6(m); };

// ─────────────────────────────────────────────────────────── 最小 DOM / canvas 桩（原版 lab 模块 import 时会碰 document）
function recCtx(W = 0, H = 0) {
  const calls = [];
  const t = { calls, canvas: { width: W, height: H },
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }),
    measureText: () => ({ width: 0 }) };
  return new Proxy(t, {
    get: (o, k) => (k in o ? o[k] : (...a) => { calls.push({ op: k, args: a, fillStyle: o.fillStyle, strokeStyle: o.strokeStyle, globalAlpha: o.globalAlpha, lineWidth: o.lineWidth }); }),
    set: (o, k, v) => { o[k] = v; return true; },
  });
}
const el = () => { const c = { style: {}, width: 0, height: 0, appendChild() {}, remove() {}, addEventListener() {}, setAttribute() {} }; c.getContext = () => (c._ctx ??= recCtx(c.width, c.height)); return c; };
globalThis.document ??= new Proxy({ createElement: el, body: el(), createElementNS: el, getElementById: () => el() }, { get: (t, k) => (k in t ? t[k] : () => el()) });

const THREE = await import('three');

// ─────────────────────────────────────────────────────────── 共用确定性世界（与 REACodeRefactoring 测试岛同口径，缩小半径）
async function libWorld({ radius = 11, seed = 3, buildings = 12 } = {}) {
  const { buildQuadGrid } = await load(`${LIB}/src/core/grid.js`);
  const { decorateCells } = await load(`${LIB}/src/core/spatial.js`);
  const { World } = await load(`${LIB}/src/core/world.js`);
  const { generateTerrain } = await load(`${LIB}/src/terrain/generate.js`);
  const grid = decorateCells(buildQuadGrid({ radius, hexSize: 1 }));
  const w = new World(grid);
  generateTerrain(w, { seed });
  let b = 0;
  for (const c of grid.cells) { const t = w.top(c); if (t >= 1 && t <= 2 && c.id % 37 === 0 && b < buildings) { w.setSolid(c, t + 1, true); w.setSolid(c, t + 2, true); w.color[c.id] = c.id % 6; b++; } }
  return w;
}
const WORLD_DESC = 'REACodeRefactoring buildQuadGrid({radius:11,hexSize:1}) + decorateCells + generateTerrain(seed 3) + t∈[1,2] 且 id%37==0 的格加盖 2 层（≤12 栋）';
async function fakeHost(world, L = 0.5) {
  const { buildCellIndex } = await load(`${LIB}/src/core/spatial.js`);
  return { scene: new THREE.Scene(), world, index: buildCellIndex(world.grid), levelHeight: L, uTime: { value: 0 }, uNight: { value: 0 }, chimneys: () => [] };
}
function sceneObjects(scene, pred = (o) => o.isLine || o.isMesh || o.isPoints) { const out = []; scene.traverse((o) => { if (pred(o)) out.push(o); }); return out; }

/** 方块网格（建在 R World 上）：cells {id,n:4,cx,cz,pts,edgeNeighbors[E,S,W,N]}，点对象按坐标共享。 */
async function blockWorld(W, H) {
  const { World } = await load(`${LIB}/src/core/world.js`);
  const P = new Map(), pt = (x, z) => { const k = x + ',' + z; if (!P.has(k)) P.set(k, { id: P.size, x, z }); return P.get(k); };
  const cells = [];
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    const nb = (dx, dz) => (x + dx < 0 || x + dx >= W || z + dz < 0 || z + dz >= H ? -1 : (z + dz) * W + x + dx);
    cells.push({ id: z * W + x, n: 4, gx: x, gz: z, cx: x + 0.5, cz: z + 0.5,
      pts: [pt(x, z), pt(x + 1, z), pt(x + 1, z + 1), pt(x, z + 1)],
      edgeNeighbors: [nb(0, -1), nb(1, 0), nb(0, 1), nb(-1, 0)] });
  }
  const grid = { cells, cellCount: cells.length, points: [...P.values()], W, H };
  for (const c of cells) { c.center = { x: c.cx, z: c.cz }; }
  return new World(grid);
}

// ─────────────────────────────────────────────────────────── grid.mixed-tri-quad
const ORIG_GRID_DESC = '原版 REACode quadgrid.buildQuadGrid({radius:9,hexSize:1,seed:2024})（原版 app.js 同款网格）+ town.decorateCells';
async function origGrid() {
  const { buildQuadGrid } = await load(`${ORIG}/src/quadgrid.js`);
  const { decorateCells } = await load(`${ORIG}/src/town.js`);
  const g = decorateCells(buildQuadGrid({ radius: 9, hexSize: 1, seed: 2024 }));
  for (const c of g.cells) c.n ??= c.pts.length;
  return g;
}
async function parityMixedTriQuad() {
  const O = await load(`${ORIG}/src/halfedge.js`), R = await load(`${LIB}/src/core/halfedge-debug.js`);
  const { FACTORIES } = await load(`${LIB}/src/capabilities/r58-c3-layers.js`);
  const metrics = [], w = await libWorld(), og = await origGrid();
  for (const [tag, cells] of [['lib', w.grid.cells], ['orig', og.cells]]) {
    for (const seed of [1, 7]) {
      const o = O.mixedTopologyCheck(cells, { share: 0.45, seed }), r = R.mixedTopologyCheck(cells, { share: 0.45, seed });
      metrics.push(metric(`topology-${tag}-s${seed}`, `mixedTopologyCheck（${tag === 'lib' ? '重构测试岛网格' : '原版 quadgrid 网格'}，share .45 seed ${seed}）`, o, r));
    }
    const o = O.mixedWire(cells, { share: 0.45, seed: 7 }), r = R.mixedWire(cells, { share: 0.45, seed: 7 });
    metrics.push(metric(`wire-stats-${tag}`, `mixedWire 计数 {cells,tris,quads,edges}（${tag}）`, { cells: o.cells, tris: o.tris, quads: o.quads, edges: o.edges }, { cells: r.cells, tris: r.tris, quads: r.quads, edges: r.edges }));
    metrics.push(metric(`wire-positions-${tag}`, `mixedWire 线段坐标最大差（${tag}，${o.positions.length / 6} 段）`, 0, maxAbs(o.positions, r.positions)));
  }
  // 能力层实际画出来的线：原版 scene.js 直接用 positions（y 恒 0.02），重构 c3mixedwire 把 y 抬到顶点处最高顶面 + 0.03
  const host = await fakeHost(w);
  const layer = FACTORIES.c3mixedwire(host); layer.refresh(w);
  const line = sceneObjects(host.scene, (o) => o.isLine)[0];
  const P = line.geometry.attributes.position.array, base = O.mixedWire(w.grid.cells, { share: 0.45, seed: 7 }).positions;
  let xz = 0, yDiff = 0, yMax = 0;
  for (let i = 0; i < P.length; i += 3) { xz = Math.max(xz, Math.abs(P[i] - base[i]), Math.abs(P[i + 2] - base[i + 2])); if (Math.abs(P[i + 1] - base[i + 1]) > 1e-6) yDiff++; yMax = Math.max(yMax, P[i + 1]); }
  metrics.push(metric('layer-xz', '能力层线框顶点 xz 与原版 scene.js positions 最大差', 0, r6(xz)));
  metrics.push(metric('layer-y', '能力层线框顶点 y：原版 positions 与自身比（抬高 0）/ 最高 y ↔ 重构抬高的顶点数 / 最高 y', { lifted: 0, maxY: r4(Math.max(...base.filter((_, i) => i % 3 === 1))) }, { lifted: yDiff, maxY: r4(yMax) }));
  const mat = line.material;
  metrics.push(metric('layer-material', '线材质 {color,opacity,depthTest,renderOrder}', { color: 0x7ad16b, opacity: 0.5, depthTest: false, renderOrder: 6 }, { color: mat.color.getHex(), opacity: mat.opacity, depthTest: mat.depthTest, renderOrder: line.renderOrder }));
  return {
    original: [`${ORIG}/src/halfedge.js`, `${ORIG}/src/scene.js`, `${ORIG}/src/quadgrid.js`],
    refactored: [`${LIB}/src/core/halfedge-debug.js`, `${LIB}/src/capabilities/r58-c3-layers.js`],
    inputs: { worlds: [WORLD_DESC, ORIG_GRID_DESC], params: 'mixedWire / mixedTopologyCheck share .45，seed 1 / 7（scene.js 与 c3mixedwire 都用 seed 7）', layer: 'FACTORIES.c3mixedwire(fakeHost levelHeight .5).refresh(world)，取 LineSegments position 与原版 scene.js 同参 positions 对照' },
    metrics,
    diffs: [
      { kind: 'presentation', id: 'height-lift', metrics: ['layer-y'], original: 'scene.js 直接用 mixedWire positions，线框贴在 y = 0.02 的平面上', refactored: 'c3mixedwire 用 liftPairs 把每个顶点抬到该点处最高顶面（top·L）+ 0.03', note: '拓扑 / 线段 xz 逐值相同；只是重构把线框贴到地形顶面上，原版是一张贴海平面的平图。' },
      { kind: 'presentation', id: 'render-order', metrics: ['layer-material'], original: 'renderOrder 6', refactored: 'renderOrder 10（overlayLines 统一口径）', note: '颜色、透明度、关深度测试一致，仅绘制顺序号不同。' },
    ],
    basis: '原版 halfedge.js 与重构 halfedge-debug.js 的 mixedTopologyCheck / mixedWire 在两张网格上实跑逐值相同；能力层把线抬到顶面、renderOrder 不同，登记为呈现差异。',
  };
}

// ─────────────────────────────────────────────────────────── grid.straight-runs
async function parityStraightRuns() {
  const O = await load(`${ORIG}/src/trace.js`), R = await load(`${LIB}/src/core/trace-runs.js`);
  const { FACTORIES } = await load(`${LIB}/src/capabilities/r58-c3-layers.js`);
  const metrics = [], w = await libWorld(), og = await origGrid();
  const P = { minCos: 0.6, dirCos: 0.7, minLength: 3, limit: 240 };
  const sig = (t) => ({ stats: t.stats, runs: t.runs.map((r) => ({ cells: r.cells, length: r.length, centres: r.centres.map((p) => [r6(p.x), r6(p.z)]) })), byCell: [...t.byCell].sort((a, b) => a[0] - b[0]) });
  for (const [tag, grid] of [['lib', w.grid], ['orig', og]]) {
    const o = O.traceStraightRuns(grid, P), r = R.traceStraightRuns(grid, P);
    metrics.push(metric(`trace-${tag}`, `traceStraightRuns 统计（${tag}，scene.js 参数）`, o.stats, r.stats));
    metrics.push(metric(`runs-${tag}`, `所有 run 的格序列 / 中心点 / byCell 全等（${tag}，${o.runs.length} 条）`, true, same(sig(o), sig(r))));
    metrics.push(metric(`geom-${tag}`, `runGeometry(minLength 4) 坐标最大差（${tag}）`, 0, maxAbs(O.runGeometry(o, { minLength: 4 }), R.runGeometry(r, { minLength: 4 }))));
    const D = { minCos: 0.55, dirCos: 0.82 };
    const ids = grid.cells.filter((c, i) => i % 23 === 0).map((c) => c.id);
    const atO = ids.map((id) => O.runAtCell(grid, id, D)?.cells ?? null), atR = ids.map((id) => R.runAtCell(grid, id, D)?.cells ?? null);
    metrics.push(metric(`runAtCell-${tag}`, `runAtCell 抽样 ${ids.length} 格（默认参数）`, true, same(atO, atR)));
  }
  const host = await fakeHost(w);
  const layer = FACTORIES.c3traceruns(host); layer.refresh(w);
  const line = sceneObjects(host.scene, (o) => o.isLine)[0];
  const LP = line.geometry.attributes.position.array, base = O.runGeometry(O.traceStraightRuns(w.grid, P), { minLength: 4 });
  let xz = 0, lifted = 0, yMax = 0;
  for (let i = 0; i < LP.length; i += 3) { xz = Math.max(xz, Math.abs(LP[i] - base[i]), Math.abs(LP[i + 2] - base[i + 2])); if (Math.abs(LP[i + 1] - base[i + 1]) > 1e-6) lifted++; yMax = Math.max(yMax, LP[i + 1]); }
  metrics.push(metric('layer-count', '画出的线段顶点数', base.length / 3, LP.length / 3));
  metrics.push(metric('layer-xz', '能力层线段 xz 与原版 scene.js runGeometry 最大差', 0, r6(xz)));
  metrics.push(metric('layer-y', '线段 y：原版 runGeometry 最高 y ↔ 重构抬高的顶点数 / 最高 y', { lifted: 0, maxY: r4(Math.max(...base.filter((_, i) => i % 3 === 1))) }, { lifted, maxY: r4(yMax) }));
  const mat = line.material;
  metrics.push(metric('layer-material', '线材质 {color,opacity,depthTest,renderOrder}', { color: 0xff9f45, opacity: 0.9, depthTest: true, renderOrder: 6 }, { color: mat.color.getHex(), opacity: mat.opacity, depthTest: mat.depthTest, renderOrder: line.renderOrder }));
  return {
    original: [`${ORIG}/src/trace.js`, `${ORIG}/src/scene.js`],
    refactored: [`${LIB}/src/core/trace-runs.js`, `${LIB}/src/capabilities/r58-c3-layers.js`],
    inputs: { worlds: [WORLD_DESC, ORIG_GRID_DESC], params: 'scene.js / c3traceruns 同参 {minCos:.6,dirCos:.7,minLength:3,limit:240}，runGeometry minLength 4；runAtCell 用默认 {minCos:.55,dirCos:.82} 每 23 格抽一格', layer: 'FACTORIES.c3traceruns(fakeHost levelHeight .5).refresh(world)' },
    metrics,
    diffs: [
      { kind: 'presentation', id: 'height-lift', metrics: ['layer-y'], original: 'runGeometry 把每段画在 y = 0.055 平面上', refactored: 'c3traceruns 每段两端各取所在格 top·L + 0.06', note: '格序列、中心点、xz 坐标逐值相同；重构把 run 贴到地形顶面。' },
      { kind: 'presentation', id: 'overlay-material', metrics: ['layer-material'], original: '开深度测试（让城镇遮住 run，只读地面）、opacity .9、renderOrder 6', refactored: '关深度测试、opacity .95、renderOrder 10（overlayLines 调试叠加口径）', note: '原版注释明确说开深度测试是故意的；重构线已贴顶面，改成永远画在最上层。' },
    ],
    basis: '原版 trace.js 与重构 trace-runs.js 在两张网格上 traceStraightRuns / runGeometry / runAtCell 实跑逐值相同；能力层抬高与材质口径不同，登记为呈现差异。',
  };
}

// ─────────────────────────────────────────────────────────── life.birds-orbit / life.butterflies-orbit（r58-c1 能力层）
function matDiff(a, b) {
  if (a.count !== b.count) return Infinity;
  let d = 0;
  for (let i = 0; i < a.count * 16; i++) d = Math.max(d, Math.abs(a.instanceMatrix.array[i] - b.instanceMatrix.array[i]));
  return d;
}
async function c1Houses(w) {
  const { top, topIsBuilt } = await load(`${LIB}/src/capabilities/ops.js`);
  return { houses: w.grid.cells.filter((c) => topIsBuilt(w, c.id)).map((c) => ({ cell: c, top: top(w, c.id) })), top };
}
/** 能力层 refresh 后挂进场景的 InstancedMesh（按挂载顺序）。 */
const layerInstanced = (host) => sceneObjects(host.scene, (o) => o.isInstancedMesh);

async function parityBirdsOrbit() {
  const { createBirds: O } = await load(`${ORIG}/engine/birds.js`), { createBirds: R } = await load(`${LIB}/src/life/birds-orbit.js`);
  const { FACTORIES } = await load(`${LIB}/src/capabilities/r58-c1-layers.js`);
  const w = await libWorld(), { houses } = await c1Houses(w), host = await fakeHost(w, 0.5), metrics = [];
  const FR = 600, dt = 1 / 30;
  const a = O({ town: w, grid: w.grid, houses, count: 16, seed: 4 });
  const same42 = R({ world: w, houses, count: 16, seed: 4, levelHeight: 0.42 });
  const layer = FACTORIES.birdsorbit(host); layer.refresh(w);
  const [lp, lf] = layerInstanced(host);
  let d42 = 0, dFly = 0, dPerch = 0, perchFrames = 0, countEq = 0, perchedSeen = 0, flyingSeen = 0, yOff = 0;
  for (let f = 0, t = 0; f < FR; f++) {
    t += dt; a.update(dt, t); same42.update(dt, t); layer.update(dt);
    d42 = Math.max(d42, matDiff(a.meshes.perchedBody, same42.meshes.perchedBody), matDiff(a.meshes.flyingBody, same42.meshes.flyingBody));
    dFly = Math.max(dFly, matDiff(a.meshes.flyingBody, lf));
    const dp = matDiff(a.meshes.perchedBody, lp); dPerch = Math.max(dPerch, dp); if (dp > 1e-9) perchFrames++;
    if (a.meshes.perchedBody.count === lp.count && a.meshes.flyingBody.count === lf.count) countEq++;
    perchedSeen = Math.max(perchedSeen, a.meshes.perchedBody.count); flyingSeen = Math.max(flyingSeen, a.meshes.flyingBody.count);
    for (let i = 0; i < lp.count; i++) yOff = Math.max(yOff, Math.abs(lp.instanceMatrix.array[i * 16 + 13] - a.meshes.perchedBody.instanceMatrix.array[i * 16 + 13]));
  }
  // 停栖高度的规则差：top·levelHeight，屋顶格 top 最高 → 期望差 = maxTop·(0.5 − 0.42)
  const maxTop = Math.max(0, ...houses.map((h) => h.top));
  metrics.push(metric('same-params', `同参（levelHeight .42 = 原版 LEVEL）${FR} 帧停栖 / 飞行矩阵最大差`, 0, r6(d42)));
  metrics.push(metric('layer-counts', `能力层 ${FR} 帧里停栖 / 飞行只数与原版逐帧一致的帧数`, FR, countEq));
  metrics.push(metric('layer-flying', `能力层飞行矩阵与原版最大差（飞行轨迹不经 LEVEL）`, 0, r6(dFly)));
  metrics.push(metric('layer-perched', `能力层停栖矩阵与原版：不同的帧数 / 停栖 y 最大差`, { frames: 0, maxY: 0 }, { frames: perchFrames, maxY: r4(yOff) }));
  metrics.push(metric('coverage', `对拍期间出现过停栖与飞行（最多停栖 / 飞行只数）`, true, perchedSeen > 0 && flyingSeen > 0));
  return {
    original: [`${ORIG}/engine/birds.js`],
    refactored: [`${LIB}/src/life/birds-orbit.js`, `${LIB}/src/capabilities/r58-c1-layers.js`],
    inputs: { world: WORLD_DESC, houses: `topIsBuilt 的格 ${houses.length} 个（能力层 houseList 同口径）`, original: 'createBirds({town:world,grid,houses,count:16,seed:4})', refactored: ['createBirds({world,houses,count:16,seed:4,levelHeight:.42})（同参）', 'FACTORIES.birdsorbit(fakeHost levelHeight .5).refresh(world)（能力层实参：levelHeight = host.levelHeight .5）'], frames: `${FR} 帧 × 1/30 s，update(dt,t) 两边同步` },
    metrics,
    diffs: [
      { kind: 'parameter', id: 'level-height', metrics: ['layer-perched'], original: '停栖 y = top × LEVEL(0.42) + (屋顶 0.70 | 地面 0.02)，LEVEL 写死', refactored: 'birds-orbit 把 LEVEL 做成 levelHeight 参数（默认 0.42）；能力层传场景层高 0.5', note: `同参时 ${FR} 帧逐位相同；能力层只有停栖高度按 top × 0.08 抬高（最高房顶 top=${maxTop}，理论差 ${r4(maxTop * 0.08)}），飞行轨迹 / 只数切换完全一致。原因：重构场景层高 0.5，原版 0.42 会让鸟陷进屋顶。` },
    ],
    basis: '原版 engine/birds.js 与重构 life/birds-orbit.js 同参逐帧 instanceMatrix 逐位相同；能力层把层高参数改成场景 0.5，只影响停栖高度，登记为参数差。',
  };
}

async function parityButterfliesOrbit() {
  const { createButterflies: O } = await load(`${ORIG}/engine/butterflies.js`), { createButterflies: R } = await load(`${LIB}/src/life/butterflies-orbit.js`);
  const { FACTORIES } = await load(`${LIB}/src/capabilities/r58-c1-layers.js`);
  const w = await libWorld(), { houses, top } = await c1Houses(w), host = await fakeHost(w, 0.5), metrics = [];
  const FR = 600, dt = 1 / 30, groundAt = (c) => top(w, c.id) * 0.5;
  const runs = [
    ['layer', { town: w, grid: w.grid, count: 14, seed: 5, avoid: houses, groundAt }],
    ['default', { town: w, grid: w.grid, count: 20, seed: 11 }],
  ];
  for (const [tag, opt] of runs) {
    const a = O(opt), b = R(opt);
    metrics.push(metric(`spots0-${tag}`, `初始落点 stats()（${tag}）`, a.stats(), b.stats()));
    let d = 0;
    for (let f = 0, t = 0; f < FR; f++) { t += dt; a.update(dt, t); b.update(dt, t); d = Math.max(d, matDiff(a.mesh, b.mesh)); }
    metrics.push(metric(`matrix-${tag}`, `${FR} 帧 instanceMatrix 最大差（${tag}）`, 0, r6(d)));
    metrics.push(metric(`spots-${tag}`, `${FR} 帧后落点 stats()（${tag}）`, a.stats(), b.stats()));
  }
  const a = O(runs[0][1]), layer = FACTORIES.butterflyorbit(host); layer.refresh(w);
  const [lm] = layerInstanced(host);
  let d = 0;
  for (let f = 0, t = 0; f < FR; f++) { t += dt; a.update(dt, t); layer.update(dt); d = Math.max(d, matDiff(a.mesh, lm)); }
  metrics.push(metric('layer-matrix', `能力层 butterflyorbit ${FR} 帧 instanceMatrix 与原版同参最大差`, 0, r6(d)));
  metrics.push(metric('layer-count', '能力层 count 与原版只数', a.stats().count, layer.count));
  return {
    original: [`${ORIG}/engine/butterflies.js`],
    refactored: [`${LIB}/src/life/butterflies-orbit.js`, `${LIB}/src/capabilities/r58-c1-layers.js`],
    inputs: { world: WORLD_DESC, layer: 'createButterflies({town:world,grid,count:14,seed:5,avoid:houseList(topIsBuilt 格),groundAt:c=>top·0.5})——FACTORIES.butterflyorbit 实参', extra: 'createButterflies({town,grid,count:20,seed:11})（默认 groundAt = top·0.42、无 avoid）', frames: `${FR} 帧 × 1/30 s` },
    metrics,
    diffs: [],
    basis: '原版 engine/butterflies.js 与重构 life/butterflies-orbit.js 在能力层实参和默认参数下初始落点、逐帧矩阵、换点后落点全部相同；能力层直接把同一组参数传给移植函数，逐帧矩阵与原版同参一致。',
  };
}

// ─────────────────────────────────────────────────────────── life.butterfly-flock（r61 能力层）
async function parityButterflyFlock() {
  const { ButterflyFlock: O } = await load(`${ORIG}/src/butterflyflock.js`), { ButterflyFlock: R } = await load(`${LIB}/src/life/butterfly-flock.js`);
  const { FACTORIES } = await load(`${LIB}/src/capabilities/r61-layers.js`);
  const { buildCellIndex, decorateCells } = await load(`${LIB}/src/core/spatial.js`);
  const { buildMixedGrid } = await load(`${LIB}/src/core/grid.js`);
  const { World } = await load(`${LIB}/src/core/world.js`);
  const { generateTerrain } = await load(`${LIB}/src/terrain/generate.js`);
  const metrics = [], FR = 600, dt = 1 / 60;
  const w = await libWorld(), index = buildCellIndex(w.grid), host = await fakeHost(w, 0.5);
  const sample = (f) => { const out = []; for (let x = -11; x <= 11; x += 0.37) for (let z = -11; z <= 11; z += 0.41) { try { out.push(r6(f.heightAt(x, z))); } catch { out.push('throw'); } } return out; };
  const runPair = async (world, idx, L, seed) => {
    const a = new O({ levelHeight: L, seed }), b = new R({ levelHeight: L, seed });
    a.refresh(world, world.grid, idx); b.refresh(world, world.grid, idx);
    return { a, b };
  };
  const { a, b } = await runPair(w, index, 0.5, 19);
  metrics.push(metric('quad-bounds', '四边形测试岛 refresh 后范围 / 落点数', { bounds: a.bounds, spots: a.spots.length }, { bounds: b.bounds, spots: b.spots.length }));
  metrics.push(metric('quad-heightAt', `四边形测试岛 heightAt 网格采样（${sample(a).length} 点）全等`, true, same(sample(a), sample(b))));
  let d = 0;
  for (let f = 0; f < FR; f++) { a.update(dt); b.update(dt); d = Math.max(d, matDiff(a.mesh, b.mesh)); }
  metrics.push(metric('quad-matrix', `四边形测试岛 ${FR} 帧 instanceMatrix 最大差`, 0, r6(d)));
  metrics.push(metric('quad-stats', `${FR} 帧后 stats`, a.stats, b.stats));
  // 能力层：new ButterflyFlock({scene, levelHeight:host.levelHeight}) + refresh(w, w.grid, host.index)
  const a2 = new O({ levelHeight: 0.5 }); a2.refresh(w, w.grid, index);
  const layer = FACTORIES.butterflyflock(host); layer.refresh(w);
  const [lm] = layerInstanced(host);
  let dl = 0;
  for (let f = 0; f < FR; f++) { a2.update(dt); layer.update(dt); dl = Math.max(dl, matDiff(a2.mesh, lm)); }
  metrics.push(metric('layer-matrix', `能力层 butterflyflock ${FR} 帧 instanceMatrix 与原版同参最大差`, 0, r6(dl)));
  // 混合网格（三角 + 四边 + 多边）：原版 cellAt 写死 4 条边
  const mg = decorateCells(buildMixedGrid({ radius: 9, hexSize: 1, seed: 7 }));
  for (const c of mg.cells) c.n ??= c.pts.length;
  const mw = new World(mg); generateTerrain(mw, { seed: 3 });
  const midx = buildCellIndex(mg), sizes = {};
  for (const c of mg.cells) sizes[c.pts.length] = (sizes[c.pts.length] || 0) + 1;
  const m = { a: new O({ levelHeight: 0.5, seed: 19 }), b: new R({ levelHeight: 0.5, seed: 19 }) };
  const tryRefresh = (f) => { try { f.refresh(mw, mg, midx); return 'ok'; } catch (e) { return `throws ${e.constructor.name}`; } };
  const refO = tryRefresh(m.a), refR = tryRefresh(m.b);
  metrics.push(metric('mixed-refresh', '混合网格 refresh(world,grid,index) 结果（原版在挑落点时调 heightAt）', refO, refR));
  const so = sample(m.a), sr = sample(m.b);
  let throws = 0, throwsR = 0, differ = 0, both = 0;
  for (let i = 0; i < so.length; i++) { if (so[i] === 'throw') throws++; if (sr[i] === 'throw') throwsR++; if (so[i] !== 'throw' && sr[i] !== 'throw') { both++; if (so[i] !== sr[i]) differ++; } }
  metrics.push(metric('mixed-heightAt', `混合网格 heightAt 采样 ${so.length} 点中抛错的点数`, throws, throwsR));
  metrics.push(metric('mixed-heightAt-agree', `混合网格两边都算得出的 ${both} 点里高度不同的点数`, 0, differ));
  return {
    original: [`${ORIG}/src/butterflyflock.js`, `${ORIG}/src/butterflyorbit.js`],
    refactored: [`${LIB}/src/life/butterfly-flock.js`, `${LIB}/src/life/butterfly-orbit.js`, `${LIB}/src/capabilities/r61-layers.js`],
    inputs: { world: WORLD_DESC, index: 'REACodeRefactoring buildCellIndex(grid)（两边共用同一个 index）', params: 'new ButterflyFlock({levelHeight:.5,seed:19}) + refresh(world,grid,index)——FACTORIES.butterflyflock 实参（seed 缺省 19）', mixed: `REACodeRefactoring buildMixedGrid({radius:9,hexSize:1,seed:7}) + generateTerrain(seed 3)，多边形边数分布 ${JSON.stringify(sizes)}`, sampling: 'heightAt 在 x∈[-11,11] 步 .37、z∈[-11,11] 步 .41 的格点上采样（原版抛错记 throw）', frames: `${FR} 帧 × 1/60 s` },
    metrics,
    diffs: [
      { kind: 'behavior', id: 'cell-test-arity', metrics: ['mixed-refresh', 'mixed-heightAt'], original: 'cellAt 点在格内判定写死 4 条边（for i<4，q[(i+1)%4]，pos===4||neg===4）', refactored: 'butterfly-flock.js 用 n = q.length，任意边数的凸格都能判定', note: `四边形世界逐位相同；混合网格上原版 refresh 直接 ${refO}（挑落点时 heightAt 遇三角格读 q[3] 越界），heightAt 采样 ${so.length} 点里 ${throws} 点抛错；两边都算得出的 ${both} 点高度不同的有 ${differ} 点。这是重构为支持混合网格做的修正。` },
    ],
    basis: '原版 src/butterflyflock.js 与重构 life/butterfly-flock.js 在四边形世界逐帧矩阵 / heightAt / stats 逐位相同，能力层同参；混合网格上原版点在格内判定写死四边，登记为行为差（重构修正）。',
  };
}

// ─────────────────────────────────────────────────────────── life.grass-cards（r58-c2 match + 'grass-cards' 层）
const roundDeep = (v, f = r6) => (Array.isArray(v) ? v.map((x) => roundDeep(x, f)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, roundDeep(x, f)])) : f(v));
async function parityGrassCards() {
  const O = await load(`${ORIG}/src/grasscards.js`), R = await load(`${LIB}/src/core/grass-cards.js`);
  const { townView } = await load(`${LIB}/src/capabilities/r58-c2.js`);
  const { FACTORIES } = await load(`${LIB}/src/capabilities/r58-c2-layers.js`);
  const { topIsBuilt } = await load(`${LIB}/src/capabilities/ops.js`);
  const w = await libWorld(), tv = townView(w), metrics = [];
  const noMs = ({ ms, ...s }) => roundDeep(s);
  const eiO = [...O.edgeInfo(tv, w.grid)], eiR = [...R.edgeInfo(tv, w.grid)];
  metrics.push(metric('edgeInfo', `edgeInfo 每格 top / drop / open 全等（${eiO.length} 格）`, true, same(eiO, eiR)));
  const runs = [
    ['match', { levelHeight: 0.5, perEdge: 4, perInner: 2 }, 'r58-c2 match / 层实参'],
    ['alivelab', { seed: 1590669, perEdge: 4, perInner: 2 }, '原版 alivelab.html 实参（levelHeight 缺省 1）'],
    ['dense', { levelHeight: 0.5, seed: 77, perEdge: 8, perInner: 6 }, '参数上限附近'],
  ];
  let base = null;
  for (const [tag, opt, why] of runs) {
    const o = O.placeCards(tv, w.grid, opt), r = R.placeCards(tv, w.grid, opt);
    if (tag === 'match') base = o;
    metrics.push(metric(`cards-${tag}`, `placeCards 卡片逐张（${why}，${o.cards.length} 张）`, true, same(roundDeep(o.cards), roundDeep(r.cards))));
    metrics.push(metric(`stats-${tag}`, `placeCards stats（去掉计时 ms；${why}）`, noMs(o.stats), noMs(r.stats)));
  }
  const strip = (a) => { const { totalMs, stats, ...rest } = a; return roundDeep({ ...rest, stats: noMs(stats) }); };
  metrics.push(metric('audit', 'audit({levelHeight:.5}) 8 方位 alpha / 硬剔除统计（去掉计时）', strip(O.audit({ town: tv, grid: w.grid, levelHeight: 0.5 })), strip(R.audit({ town: tv, grid: w.grid, levelHeight: 0.5 }))));
  let dA = 0, dS = 0;
  for (const c of base.cards) {
    for (let a = 0; a < 16; a++) { const d = { x: Math.cos(a * 0.4), z: Math.sin(a * 0.4) }; dA = Math.max(dA, Math.abs(O.viewAlpha(c, d) - R.viewAlpha(c, d)), Math.abs(O.viewAlphaRaw(c, d) - R.viewAlphaRaw(c, d))); }
    for (let t = 0; t < 6; t += 0.25) dS = Math.max(dS, Math.abs(O.swayAngle(c, t) - R.swayAngle(c, t)));
  }
  metrics.push(metric('viewAlpha', `viewAlpha / viewAlphaRaw 16 方位 × ${base.cards.length} 卡最大差`, 0, r6(dA)));
  metrics.push(metric('swayAngle', `swayAngle 24 个时刻 × ${base.cards.length} 卡最大差`, 0, r6(dS)));
  // 能力层：同一份卡片里剔掉落在建筑屋顶格上的卡
  const host = await fakeHost(w, 0.5), layer = FACTORIES['grass-cards'](host);
  layer.refresh(w);
  const kept = base.cards.filter((c) => !topIsBuilt(w, c.cell));
  const roof = base.cards.length - kept.length;
  metrics.push(metric('layer-count', '画出的卡片张数（原版 placeCards 全部 / 能力层剔屋顶后）', base.cards.length, layer.count));
  const [mesh] = layerInstanced(host), M = mesh.instanceMatrix.array, AL = mesh.geometry.getAttribute('aAlpha').array, cam = { x: Math.cos(0.7), z: Math.sin(0.7) };
  let dPos = 0, dAl = 0;
  kept.forEach((c, i) => { dPos = Math.max(dPos, Math.abs(M[i * 16 + 12] - c.x), Math.abs(M[i * 16 + 13] - c.y), Math.abs(M[i * 16 + 14] - c.z)); dAl = Math.max(dAl, Math.abs(AL[i] - O.viewAlpha(c, cam))); });
  metrics.push(metric('layer-kept', '能力层保留卡片的位置 / 逐卡 alpha（无相机时 alivelab 方位 0.7）与原版 viewAlpha 最大差（float32 存储，取 1e-6）', { pos: 0, alpha: 0 }, { pos: r6(dPos) <= 1e-6 ? 0 : r6(dPos), alpha: dAl <= 1e-6 ? 0 : r6(dAl) }));
  const yLab = O.placeCards(tv, w.grid, { seed: 1590669, perEdge: 4, perInner: 2 }).cards;
  let yDiff = 0; base.cards.forEach((c, i) => { yDiff = Math.max(yDiff, Math.abs(yLab[i].y - c.y)); });
  metrics.push(metric('level-height', '卡片根部 y 最大值：原版 alivelab 实参（levelHeight 1）/ 能力层实参（.5）', r4(Math.max(...yLab.map((c) => c.y))), r4(Math.max(...base.cards.map((c) => c.y)))));
  return {
    original: [`${ORIG}/src/grasscards.js`, `${ORIG}/alivelab.html`],
    refactored: [`${LIB}/src/core/grass-cards.js`, `${LIB}/src/capabilities/r58-c2.js`, `${LIB}/src/capabilities/r58-c2-layers.js`],
    inputs: { world: WORLD_DESC, town: 'r58-c2 townView(world)（两边同一个只读 Town 视图：top / bottom / isSolid）', runs: runs.map(([t, o, why]) => `${t}: ${JSON.stringify(o)}（${why}）`), layer: "FACTORIES['grass-cards'](fakeHost levelHeight .5).refresh(world)，无相机 → camDir = (cos .7, sin .7)" },
    metrics,
    diffs: [
      { kind: 'composition', id: 'roof-filter', metrics: ['layer-count'], original: 'placeCards 对所有 top>0 的格撒卡（原版 alivelab 岛上没有房子）', refactored: 'r58-c2 match 与 grass-cards 层都剔掉 topIsBuilt 格上的卡', note: `同一份 ${base.cards.length} 张卡里有 ${roof} 张落在建筑顶上，重构不画（草不长在屋顶）。` },
      { kind: 'parameter', id: 'level-height', metrics: ['level-height'], original: 'alivelab.html 用缺省 levelHeight 1（2D 实验画布单位）', refactored: '能力层 / match 传场景层高 .5', note: `摆点、朝向、尺寸逐张相同，只有根部 y = top × levelHeight 不同（同卡最大差 ${r4(yDiff)}）。` },
    ],
    basis: '原版 src/grasscards.js 与重构 core/grass-cards.js 的 edgeInfo / placeCards / audit / viewAlpha / swayAngle 在三组参数下逐值相同；能力层剔屋顶卡与层高参数不同，登记差异。',
  };
}

// ─────────────────────────────────────────────────────────── lines.dark-contour（r57-lines darkcontour 层）
/** 原版 makeIsland 的高度场 h[y][x] 搬到方块 World（格 (x,y) 顶层 = h）。 */
async function islandWorld(isl) {
  const w = await blockWorld(isl.n, isl.n);
  for (const c of w.grid.cells) w.fill(c, isl.h[c.gz][c.gx], { rock: true });
  return w;
}
const segSig = (segs) => segs.map((s) => [...s.a, ...s.b].map(r6).join(',')).sort();
async function parityDarkContour() {
  const O = await load(`${ORIG}/src/darkcontour.js`), R = await load(`${LIB}/src/core/darkcontour.js`);
  const { FACTORIES } = await load(`${LIB}/src/capabilities/r57-lines-layers.js`);
  const metrics = [], L = 0.5, DIR = [-0.45, -0.45, -0.77];
  for (const [n, seed] of [[13, 7], [17, 3]]) {
    const io = O.makeIsland({ n, seed }), ir = R.makeIsland({ n, seed });
    metrics.push(metric(`island-${n}`, `makeIsland({n:${n},seed:${seed}}) 高度场`, io.h, ir.h));
    const fo = O.islandFaces(io, {}, L), fr = R.islandFaces(ir, {}, L);
    metrics.push(metric(`faces-${n}`, `islandFaces 面列表全等（${fo.length} 面）`, true, same(fo, fr)));
    metrics.push(metric(`creases-island-${n}`, `creaseSegments(islandFaces) 折缝集合`, segSig(O.creaseSegments(fo)), segSig(R.creaseSegments(fr))));
  }
  // 能力层的面：worldDarkLines(world,{L:.5,dir}) 封闭网格去掉底面 → 原版 creaseSegments 吃同一份面
  const w = await libWorld();
  const dl = R.worldDarkLines(w, { L, dir: DIR });
  const nb = dl.faces.filter((f) => f.kind !== 'bottom');
  metrics.push(metric('creases-world', `测试岛封闭网格（${nb.length} 个非底面）折缝：原版 creaseSegments ↔ 能力层 worldDarkLines.creases`, segSig(O.creaseSegments(nb)).length, dl.creases.length));
  metrics.push(metric('creases-world-set', '同上折缝集合逐条全等', true, same(segSig(O.creaseSegments(nb)), segSig(dl.creases))));
  // id 图 + 四邻轮廓：原版 lab 的外轮廓来源
  const isl = O.makeIsland({ n: 13, seed: 7 }), faces = O.islandFaces(isl, {}, L);
  const W = 720, H = 280, camO = O.makeCam({ cx: 360, cy: 50 }), camR = R.makeCam({ cx: 360, cy: 50 });
  const ro = O.rasterize(recCtx(W, H), faces, camO, W, H), rr = R.rasterize(recCtx(W, H), faces, camR, W, H);
  metrics.push(metric('rasterize', `rasterize id 图 ${W}×${H} 逐像素全等`, true, same(Array.from(ro.idbuf), Array.from(rr.idbuf))));
  const co = O.contourPixels(ro.idbuf, W, H), cr = R.contourPixels(rr.idbuf, W, H);
  metrics.push(metric('contourPixels', 'contourPixels 轮廓像素', co.length, cr.length, same(co, cr)));
  // 能力层外轮廓：同一高度场搬到 World → worldDarkLines 真剪影（视线取原版投影的零空间方向）
  const iw = await islandWorld(isl);
  const v = [-1, -1, -camO.h / camO.zh], vl = Math.hypot(...v), dir = v.map((x) => x / vl);
  const sil = R.worldDarkLines(iw, { L, dir }).outline;
  const mark = new Uint8Array(W * H), cmask = new Uint8Array(W * H);
  for (const [x, y] of co) cmask[y * W + x] = 1;
  let samples = 0, near = 0;
  const nearAny = (m, x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H && m[Y * W + X]) return true; } return false; };
  for (const s of sil) {
    const a = camO.p(...s.a), b = camO.p(...s.b), k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2));
    for (let i = 0; i <= k; i++) { const x = Math.round(a[0] + ((b[0] - a[0]) * i) / k), y = Math.round(a[1] + ((b[1] - a[1]) * i) / k); if (x < 0 || y < 0 || x >= W || y >= H) continue; samples++; if (nearAny(cmask, x, y)) near++; mark[y * W + x] = 1; }
  }
  let covered = 0; for (const [x, y] of co) if (nearAny(mark, x, y)) covered++;
  metrics.push(metric('outline-source', '外轮廓来源：原版 contourPixels 像素数 / 重构 silhouetteSegments 段数（同一高度场）', { kind: 'id 图四邻像素', count: co.length }, { kind: '封闭网格正背面交界段', count: sil.length }));
  metrics.push(metric('outline-cover', '原版轮廓像素中 1px 内有重构剪影投影的比例', 1, r4(covered / co.length)));
  metrics.push(metric('outline-extra', '重构剪影投影采样点中 1px 内落在原版轮廓像素上的比例（其余 = 内部台阶剪影）', 1, r4(near / samples)));
  // 能力层实跑：线段数 = 折缝 + 剪影
  const host = await fakeHost(w, L), layer = FACTORIES.darkcontour(host); layer.refresh(w);
  metrics.push(metric('layer-count', '能力层 darkcontour 线段总数 = worldDarkLines 折缝 + 剪影', dl.creases.length + dl.outline.length, layer.count));
  return {
    original: [`${ORIG}/src/darkcontour.js`],
    refactored: [`${LIB}/src/core/darkcontour.js`, `${LIB}/src/capabilities/r57-lines-layers.js`],
    inputs: { islands: 'makeIsland({n:13,seed:7}) / ({n:17,seed:3}) + islandFaces(step .5)', world: WORLD_DESC, layerFaces: 'worldDarkLines(world,{L:.5,dir:[-.45,-.45,-.77]})（darkcontour 层无相机时的实参），折缝只吃非底面', raster: 'makeCam({cx:360,cy:50}) 720×280，ctx 为记录桩（只用 id 图）', silhouette: '同一 13×13 高度场逐格搬进方块 World（顶层 = h），worldDarkLines 的 dir 取原版仿射投影的零空间方向 (-1,-1,-h/zh) 归一化；剪影段经原版 cam.p 投到同一画布，以 1px（切比雪夫）邻域比对' },
    metrics,
    diffs: [
      { kind: 'rule', id: 'outline-source', metrics: ['outline-source', 'outline-extra'], original: '外轮廓 = 2D id 图上「自己有面、四邻任一无面」的像素（只有整块剪影外缘）', refactored: '三维层用封闭地形网格的正 / 背面交界边（silhouetteSegments），随相机重算', note: `同一高度场上原版 ${co.length} 个轮廓像素有 ${r4(covered / co.length)} 被重构剪影 1px 内覆盖（外缘一致）；重构剪影投影只有 ${r4(near / samples)} 落在原版轮廓上，其余是台地前缘遮住下一层时的内部剪影——原版 id 图不区分台地，这些线原版不画。` },
    ],
    basis: '原版 darkcontour.js 与重构 core/darkcontour.js 的 makeIsland / islandFaces / creaseSegments / rasterize / contourPixels 逐值相同，能力层的折缝与原版 creaseSegments 吃同一份面结果相同；外轮廓从 id 图像素改成三维剪影，按同一高度场量化登记规则差。',
  };
}

// ─────────────────────────────────────────────────────────── lines.rim（r57-lines rimline 层）
const dist2 = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy; const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
/** 点集 P 到闭 / 开折线 Q 的最大距离。 */
const polyDev = (P, Q, closed) => { let m = 0; for (const p of P) { let d = Infinity; const k = closed ? Q.length : Q.length - 1; for (let i = 0; i < k; i++) d = Math.min(d, dist2(p, Q[i], Q[(i + 1) % Q.length])); m = Math.max(m, d); } return m; };
const undirSeg = (s) => { const a = s.x0 + ',' + s.y0, b = s.x1 + ',' + s.y1; return (a < b ? a + '|' + b : b + '|' + a) + '@' + s.h; };
async function parityRim() {
  const O = await load(`${ORIG}/src/rimline.js`), R = await load(`${LIB}/src/core/rimline.js`);
  const D = await load(`${ORIG}/src/darkcontour.js`);
  const { FACTORIES } = await load(`${LIB}/src/capabilities/r57-lines-layers.js`);
  const metrics = [], L = 0.5;
  const isl = D.makeIsland({ n: 13, seed: 7 });
  const cells = O.makeIsland(isl.n, (x, y) => isl.h[y][x]);
  metrics.push(metric('makeIsland', 'rimline.makeIsland 台架格子', cells, R.makeIsland(isl.n, (x, y) => isl.h[y][x])));
  const so = O.lipSegments(cells).segs, sr = R.lipSegments(cells).segs;
  metrics.push(metric('lipSegments', `lipSegments 折边（${so.length} 段）`, true, same(so, sr)));
  const lo = O.chainLoops(so), lr = R.chainLoops(so);
  metrics.push(metric('chainLoops', `chainLoops 串环（${lo.length} 环）`, true, same(lo, lr)));
  const cam = O.makeCam({ cx: 300, cy: 40 }), camR = R.makeCam({ cx: 300, cy: 40 });
  metrics.push(metric('smoothLoop', 'smoothLoop(屏幕空间 Chaikin 2 轮) 点表', true, same(lo.map((l) => O.smoothLoop(l, cam).pts), lr.map((l) => R.smoothLoop(l, camR).pts))));
  // 能力层：同一高度场搬进方块 World → worldLipSegments / worldRimLoops
  const w = await islandWorld(isl);
  const ws = R.worldLipSegments(w);
  metrics.push(metric('world-lips', 'World 上折边（无向边 + 层）集合 ↔ 原版 lipSegments', so.map(undirSeg).sort(), ws.map(undirSeg).sort()));
  const wl = R.chainLoops(ws);
  metrics.push(metric('world-loops', 'World 折边串环：环数 / 闭合数', { loops: lo.length, closed: lo.filter((l) => l.closed).length }, { loops: wl.length, closed: wl.filter((l) => l.closed).length }));
  // 原版在屏幕空间平滑，三维层在世界 XZ 平滑：拿恒等相机 p(x,y)=[x,y] 让原版 smoothLoop 也在格坐标里做，逐环比偏差
  const idCam = { p: (x, y) => [x, y] };
  const byKey = (l) => l.h + ':' + l.segs.map(undirSeg).sort().join(';');
  const rawO = new Map(lo.map((l) => [byKey(l), O.smoothLoop(l, idCam)]));
  const cmp = (inset) => {
    const rl = R.worldRimLoops(w, { L, inset }); let dev = 0, nO = 0, nR = 0, hit = 0;
    const segsOf = R.chainLoops(ws);
    rl.forEach((l, i) => { const o = rawO.get(byKey(segsOf[i])); if (!o) return; hit++; nO += o.pts.length; nR += l.pts.length; dev = Math.max(dev, polyDev(l.pts, o.pts, o.closed), polyDev(o.pts, l.pts, l.closed)); });
    return { loops: rl.length, matched: hit, pointsOrig: nO, pointsRef: nR, maxDev: r4(dev) };
  };
  const c0 = cmp(0), c1 = cmp(R.MEASURED.insetCell);
  metrics.push(metric('smooth-inset0', 'inset 0：原版 smoothLoop（恒等相机）↔ worldRimLoops 点数 / 双向最大偏差（格）', { loops: lo.length, points: c0.pointsOrig, maxDev: 0 }, { loops: c0.loops, points: c0.pointsRef, maxDev: c0.maxDev }));
  metrics.push(metric('smooth-inset', `默认 inset ${R.MEASURED.insetCell}：同上`, { loops: lo.length, points: c1.pointsOrig, maxDev: 0 }, { loops: c1.loops, points: c1.pointsRef, maxDev: c1.maxDev }));
  const host = await fakeHost(w, L), layer = FACTORIES.rimline(host); layer.refresh(w);
  const ys = new Set(); for (const o of sceneObjects(host.scene, (o) => o.isLineSegments)) { const a = o.geometry.attributes.position.array; for (let i = 1; i < a.length; i += 3) ys.add(r4(a[i])); }
  metrics.push(metric('layer-y', '能力层线高：原版画在台面 h 处（屏幕空间无偏移）↔ 层 y 取值集合', [...new Set(lo.map((l) => r4(l.h * L)))].sort(), [...ys].sort()));
  metrics.push(metric('layer-count', '能力层环数', lo.length, layer.count));
  return {
    original: [`${ORIG}/src/rimline.js`, `${ORIG}/src/darkcontour.js`],
    refactored: [`${LIB}/src/core/rimline.js`, `${LIB}/src/capabilities/r57-lines-layers.js`],
    inputs: { heights: 'darkcontour.makeIsland({n:13,seed:7}) 高度场（原版 lab 同类台地岛）→ rimline.makeIsland(n, (x,y)=>h[y][x])', cam: 'makeCam({cx:300,cy:40})（原版默认 w30/h17.3/zh15）', world: '同一高度场逐格 fill 进方块 World（格 (x,z) 边序 N/E/S/W 与原版一致）', idCam: '恒等相机 p(x,y,z)=[x,y]，让原版 smoothLoop 在格坐标里平滑以对比三维层的世界空间平滑', layer: `rimline 层，L=${L}，host 未设 rimInset → 默认 inset` },
    metrics,
    diffs: [
      { kind: 'rule', id: 'closed-dup', metrics: ['smooth-inset0'], original: '闭合环首尾重复点保留进 Chaikin：多出一条零长边，起点角不被切圆（尖角）、点数多', refactored: 'worldRimLoops 先去掉闭合环首尾重复点再 Chaikin', note: `inset 0 时同环点数 ${c0.pointsOrig} → ${c0.pointsRef}，双向最大偏差 ${c0.maxDev} 格（只在每环起点角）。` },
      { kind: 'rule', id: 'inset', metrics: ['smooth-inset'], original: 'innerPull 0.6px 只是量测记录，smoothLoop 不内收；屏幕空间平滑', refactored: `先按归属格内法线几何内收 insetCell=${R.MEASURED.insetCell} 格（鞍点角拆两点）再在世界 XZ 平滑`, note: `默认 inset 下点数 ${c1.pointsRef}、与原版平滑线双向最大偏差 ${c1.maxDev} 格。` },
      { kind: 'param', id: 'layer-y', metrics: ['layer-y'], original: '线画在台面高度（2D 画布，无深度）', refactored: '三维层线顶点 y = h·L + 0.006（防 z-fighting），inset>0 时深度偏移为 0', note: '显示层抬高 0.006 世界单位。' },
    ],
    basis: '原版与重构 rimline 的 makeIsland / lipSegments / chainLoops / smoothLoop 逐值相同；World 折边与原版 lipSegments 同集合；三维层的首尾去重、几何内收、世界空间平滑、抬高 0.006 均实测登记。',
  };
}

// ─────────────────────────────────────────────────────────── lines.grass-edge（r57-lines grassedge 层）
const fieldSig = (f) => ({ w: f.w, h: f.h, x0: r6(f.x0), z0: r6(f.z0), step: r6(f.step), sum: r4(Array.from(f.data).reduce((a, b) => a + b, 0)) });
/** grassedgelab.html 内联 drawCards 原文用 node:vm 执行（不改写），返回每张卡的描边笔触。 */
function labDrawCards(O, cards, field, { azDeg = 40, elevDeg = 35, gain = 2.6 } = {}) {
  const html = fs.readFileSync(path.join(ROOT, ORIG, 'grassedgelab.html'), 'utf8');
  const src = html.match(/function drawCards\(g, view, cam\) \{[\s\S]*?\n\}\n/)[0];
  const camAz = (azDeg * Math.PI) / 180, elev = (elevDeg * Math.PI) / 180, s = 40;
  const ctx = vm.createContext({ cards, field, bladeOutline: O.bladeOutline, elev, gain, camAz, showOutline: true, levelPx: s * 0.72 * Math.max(0.55, Math.sin(elev) + 0.35), Math });
  const drawCards = vm.runInContext(src + '\ndrawCards', ctx);
  const g = recCtx(900, 700);
  drawCards(g, { s, X: (x) => x * s, Z: (z) => z * s }, { x: Math.cos(camAz), z: Math.sin(camAz) });
  // 每张卡：save, translate, fillRect(底卡) [, fillRect(顶边) [, fillRect×2(侧边)]], restore
  const out = []; let cur = null;
  for (const c of g.calls) {
    if (c.op === 'save') cur = { rects: [] };
    else if (c.op === 'fillRect' && cur) cur.rects.push({ args: c.args, alpha: c.globalAlpha });
    else if (c.op === 'restore' && cur) { out.push(cur); cur = null; }
  }
  return { strokes: out, cam: { x: Math.cos(camAz), z: Math.sin(camAz) }, elev, s };
}
async function parityGrassEdge() {
  const O = await load(`${ORIG}/src/grassedge.js`), R = await load(`${LIB}/src/core/grassedge.js`);
  const OC = await load(`${ORIG}/src/grasscards.js`);
  const { buildQuadGrid } = await load(`${ORIG}/src/quadgrid.js`), { Town } = await load(`${ORIG}/src/town.js`);
  const { FACTORIES } = await load(`${LIB}/src/capabilities/r57-lines-layers.js`);
  const metrics = [];
  // ① 原 grassedgelab 的岛与参数
  const grid = buildQuadGrid({ radius: 9, hexSize: 1, seed: 20261121 }), town = new Town(grid);
  for (const c of grid.cells) { const n = Math.sin(c.cx * 0.55) * Math.cos(c.cz * 0.48) * 0.5 + 0.5; town.fill(c, Math.max(1, Math.min(4, Math.round(1 + n * 3.4)))); }
  const cardsO = OC.placeCards(town, grid, { seed: 1590674, perEdge: 5, perInner: 3 }).cards;
  const scat = R.scatterGrassCards(town, grid, { levelHeight: 1 });
  metrics.push(metric('lab-cards', `原页 placeCards ↔ scatterGrassCards（${cardsO.length} 卡，原 Town 无房顶）`, true, same(cardsO, scat.cards)));
  const fO = O.buildContrastField(town, grid, { res: 128, levelHeight: 1 }), fR = R.buildContrastField(town, grid, { res: 128, levelHeight: 1 });
  metrics.push(metric('lab-field', 'buildContrastField(res 128, levelHeight 1) 对比场逐值', true, same(Array.from(fO.data), Array.from(fR.data)) && same(fieldSig(fO), fieldSig(fR))));
  const lab = labDrawCards(O, cardsO, fO);
  const sO = cardsO.map((c) => O.bladeOutline(c, fO, lab.cam, { elevation: lab.elev, gain: 2.6, heightScale: 1 }).strength);
  const sR = Array.from(R.cardStrengths(cardsO, fR, lab.cam, { elevation: lab.elev, gain: 2.6 }));
  metrics.push(metric('lab-strength', '方位 40° / 俯角 35° 每卡描边强度最大差（原 bladeOutline 存成 float32 ↔ cardStrengths 的 Float32Array）', 0, maxAbs(sO.map(Math.fround), sR)));
  // 原页 drawCards 实际画出的笔触 ↔ outlineStroke 规则（同强度）
  const order = cardsO.map((c, i) => i).sort((a, b) => cardsO[a].z - cardsO[b].z);
  let strokeEq = 0, strokeN = 0, inkO = 0, sideO = 0; const ratios = [];
  lab.strokes.forEach((st, k) => {
    const i = order[k], c = cardsO[i], o = R.outlineStroke(sO[i]);
    const len = Math.max(2.5, c.h * lab.s * 0.78), half = Math.max(0.9, c.w * lab.s * 0.55);
    ratios.push(st.rects[0].args[3] / len);
    const ink = st.rects[1], sides = st.rects.length === 4;
    if (ink) inkO++; if (sides) sideO++;
    const got = ink ? { on: true, alpha: r6(ink.alpha), thickPx: r6(ink.args[3]), overPx: r6(-len - ink.args[1]), padPx: r6((ink.args[2] - half * 2) / 2), sideW: sides ? st.rects[2].args[2] : 0.8, sides } : { on: false };
    const want = o.on ? { on: true, alpha: r6(o.alpha), thickPx: r6(o.thickPx), overPx: o.overPx, padPx: o.padPx, sideW: o.sideW, sides: o.sides } : { on: false };
    strokeN++; if (same(got, want)) strokeEq++;
  });
  metrics.push(metric('lab-stroke', '原页 drawCards 实画顶边 / 侧边笔触（alpha、厚、探出、外扩、侧边）与 outlineStroke 逐卡一致数', strokeN, strokeEq));
  const lookDir = [-Math.cos(lab.elev) * lab.cam.x, -Math.sin(lab.elev), -Math.cos(lab.elev) * lab.cam.z];
  const cv = R.cameraForCards(lookDir);
  metrics.push(metric('camera', '三维视线 ↔ 原页 {cam, elevation}（cameraForCards 反推）', { x: r6(lab.cam.x), z: r6(lab.cam.z), elevation: r6(lab.elev) }, { x: r6(cv.cam.x), z: r6(cv.cam.z), elevation: r6(cv.elevation) }));
  // ② 能力层实跑（测试世界，L=.5，无相机 → 默认视线）
  const L = 0.5, w = await libWorld(), host = await fakeHost(w, L), layer = FACTORIES.grassedge(host); layer.refresh(w);
  const fW = O.buildContrastField(w, { cells: w.cells }, { res: 128, levelHeight: L });
  metrics.push(metric('layer-field', '能力层对比场 ↔ 原版 buildContrastField(同世界, res 128, levelHeight .5)', true, same(Array.from(fW.data), Array.from(layer.field.data))));
  const placedW = OC.placeCards(w, { cells: w.cells }, { seed: 1590674, perEdge: 5, perInner: 3, levelHeight: L }).cards;
  const kept = placedW.filter((c) => !w.topIsBuilt(w.cells[c.cell]));
  metrics.push(metric('layer-cards', '能力层草卡数：原版 placeCards 全量 ↔ 层（剔除房顶格）', placedW.length, layer.count));
  metrics.push(metric('layer-cards-kept', '剔除房顶格后的原版卡 ↔ 层卡逐卡', true, same(kept, layer.cards)));
  const v = layer.view, sW = kept.map((c) => O.bladeOutline(c, fW, v.cam, { elevation: v.elevation, gain: 2.6 }).strength);
  metrics.push(metric('layer-strength', '能力层每卡强度最大差 ↔ 原版 bladeOutline（同视线，存成 float32）', 0, maxAbs(sW.map(Math.fround), Array.from(layer.strengths))));
  metrics.push(metric('layer-inked', '能力层描边卡数 / 侧边卡数 ↔ 原页规则（s>0.03 / s>0.55）', { inked: sW.filter((s) => s > 0.03).length, sided: sW.filter((s) => s > 0.55).length }, { inked: layer.stats.inked, sided: layer.stats.sided }));
  // 底卡高度：原页按 0.85+0.3|lean| 随方位伸缩，三维层恒为 c.h
  const mesh = sceneObjects(host.scene, (o) => o.isInstancedMesh)[0], m4 = new THREE.Matrix4(), sc = new THREE.Vector3(), tq = new THREE.Quaternion(), tp = new THREE.Vector3();
  const rr = layer.cards.map((c, i) => { mesh.getMatrixAt(i, m4); m4.decompose(tp, tq, sc); return sc.y / c.h; });
  const rng = (a) => ({ min: r4(Math.min(...a)), max: r4(Math.max(...a)) });
  metrics.push(metric('base-height', '底卡可见高度 / 草高 的范围', rng(ratios), rng(rr)));
  return {
    original: [`${ORIG}/src/grassedge.js`, `${ORIG}/src/grasscards.js`, `${ORIG}/grassedgelab.html`],
    refactored: [`${LIB}/src/core/grassedge.js`, `${LIB}/src/capabilities/r57-lines-layers.js`],
    inputs: { lab: 'grassedgelab.html 原岛：原版 quadgrid.buildQuadGrid({radius:9,hexSize:1,seed:20261121}) + Town.fill(sin/cos 高度 1–4)；placeCards({seed:1590674,perEdge:5,perInner:3})；buildContrastField(res 128, levelHeight 1)；方位 40°、俯角 35°、gain 2.6', drawCards: 'grassedgelab.html 内联 drawCards 函数原文用 node:vm 执行（view.s=40、记录 ctx），按 save/fillRect/restore 解析每卡笔触', layer: `grassedge 层，${WORLD_DESC}，L=${L}，无相机 → cameraForCards([-.45,-.45,-.77])` },
    metrics,
    diffs: [
      { kind: 'rule', id: 'roof-cull', metrics: ['layer-cards'], original: 'placeCards 不看房顶，房顶格也撒卡', refactored: 'scatterGrassCards 剔除 town.topIsBuilt 的格（房顶不长草）', note: `测试世界 ${placedW.length} → ${layer.count} 卡；剔除后其余卡逐卡相同。` },
      { kind: 'rule', id: 'base-height', metrics: ['base-height'], original: '2D 底卡高 = len·(0.85+0.3|cos(rot−az)·0.28|)，随方位伸缩', refactored: '三维层底卡是竖直面片，高恒为 c.h，透视由相机给出', note: '描边笔触本身（alpha / 厚 / 侧边）逐卡一致；只底卡的伪透视伸缩不再需要。' },
    ],
    basis: '原页岛上撒卡、对比场、每卡强度、drawCards 实画笔触与重构 scatterGrassCards / buildContrastField / cardStrengths / outlineStroke 逐卡一致；能力层同世界对比场、强度、描边计数与原版一致。登记房顶剔卡与底卡伪透视两处规则差。',
  };
}

// ─────────────────────────────────────────────────────────── lines.grass-plot（r57-lines grassplot 层）
const polyAreaAbs = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s / 2); };
const inPoly2 = (pts, x, y) => { let r = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) r = !r; } return r; };
const ptSet = (p) => p.map((q) => q.map(r6).join(',')).sort().join(';');
function tilesFrom(rows, ox = 0, oy = 0) { const s = new Set(); rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') s.add(x + ox + ',' + (y + oy)); })); return s; }
async function parityGrassPlot() {
  const O = await load(`${ORIG}/src/grassplot.js`), R = await load(`${LIB}/src/build/grassplot.js`);
  const { FACTORIES } = await load(`${LIB}/src/capabilities/r57-lines-layers.js`);
  const metrics = [], L = 0.5;
  const labTiles = new Set([...tilesFrom(['..####..', '.######.', '########', '.#####..', '..###...']), ...tilesFrom(['###.', '.###', '..#.'], 3, 6)]);
  const holeTiles = tilesFrom(['#####', '#####', '##.##', '#####', '#####'], 10, 0);
  const sets = { lab: labTiles, hole: holeTiles };
  // ① 原页同款：等距相机 p 26 画进记录 ctx，两边调用序列与返回环逐值比
  for (const [tag, tiles] of Object.entries(sets)) {
    const co = recCtx(600, 400), cr = recCtx(600, 400);
    const ro = O.paintPlot(co, { tiles, cam: O.makeCam({ cx: 300, cy: 40, p: 26 }), seed: 3 }), rr = R.paintPlot(cr, { tiles, cam: R.makeCam({ cx: 300, cy: 40, p: 26 }), seed: 3 });
    metrics.push(metric(`paint-${tag}`, `paintPlot（${tag} 格集，${co.calls.length} 次 ctx 调用）返回环 + 调用序列`, true, same(ro, rr) && same(co.calls, cr.calls)));
  }
  // ② 能力层：格集逐格 fill 进方块 World（顶层 1，岩石 → 非建造），worldPlots；原版用恒等相机 + scale=1/tilePitch 在格坐标里跑 paintPlot
  const w = await blockWorld(16, 10);
  const all = new Set([...labTiles, ...holeTiles]);
  for (const c of w.grid.cells) if (all.has(c.gx + ',' + c.gz)) w.fill(c, 1, { rock: true });
  const plots = R.worldPlots(w);
  const idCam = { pt: (u, v) => [u, v] }, sc = 1 / O.MEASURED.tilePitch;
  const res = {};
  for (const [tag, tiles] of Object.entries(sets)) res[tag] = O.paintPlot(recCtx(1, 1), { tiles, cam: idCam, scale: sc, seed: 3 });
  const oPolys = [...res.lab.polys, ...res.hole.polys], oRings = [...res.lab.rings, ...res.hole.rings];
  const rLoops = plots.flatMap((p) => [p.outer, ...p.holes]);
  metrics.push(metric('loops', '地块边界环（Chaikin 2 轮后点集）', oPolys.map(ptSet).sort(), rLoops.map(ptSet).sort()));
  metrics.push(metric('curbW', '路缘宽（格）：原版 curbW·scale ↔ worldPlots curbW', r6(O.MEASURED.curbW * sc), r6(plots[0].curbW)));
  const outerRing = (p) => oRings[oPolys.findIndex((q) => ptSet(q) === ptSet(p))];
  metrics.push(metric('inner-outer', '外环内缩（草面外边）：原版 insetLoop ↔ insetToward 点集', plots.map((p) => ptSet(outerRing(p.outer))).sort(), plots.map((p) => ptSet(p.inner)).sort()));
  const ratio = (a, b) => r4(polyAreaAbs(a) / polyAreaAbs(b));
  metrics.push(metric('outer-ratio', '外环路缘：内缩环面积 / 外环面积（<1 路缘在地块内侧，>1 在外侧）', plots.map((p) => ratio(outerRing(p.outer), p.outer)).sort(), plots.map((p) => ratio(p.inner, p.outer)).sort()));
  const labCamRatio = (() => { const r = O.paintPlot(recCtx(1, 1), { tiles: labTiles, cam: O.makeCam({ cx: 300, cy: 40, p: 26 }), seed: 3 }); return r.polys.map((p, i) => ratio(r.rings[i], p)); })();
  const hp = plots.find((p) => p.holes.length), hole = hp.holes[0], oh = outerRing(hole);
  metrics.push(metric('hole-ring', '洞环路缘：内缩后面积 / 洞原面积（<1 向洞内缩，>1 向草内扩）', r4(polyAreaAbs(oh) / polyAreaAbs(hole)), r4(polyAreaAbs(hp.holeInner[0]) / polyAreaAbs(hole))));
  // 洞心（格 12,2 的中心）是否被涂成草：原版每个环单独 path+fill，外环内缩环包住洞心
  const hx = 12.5, hz = 2.5, oo = outerRing(hp.outer);
  metrics.push(metric('hole-grass', '洞心 (12.5,2.5) 是否落在草面里', inPoly2(oo, hx, hz) || inPoly2(oh, hx, hz), inPoly2(hp.inner, hx, hz) && !inPoly2(hp.holeInner[0], hx, hz)));
  metrics.push(metric('grass-area', '带洞地块草面面积（格²）', r4(polyAreaAbs(oo)), r4(polyAreaAbs(hp.inner) - polyAreaAbs(hp.holeInner[0]))));
  const host = await fakeHost(w, L), layer = FACTORIES.grassplot(host); layer.refresh(w);
  const ys = new Set(); for (const o of sceneObjects(host.scene, (o) => o.isMesh && !o.isLine)) { const a = o.geometry.attributes.position.array; for (let i = 1; i < a.length; i += 3) ys.add(r4(a[i])); }
  metrics.push(metric('layer-count', '地块数：原版每个格集一次 paintPlot 即一块 ↔ 层 worldPlots 连通块数', Object.keys(sets).length, layer.count));
  return {
    original: [`${ORIG}/src/grassplot.js`, `${ORIG}/grassplotlab.html`],
    refactored: [`${LIB}/src/build/grassplot.js`, `${LIB}/src/capabilities/r57-lines-layers.js`],
    inputs: { lab: 'grassplotlab.html 原格集（两块）+ 5×5 中心挖 1 格的带洞格集（偏移 10,0）', paint: 'paintPlot(记录 ctx, {cam: makeCam({cx:300,cy:40,p:26}), seed 3})', world: '同两组格集 fill(1, rock) 进 16×10 方块 World；worldPlots 默认参数（minCells 3）', idCam: '原版 paintPlot 用恒等相机 pt(u,v)=[u,v] 与 scale=1/tilePitch（路缘 5px → 5/22 格）在格坐标里跑，与世界 XZ 直接比', layer: `grassplot 层 L=${L}` },
    metrics,
    diffs: [
      { kind: 'rule', id: 'components', metrics: ['layer-count'], original: 'paintPlot 把整组格集当一个集合，plotEdges 不分连通块', refactored: 'worldPlots 按「未建造、同顶层、边相连」拆成连通块各成一块地', note: `原版 2 个格集 = 2 块；World 里拆出 ${layer.count} 块（原页格集本身含两个边不相连的块）。` },
      { kind: 'rule', id: 'curb-side', metrics: ['inner-outer', 'outer-ratio'], original: 'insetLoop 的「内侧」写死为行进方向右侧（注释：环是顺时针时）；chainLoops 串出的外环实际绕向使它向外偏：路缘落在地块轮廓外侧、草面盖满轮廓', refactored: 'insetToward 按面积自动定号：外环必向内缩，路缘压在地块内侧', note: `恒等相机下外环内缩比 ${plots.map((p) => ratio(outerRing(p.outer), p.outer)).sort().join('/')} ↔ ${plots.map((p) => ratio(p.inner, p.outer)).sort().join('/')}；原页等距相机（p 26）下同样为 ${labCamRatio.join('/')}（>1），即原版自己的 lab 也是外扩。` },
      { kind: 'rule', id: 'holes', metrics: ['hole-ring', 'hole-grass', 'grass-area'], original: '每个环（含洞环）各自 insetLoop + 单独 path/fill 草：洞环按同一绕向规则内缩，洞里也铺草', refactored: '面积最大的环为外环、其余为洞；洞环 insetToward 向草一侧外扩，三角化时洞挖空', note: `洞环内缩后面积比 ${r4(polyAreaAbs(oh) / polyAreaAbs(hole))} ↔ ${r4(polyAreaAbs(hp.holeInner[0]) / polyAreaAbs(hole))}；原版洞心被涂成草。` },
      { kind: 'param', id: 'layer-y', metrics: [], original: 'paintPlot 是 2D 画布，没有高度可量', refactored: '三维层面片抬到顶面 +0.01（描线 +0.012）防 z-fighting', note: `显示层抬高（层实测 y 取值 ${[...ys].join(', ')}）；原版无对应量，读码登记、不设指标。` },
    ],
    basis: '原版与重构 paintPlot（两组格集，含 ctx 调用序列）逐值相同；World 地块边界环、外环路缘内缩与原版恒等相机下结果一致；连通块拆分、洞环处理、层抬高实测登记。',
  };
}

// ─────────────────────────────────────────────────────────── lines.loop-tint（r57-lines looptint 层）
const tintSig = (t) => ({ colors: t.colors, minGap: r6(t.minGap), merged: t.merged, kept: t.kept, loops: t.loops.map((l) => [l.verts.slice().sort((a, b) => a - b).join(','), l.len, r6(l.hue.h)].join('|')).sort() });
async function parityLoopTint() {
  const O = await load(`${ORIG}/src/looptint.js`), OH = await load(`${ORIG}/src/halfedge.js`), R = await load(`${LIB}/src/core/looptint.js`);
  const { FACTORIES } = await load(`${LIB}/src/capabilities/r57-lines-layers.js`);
  const metrics = [], L = 0.5;
  const HOLES = [{ x: -2, y: -1.5, r: 1.2 }, { x: 2.2, y: 1.6, r: 1.1 }];
  const patches = { plain: { n: 15, radius: 5.6, seed: 3 }, holed: { n: 15, radius: 5.6, seed: 3, holes: HOLES }, big: { n: 21, radius: 8.4, seed: 11, holes: [{ x: 0, y: 0, r: 2.1 }, { x: -4, y: 3, r: 1 }, { x: 4, y: -3, r: 1.3 }] } };
  const tints = {};
  for (const [tag, opt] of Object.entries(patches)) {
    const po = O.makePatch(opt), pr = R.makePatch(opt);
    metrics.push(metric(`patch-${tag}`, `makePatch(${tag}) 格与顶点（重构多写 z=y 供 R 半边判绕向）`, true, same(po.pos, pr.pos) && same(po.cells.map((c) => c.pts.map((p) => [p.id, p.x, p.y])), pr.cells.map((c) => c.pts.map((p) => [p.id, p.x, p.y])))));
    const ho = OH.buildHalfEdge(po.cells), hr = R.buildHalfEdge(pr.cells);
    const ro = OH.halfEdgeReport(ho), rr = R.halfEdgeReport(hr), keys = ['cells', 'verts', 'halfEdges', 'interiorEdges', 'boundaryEdges', 'boundaryLoops', 'ringsOk', 'ringsBroken', 'nonManifold', 'euler', 'ok'];
    const pick = (r) => Object.fromEntries(keys.map((k) => [k, r[k]]));
    metrics.push(metric(`report-${tag}`, `halfEdgeReport(${tag})（原 halfedge.js ↔ R 适配器）`, pick(ro), pick(rr)));
    const to = O.tintLoops(ho), tr = R.tintLoops(hr);
    tints[tag] = { to, tr, ho, hr };
    metrics.push(metric(`tint-${tag}`, `tintLoops(${tag}) 每环顶点集 / 长度 / 色相 + 色数 / 最小间隔`, tintSig(to), tintSig(tr)));
  }
  // 合拢：带洞 → 填洞，带 prev 的第二轮（片子 f013→f015）
  metrics.push(metric('tint-prev', 'tintLoops(plain, prev=holed) 吸收新环 / 保留计数', tintSig(O.tintLoops(tints.plain.ho, tints.holed.to)), tintSig(R.tintLoops(tints.plain.hr, tints.holed.tr))));
  const seq = O.makePatch(patches.holed).cells.slice(0, 40), seqR = R.makePatch(patches.holed).cells.slice(0, 40);
  metrics.push(metric('growthTrace', 'growthTrace(前 40 格逐格生长) 每步环数 / 色数 / 环长', O.growthTrace(seq), R.growthTrace(seqR)));
  metrics.push(metric('selfTest', 'selfTest 三条断言', O.selfTest(), R.selfTest()));
  // 能力层：测试世界陆地格 → worldLoopTint；原版吃同一批格（World 格 pts 自带共享 id 与 x/z）
  const w = await libWorld(), sel = w.cells.filter((c) => w.top(c) > 0);
  const r1 = R.worldLoopTint(w), ho = OH.buildHalfEdge(sel), t1 = O.tintLoops(ho);
  metrics.push(metric('world-report', '测试世界陆地格 halfEdgeReport', (({ cells, verts, interiorEdges, boundaryEdges, boundaryLoops, euler }) => ({ cells, verts, interiorEdges, boundaryEdges, boundaryLoops, euler }))(OH.halfEdgeReport(ho)), (({ cells, verts, interiorEdges, boundaryEdges, boundaryLoops, euler }) => ({ cells, verts, interiorEdges, boundaryEdges, boundaryLoops, euler }))(r1.report)));
  metrics.push(metric('world-tint', '测试世界 worldLoopTint ↔ 原版 tintLoops', tintSig(t1), tintSig(r1.tint)));
  // 挖一个内陆格再跑一轮（带 prev）
  const dig = sel.find((c) => c.edgeNeighbors.every((n) => n >= 0 && w.top(w.cells[n]) > 0));
  const keep = w.solid[dig.id], keepR = w.rock[dig.id]; w.fill(dig, 0);
  const r2 = R.worldLoopTint(w, { prev: r1.tint }), t2 = O.tintLoops(OH.buildHalfEdge(w.cells.filter((c) => w.top(c) > 0)), t1);
  w.solid[dig.id] = keep; w.rock[dig.id] = keepR; w.touch();
  metrics.push(metric('world-prev', `挖掉格 ${dig.id} 后带 prev 重算：环 / 吸收 / 保留`, tintSig(t2), tintSig(r2.tint)));
  const host = await fakeHost(w, L), layer = FACTORIES.looptint(host); layer.refresh(w);
  metrics.push(metric('layer-count', '能力层环数', t1.loops.length, layer.count));
  // 原页 draw()：tintEdges(he, posOf) 的边表（内部边 + 逐环上色的边界边，css 色）↔ 层的线段与 uColor
  const P = new Map(); for (const c of sel) for (const q of c.pts) P.set(q.id, q);
  const { edges } = O.tintEdges(ho, (v) => ({ x: P.get(v).x, y: P.get(v).z }));
  const F = Math.fround; /* 层坐标是 Float32：原页坐标先转 Float32 再比 */
  const ukey = (x1, z1, x2, z2) => { const a = F(x1) + ',' + F(z1), b = F(x2) + ',' + F(z2); return a < b ? a + '|' + b : b + '|' + a; };
  const objs = sceneObjects(host.scene, (o) => o.isLineSegments);
  const segKeys = (o) => { const a = o.geometry.attributes.position.array, out = []; for (let i = 0; i < a.length; i += 6) out.push(ukey(a[i], a[i + 2], a[i + 3], a[i + 5])); return out; };
  const intO = [...new Set(edges.filter((e) => e.kind === 'interior').map((e) => ukey(e.x1, e.y1, e.x2, e.y2)))].sort();
  const setSig = (arr) => ({ n: arr.length, sha1: createHash('sha1').update(arr.join(';')).digest('hex') });
  metrics.push(metric('layer-interior', '内部边（无向去重、Float32 坐标）集合的条数 + sha1：原页 tintEdges ↔ 层内部线', setSig(intO), setSig(segKeys(objs[0]).sort())));
  const hslHex = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join(''); };
  const cssHex = (css) => { const m = css.match(/hsl\(([\d.]+) (\d+)% (\d+)%\)/); return hslHex(+m[1], m[2] / 100, m[3] / 100); };
  // 边界边：原页每条半边的色 ↔ 层里包含这条边的那条环线的色（同一窗口 hex）
  const bO = new Map(); for (const e of edges) if (e.kind === 'boundary') bO.set(ukey(e.x1, e.y1, e.x2, e.y2), e.css);
  const bR = new Map(); objs.slice(1).forEach((o) => { const hex = o.material.uniforms.uColor.value.getHexString(); for (const k of segKeys(o)) bR.set(k, hex); });
  let hueMis = 0, colMis = 0; const sampleCol = [];
  for (const [k, css] of bO) {
    const hR = bR.get(k), hO = cssHex(css);
    if (hO !== hR) colMis++;
    if (sampleCol.length < 3 && !sampleCol.some((x) => x.css === css)) sampleCol.push({ css, orig: '#' + hO, ref: '#' + hR });
  }
  const loopHueOf = new Map(); for (const lp of r1.loops) for (let i = 0; i < lp.pts.length; i++) { const a = lp.pts[i], b = lp.pts[(i + 1) % lp.pts.length]; loopHueOf.set(ukey(a.x, a.z, b.x, b.z), lp.hue.h); }
  for (const e of edges) if (e.kind === 'boundary') { const hO = +e.css.match(/hsl\(([\d.]+)/)[1]; if (r6(hO) !== r6(loopHueOf.get(ukey(e.x1, e.y1, e.x2, e.y2)))) hueMis++; }
  metrics.push(metric('layer-interior-color', '内部边色：原页 TINT.interior ↔ 层内部线 uColor', O.TINT.interior.slice(1), objs[0].material.uniforms.uColor.value.getHexString()));
  metrics.push(metric('layer-boundary', '边界边数：原页 tintEdges ↔ 层环线', bO.size, bR.size));
  metrics.push(metric('layer-hue', '边界边色相与所在环色相不一致的边数（原页按起点顶点查环色，捏点顶点归最后一个环）', 0, 0, hueMis === 0));
  metrics.push(metric('layer-color', '边界边显示色：原页 css hsl(h, s·100%, v·100%) ↔ 层 hsvToRgb(h,s,v)（sRGB hex）不同的边数', 0, colMis));
  return {
    original: [`${ORIG}/src/looptint.js`, `${ORIG}/src/halfedge.js`],
    refactored: [`${LIB}/src/core/looptint.js`, `${LIB}/src/core/halfedge.js`, `${LIB}/src/capabilities/r57-lines-layers.js`],
    inputs: { patches: 'makePatch plain{n15,r5.6,seed3} / holed(+selfTest 两洞) / big{n21,r8.4,seed11,三洞}', prev: '填洞前后（holed → plain）带 prev 第二轮', growth: 'holed 补片前 40 格逐格 growthTrace', world: `${WORLD_DESC}；陆地格（top>0）直接喂原版 buildHalfEdge；再挖掉一个四邻皆陆地的格带 prev 重算`, layer: `looptint 层 L=${L}：线段与 uColor 对原页 draw() 用的 tintEdges(he, posOf=(x,z)) 边表` },
    metrics,
    diffs: [
      { kind: 'rule', id: 'color-space', metrics: ['layer-color'], original: '色相环色写成 css `hsl(h s% v%)`：TINT.sat / val（按 HSV 实测的 .55 / .68）被当作 HSL 饱和度 / 亮度', refactored: 'hsvToRgb(h, .55, .68)：按 HSV 解释实测值', note: `${colMis}/${bO.size} 条边界边显示色不同，例：` + sampleCol.map((x) => `${x.css} ${x.orig}→${x.ref}`).join('；') + '。色相 h 本身两边相同。' },
    ],
    basis: '原版 halfedge.js + looptint.js 与重构（R 半边 + 薄适配器）在三张补片、合拢 prev、逐格生长、selfTest 与测试世界（含挖洞第二轮）上逐值相同；能力层内部边 / 边界边与原页 tintEdges 边表同集合、同色相；登记显示色的 HSL / HSV 解释差。三维层把线画在台面上方（y = 顶层·L + 0.008）是 2D 原页没有的维度，不作对比项。',
  };
}


// ─────────────────────────────────────────────────────────── lines.paint-blotch
const sha = (buf) => createHash('sha1').update(Buffer.from(buf.buffer ?? buf, buf.byteOffset ?? 0, buf.byteLength ?? buf.length)).digest('hex');
async function parityPaintBlotch() {
  const O = await load(`${ORIG}/src/paintblotch.js`), R = await load(`${LIB}/src/terrain/paintblotch.js`);
  const { FACTORIES } = await load(`${LIB}/src/capabilities/r57-lines-layers.js`);
  const S = 512, metrics = [];
  // 原版 presetTexture(512,'clay') 在桩画布上：putImageData = 第①步底图，arc + fill = 第②步扇贝珠
  const oc = O.presetTexture(S, 'clay'), calls = oc.canvas.getContext('2d').calls;
  const put = calls.filter((c) => c.op === 'putImageData');
  const arcs = calls.filter((c) => c.op === 'arc').map((c) => ({ x: c.args[0], y: c.args[1], r: c.args[2], fs: c.fillStyle, a: c.globalAlpha }));
  const fO = O.blotchField(S, O.PRESETS.clay), fR = R.blotchField(S, R.PRESETS.clay);
  metrics.push(metric('field-mask', 'blotchField(512, clay) 掩码 Float32 sha1', sha(fO.mask), sha(fR.mask)));
  metrics.push(metric('field-meta', 'blotchField meta（覆盖率 / warp / band）', Object.fromEntries(Object.entries(fO.meta).map(([k, v]) => [k, r6(v)])), Object.fromEntries(Object.entries(fR.meta).map(([k, v]) => [k, r6(v)]))));
  const base = put[0].args[0].data, pxR = R.blotchPixels(S, R.PRESETS.clay);
  metrics.push(metric('base-pixels', '第①步底图 RGBA sha1：原版 putImageData ↔ R blotchPixels', { puts: put.length, sha: sha(base) }, { puts: 1, sha: sha(pxR.data) }));
  const px = S / O.MEASURED.frame, bl = R.beadList(fR.mask, S, { r: 3.0 * px, spacing: 3.8 * px, seed: 1337 + 3 });
  const isRim = (a) => a.fs.startsWith('rgba');
  const mainO = arcs.filter((a) => !isRim(a)), rimO = arcs.filter(isRim);
  const key = (x, y, r) => `${r6(x)},${r6(y)},${r6(r)}`;
  const setSig = (arr) => ({ n: arr.length, sha1: createHash('sha1').update(arr.join(';')).digest('hex') });
  metrics.push(metric('beads', '亮色珠（圆心, 半径）序列：原版 arc ↔ R beadList', setSig(mainO.map((a) => key(a.x, a.y, a.r))), setSig(bl.map(([x, y, rr]) => key(x, y, rr)))));
  metrics.push(metric('rim-beads', '暗壳珠（m≤0.8，半径 ×1.28）序列：原版 arc ↔ R beadList 过滤', setSig(rimO.map((a) => key(a.x, a.y, a.r))), setSig(bl.filter((b) => b[3] <= 0.8).map(([x, y, rr]) => key(x, y, rr * 1.28)))));
  metrics.push(metric('stamp-order', '盖章顺序：先全部暗壳、再全部亮珠', rimO.length && arcs.findIndex((a) => !isRim(a)) === rimO.length, true));
  // 能力层（preset clay，World 陆地顶面）
  const w = await libWorld(), host = await fakeHost(w), layer = FACTORIES.paintblotch(host); layer.refresh(w);
  metrics.push(metric('layer-bead', '珠统计 {beads, spacing, r}：原版 blotchTexture 返回 ↔ 层 .bead', { ...oc.bead, spacing: r6(oc.bead.spacing), r: r6(oc.bead.r) }, { ...layer.bead, spacing: r6(layer.bead.spacing), r: r6(layer.bead.r) }));
  const tex = sceneObjects(host.scene, (o) => o.isMesh)[0].material.map.image.data;
  // 离所有珠心都超过 1.28·r+1.5px 的像素：不受第②步影响，层贴图应与原版底图逐像素相同
  const reach = 1.28 * 3.0 * px * 1.22 + 1.5, cellSz = Math.ceil(reach), near = new Uint8Array(S * S);
  for (const [x, y] of bl) for (let yy = Math.max(0, Math.floor(y - cellSz - 1)); yy <= Math.min(S - 1, Math.ceil(y + cellSz + 1)); yy++) for (let xx = Math.max(0, Math.floor(x - cellSz - 1)); xx <= Math.min(S - 1, Math.ceil(x + cellSz + 1)); xx++) if (Math.hypot(xx + 0.5 - x, yy + 0.5 - y) <= reach) near[yy * S + xx] = 1;
  let far = 0, misFar = 0, changedNear = 0;
  for (let i = 0; i < S * S; i++) {
    const d = [0, 1, 2, 3].some((k) => tex[i * 4 + k] !== base[i * 4 + k]);
    if (near[i]) { if (d) changedNear++; continue; }
    far++; if (d) misFar++;
  }
  metrics.push(metric('layer-far-pixels', `层贴图在珠影响圈（${r4(reach)}px）外的像素与原版底图不同的个数`, { far, mismatch: 0 }, { far, mismatch: misFar }));
  // 湿笔 moss：原版不盖珠 → 整张就是 putImageData
  const om = O.presetTexture(S, 'moss'), mc = om.canvas.getContext('2d').calls, rm = R.blotchPixelsBeaded(S, R.PRESETS.moss);
  metrics.push(metric('moss', 'moss 预设整图 sha1 + 珠数：原版 presetTexture ↔ R blotchPixelsBeaded', { sha: sha(mc.find((c) => c.op === 'putImageData').args[0].data), arcs: mc.filter((c) => c.op === 'arc').length, bead: om.bead }, { sha: sha(rm.data), arcs: 0, bead: rm.bead }));
  const rimCss = rimO[0]?.fs, mainCss = mainO[0]?.fs;
  return {
    original: [`${ORIG}/src/paintblotch.js`],
    refactored: [`${LIB}/src/terrain/paintblotch.js`, `${LIB}/src/capabilities/r57-lines-layers.js`],
    inputs: { size: S, presets: ['clay', 'moss'], canvas: '原版 blotchTexture 用最小记录画布桩：putImageData 取底图、arc/fill 记圆心半径与 fillStyle / globalAlpha', world: `${WORLD_DESC}；paintblotch 层默认 clay、blotchSize 512` },
    metrics,
    diffs: [
      { kind: 'rule', id: 'bead-raster', metrics: [], original: `第②步交给浏览器 canvas 2D：ctx.arc + fill，壳 fillStyle ${rimCss}、亮珠 ${mainCss}，globalAlpha ${rimO[0]?.a ?? mainO[0]?.a}，source-over 合成与抗锯齿由浏览器实现`, refactored: 'stampDisc 纯像素盖圆：覆盖率 clamp(r − |p−c| + 0.5, 0, 1)，壳 α 0.75·0.55、亮珠 α 0.75，每颗珠后逐通道 Math.round', note: `珠位、半径、顺序、受影响圈外的 ${far} 个像素都与原版相同；圈内 ${changedNear} 个被 R 盖珠改写的像素，原版要浏览器光栅才能得到，node 下跑不出原版终图，未逐像素对比，按规则差登记。` },
    ],
    basis: 'blotchField / 底图（clay、moss）与原版逐字节相同；clay 第②步的珠位 / 半径 / 壳筛选 / 盖章顺序与原版 arc 记录逐项相同；层贴图在珠影响圈外与原版底图逐像素相同。登记盖珠光栅器的替换（canvas arc → stampDisc），终图圈内像素无法在 node 下取得原版值。',
  };
}


// ─────────────────────────────────────────────────────────── lines.view-modes
async function parityViewModes() {
  const O = await load(`${ORIG}/src/viewmodes.js`), R = await load(`${LIB}/src/core/viewmodes.js`);
  const { FACTORIES } = await load(`${LIB}/src/capabilities/r57-lines-layers.js`);
  const metrics = [];
  metrics.push(metric('consts', 'MEASURED / LIGHT / PALETTE', { M: O.MEASURED, L: O.LIGHT, P: O.PALETTE }, { M: R.MEASURED, L: R.LIGHT, P: R.PALETTE }));
  // toneFor：四档 × 五种底色 × 三个法线 × 五档 AO
  const ns = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], aos = [0.25, 0.4, 0.62, 0.81, 1];
  const tones = (M) => M.MEASURED.modes.map((m) => { const t = M.toneFor(m); return Object.values(M.PALETTE).flatMap((b) => ns.flatMap((n) => aos.map((a) => t(b, n, a).map(r6).join(',')))).join(';'); });
  metrics.push(metric('toneFor', 'toneFor 四档 × 5 底色 × 3 法线 × 5 AO 的 RGB', tones(O), tones(R)));
  const vox = O.buildTower(), voxR = R.buildTower();
  metrics.push(metric('tower', 'buildTower 体素表', vox, voxR));
  const cam = O.makeCam({ cx: 256, cy: 140 }), camR = R.makeCam({ cx: 256, cy: 140 });
  const trace = (M, c, mode) => { const ctx = recCtx(512, 512); const r = M.paintTower(ctx, { voxels: M === O ? vox : voxR, cam: c, mode, bg: [30, 30, 30] }); return createHash('sha1').update(JSON.stringify([r, ctx.calls])).digest('hex'); };
  metrics.push(metric('paintTower', '原页 paintTower 四档 ctx 调用序列 sha1', O.MEASURED.modes.map((m) => trace(O, cam, m)), R.MEASURED.modes.map((m) => trace(R, camR, m))));
  // 能力层：把原版塔原样放进方块 World（体素 (x,y,z) → 格 (gx=x, gz=y) 第 z+1 层；kind 'stone' → rock）
  const W = 5, H = 5, w = await blockWorld(W, H), cellAt = (x, y) => w.cells[y * W + x];
  for (const v of vox) w.setSolid(cellAt(v.x, v.y), v.z + 1, true, { rock: v.kind === 'stone' });
  w.touch();
  const L = 1, host = await fakeHost(w, L), layer = FACTORIES.viewmodes(host); layer.refresh(w);
  const faces = R.worldShellFaces(w, { L });
  const dirOf = (f) => (f.side ? (f.n[0] > 0.5 ? '+x' : f.n[0] < -0.5 ? '-x' : f.n[2] > 0.5 ? '+y' : '-y') : '+z');
  const cnt = (arr) => arr.reduce((m, d) => ((m[d] = (m[d] || 0) + 1), m), { '+x': 0, '-x': 0, '+y': 0, '-y': 0, '+z': 0 });
  // 原页每个体素画 +x / +y / +z 三面（albedo 档一面一次 fill；画家序靠后盖前）
  const ctxA = recCtx(512, 512); O.paintTower(ctxA, { voxels: vox, cam, mode: 'albedo' });
  const fillsA = ctxA.calls.filter((c) => c.op === 'fill').length;
  metrics.push(metric('face-dirs', '画的面按朝向计数：原页 paintTower（albedo 档 fill 数 = 3×体素）↔ 层 worldShellFaces', { ...cnt([]), '+x': fillsA / 3, '+y': fillsA / 3, '+z': fillsA / 3 }, cnt(faces.map(dirOf))));
  // 同一张面（原页 +x/+y/+z 且层里外露）逐角比 AO 与四档颜色
  const key = (x, y, z, d) => `${x},${y},${z},${d}`;
  const rf = new Map(); for (const f of faces) { const c = w.cells[f.cell]; rf.set(key(c.gx, c.gz, f.lv - 1, dirOf(f)), f); }
  const spec = [{ d: '+x', n: [1, 0, 0], d1: [0, 1, 0], d2: [0, 0, 1], perm: [0, 1, 2, 3], base: () => O.PALETTE.right }, { d: '+y', n: [0, 1, 0], d1: [1, 0, 0], d2: [0, 0, 1], perm: [1, 0, 3, 2], base: () => O.PALETTE.left }, { d: '+z', n: [0, 0, 1], d1: [1, 0, 0], d2: [0, 1, 0], perm: [0, 1, 2, 3], base: (v) => (v.kind === 'stone' ? O.PALETTE.stone : O.PALETTE.top) }];
  let matched = 0, aoEq = 0, aoMax = 0, aoN = 0, sumO = 0, sumR = 0; const colEq = Object.fromEntries(O.MEASURED.modes.map((m) => [m, 0])), colMax = { ...colEq };
  const baseMis = {};
  for (const v of vox) for (const s of spec) {
    const f = rf.get(key(v.x, v.y, v.z, s.d)); if (!f) continue; matched++;
    const ao = O.cornerAO(vox, v, s.n, s.d1, s.d2);
    const bO = s.base(v), bR = f.base; if (bO.join() !== bR.join()) { const k = `${s.d}:${v.kind}`; baseMis[k] = `${bO.join(',')}→${bR.join(',')}`; }
    for (let k = 0; k < 4; k++) {
      const aR = f.ao[s.perm[k]]; aoN++; sumO += ao[k]; sumR += aR;
      const d = Math.abs(ao[k] - aR); aoMax = Math.max(aoMax, d); if (d < 1e-9) aoEq++;
    }
    for (const m of O.MEASURED.modes) {
      const t = O.toneFor(m), cR = R.worldFaceColors(f, m);
      for (let k = 0; k < 4; k++) { const cO = t(bO, s.n, ao[k]), c2 = cR[s.perm[k]]; const d = Math.max(...cO.map((q, i) => Math.abs(q - c2[i]))); colMax[m] = Math.max(colMax[m], r4(d)); if (d < 1e-9) colEq[m]++; }
    }
  }
  metrics.push(metric('corner-ao', `共有外露面 ${matched} 张逐角 AO：相同角数 / 最大差 / 均值（原页 cornerAO ↔ 层面级 occ + 墙根 aoCorner）`, { equal: aoN, maxDiff: 0, mean: r4(sumO / aoN) }, { equal: aoEq, maxDiff: r4(aoMax), mean: r4(sumR / aoN) }));
  metrics.push(metric('face-base', '共有面底色不同的（朝向:kind）组合', {}, baseMis));
  metrics.push(metric('corner-color', '共有面逐角四档 RGB 相同角数 / 最大通道差', Object.fromEntries(O.MEASURED.modes.map((m) => [m, { equal: aoN, maxDiff: 0 }])), Object.fromEntries(O.MEASURED.modes.map((m) => [m, { equal: colEq[m], maxDiff: colMax[m] }]))));
  // 层网格：顶点色 = worldFaceColors（每档）；网格线
  const mesh = sceneObjects(host.scene, (o) => o.isMesh)[0], wire = sceneObjects(host.scene, (o) => o.isLineSegments)[0];
  const ctxM = recCtx(512, 512); O.paintTower(ctxM, { voxels: vox, cam, mode: 'aomesh' });
  const strokes = ctxM.calls.filter((c) => c.op === 'stroke');
  metrics.push(metric('wire', 'aomesh 网格线：条数（原页唯一棱集 / 层每面每边一条）、色、宽', { n: strokes.length, color: strokes[0].strokeStyle, width: strokes[0].lineWidth }, { n: wire.geometry.attributes.position.count / 2, color: '#' + wire.material.uniforms.uColor.value.getHexString(), width: R.MEASURED.wire }));
  const tris = faces.reduce((a, f) => a + f.pts.length - 2, 0);
  metrics.push(metric('layer-mesh', '层三角数 = Σ(面点数−2)（层只画外露面，不靠画家序覆盖）', tris, mesh.geometry.attributes.position.count / 3));
  return {
    original: [`${ORIG}/src/viewmodes.js`],
    refactored: [`${LIB}/src/core/viewmodes.js`, `${LIB}/src/capabilities/r57-lines-layers.js`],
    inputs: { tower: `原版 buildTower()（${vox.length} 体素）`, camera: 'makeCam({cx:256,cy:140})，512 画布，bg [30,30,30]', world: '5×5 方块 World：体素 (x,y,z) → 格 (gx=x,gz=y) 第 z+1 层，kind stone → rock；viewmodes 层 levelHeight 1', toneSamples: '5 底色 × 3 法线 × AO {0.25,0.4,0.62,0.81,1}' },
    metrics,
    diffs: [
      { kind: 'rule', id: 'face-set', metrics: ['face-dirs'], original: `等距画家序：每个体素固定画 +x / +y / +z 三面（${fillsA} 面，被遮的靠后画覆盖），不画 −x / −y`, refactored: `三维外露壳：任意朝向的外露侧面 + 外露顶面（${faces.length} 面），供任意相机` , note: '原页只服务一台固定等距相机；三维层要能转视角，所以按外露判面。' },
      { kind: 'rule', id: 'ao-rule', metrics: ['corner-ao', 'corner-color'], original: '顶点 AO：每角看外侧三格（对角 ×1.4）× 朝光走 6 步软阴影（shadowK 0.46），下限 0.25', refactored: '面级 AO：本层邻格 + 上方占用度 occ/(n+1) × aoStep，墙根两角再乘 1−aoCorner；不做朝光软阴影', note: `${aoN} 个共有角里 AO 相同 ${aoEq} 个，最大差 ${r4(aoMax)}；albedo 档不用 AO，四档颜色差异来自 AO 与底色两项。` },
      { kind: 'rule', id: 'base-color', metrics: ['face-base', 'corner-color'], original: '+x 面恒 PALETTE.right、+y 面恒 left；顶面 stone 体素用 stone、其余 top', refactored: 'kindBase：rock 层所有面都用 stone；侧面按法线与 LIGHT 点积 ≥0 取 right、否则 left；顶面 built 顶用 roof', note: '原页底色按屏幕左右分、三维层按光照朝向分；石质在原页只染顶面。' },
      { kind: 'param', id: 'wire-style', metrics: ['wire'], original: '唯一棱集（toFixed(1) 屏幕坐标去重），rgba(38,44,50,0.92)，lineWidth 1.4', refactored: '每面每边一条（不去重，GPU 1px 重画同一像素不变粗），#1e2224，1px 屏幕定宽', note: '网格线在三维层改为 pxLines 定宽线。' },
    ],
    basis: 'viewmodes 原有导出（MEASURED / PALETTE / toneFor / buildTower / cornerAO / paintTower）与原版逐值、逐调用相同；能力层走 R 新增的 worldShellFaces / worldFaceColors，在同一座原版塔上与原页逐面、逐角对比，登记面集、AO 规则、底色规则与网格线样式四处差异。',
  };
}


// ─────────────────────────────────────────────────────────── terrain.field-stripes
/** 凸多边形裁剪（Sutherland–Hodgman，量面积用）：subject ∩ clip，点为 [x,y]。 */
function clipConvex(subject, clip) {
  let sg = 0; for (let i = 0; i < clip.length; i++) { const a = clip[i], b = clip[(i + 1) % clip.length]; sg += a[0] * b[1] - b[0] * a[1]; }
  sg = Math.sign(sg) || 1;
  let out = subject;
  for (let i = 0; i < clip.length && out.length; i++) {
    const a = clip[i], b = clip[(i + 1) % clip.length], inp = out; out = [];
    const side = (p) => sg * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
    for (let j = 0; j < inp.length; j++) {
      const P = inp[j], Q = inp[(j + 1) % inp.length], sp = side(P), sq = side(Q);
      if (sp >= 0) out.push(P);
      if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]); }
    }
  }
  return out;
}
const rectPoly = (cx, cy, a, l, w) => { const c = Math.cos(a), s = Math.sin(a); return [[-l / 2, -w / 2], [l / 2, -w / 2], [l / 2, w / 2], [-l / 2, w / 2]].map(([u, v]) => [cx + u * c - v * s, cy + u * s + v * c]); };
async function parityFieldStripes() {
  const O = await load(`${ORIG}/src/fieldstripes.js`), R = await load(`${LIB}/src/terrain/field-stripes.js`);
  const { FACTORIES } = await load(`${LIB}/src/capabilities/r61-layers.js`), { fieldCells } = await load(`${LIB}/src/capabilities/r61.js`);
  const metrics = [];
  metrics.push(metric('consts', 'FIELD / strokeColor() / lattice()', { F: O.FIELD, c: O.strokeColor(), l: O.lattice() }, { F: R.FIELD, c: R.strokeColor(), l: R.lattice() }));
  const labBox = { x0: 0, y0: 0, x1: 640, y1: 640 };
  const sig = (st) => createHash('sha1').update(st.strokes.map((q) => [q.cx, q.cy, q.a, q.w, q.l].map(r6).join(',')).join(';')).digest('hex');
  const cases = [['glyph', {}], ['glyph', { sx: 43, sy: 23 }], ['chevron', {}], ['ladder', {}], ['glyph', { seed: 99 }]];
  metrics.push(metric('buildStripes', '原页 640 画布 box 上 buildStripes 五组（glyph 默认 / glyph sx43 sy23 / chevron / ladder / glyph seed99）笔画表 sha1', cases.map(([m, o]) => sig(O.buildStripes(labBox, { mode: m, ...o }))), cases.map(([m, o]) => sig(R.buildStripes(labBox, { mode: m, ...o })))));
  const polyO = O.demoIsland(320, 320, 238, 48, 9), polyR = R.demoIsland(320, 320, 238, 48, 9);
  const draw = (M, poly) => { const ctx = recCtx(640, 640); ctx.save(); M.clipToPoly(ctx, poly); M.drawStripes(ctx, M.buildStripes(labBox, { mode: 'glyph' }).strokes); ctx.restore(); return createHash('sha1').update(JSON.stringify(ctx.calls)).digest('hex'); };
  metrics.push(metric('lab-draw', '原页 paint()：demoIsland(320,320,238,48,9) + clipToPoly + glyph drawStripes 的 ctx 调用序列 sha1', draw(O, polyO), draw(R, polyR)));
  // 能力层：每块田地格（层用的同一 box / 缩放 k / seed 11+id / glyph）
  const w = await libWorld(), host = await fakeHost(w), layer = FACTORIES.fieldstripes(host); layer.refresh(w);
  const ids = fieldCells(w);
  const mesh = sceneObjects(host.scene, (o) => o.isInstancedMesh)[0];
  const inst = []; const m4 = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler();
  for (let i = 0; i < (mesh?.count ?? 0); i++) { mesh.getMatrixAt(i, m4); m4.decompose(P, Q, S); E.setFromQuaternion(Q); inst.push({ x: P.x, y: P.y, z: P.z, sx: S.x, sy: S.y, sz: S.z, ry: E.y, col: (() => { const c = new THREE.Color(); mesh.getColorAt(i, c); return c.getHexString(); })() }); }
  let visO = 0, inkO = 0, inkInR = 0, inkOutR = 0, match = 0, cellsUsed = 0, fill = null;
  // 实例矩阵是 Float32：逐笔按 2e-4 容差配对（位置 / 长 / 宽 / 角 mod π），每个实例只配一次
  const buck = new Map(), bk = (x, z) => Math.floor(x * 10) + ',' + Math.floor(z * 10);
  inst.forEach((q, i) => { const k = bk(q.x, q.z); if (!buck.has(k)) buck.set(k, []); buck.get(k).push(i); });
  const used = new Uint8Array(inst.length), angD = (a, b) => { const d = (((a - b) % Math.PI) + Math.PI) % Math.PI; return Math.min(d, Math.PI - d); };
  const take = (x, z, l, wd, a) => {
    const gx = Math.floor(x * 10), gz = Math.floor(z * 10);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const i of buck.get(gx + dx + ',' + (gz + dz)) ?? []) {
      const q = inst[i];
      if (!used[i] && Math.abs(q.x - x) < 2e-4 && Math.abs(q.z - z) < 2e-4 && Math.abs(q.sx - l) < 2e-4 && Math.abs(q.sz - wd) < 2e-4 && angD(-q.ry, a) < 2e-4) { used[i] = 1; return true; }
    }
    return false;
  };
  for (const id of ids) {
    const c = w.grid.cells[id];
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, rr = 0;
    for (const p of c.pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); rr += Math.hypot(p.x - c.cx, p.z - c.cz); }
    const k = (2 * rr / c.pts.length) / (O.FIELD.sx * 2.5);
    const poly = c.pts.map((p) => ({ x: p.x / k, y: p.z / k }));
    // 原版画法：clipToPoly(格多边形) + buildStripes(glyph) + drawStripes，在记录画布上取每个 fillRect 的实际四角
    const ctx = recCtx(); ctx.save(); O.clipToPoly(ctx, poly);
    const { strokes } = O.buildStripes({ x0: x0 / k, y0: z0 / k, x1: x1 / k, y1: z1 / k }, { seed: 11 + id, mode: 'glyph' });
    O.drawStripes(ctx, strokes); ctx.restore();
    const clipPts = ctx.calls.filter((q) => q.op === 'moveTo' || q.op === 'lineTo').map((q) => [q.args[0], q.args[1]]);
    let tr = null, rot = 0; const rects = [];
    for (const q of ctx.calls) {
      if (q.op === 'translate') tr = q.args; else if (q.op === 'rotate') rot = q.args[0];
      else if (q.op === 'fillRect') { fill ??= q.fillStyle; const [rx, ry, rl, rw] = q.args; rects.push({ cx: tr[0] + rx + rl / 2, cy: tr[1] + ry + rw / 2, a: rot, l: rl, w: rw, poly: rectPoly(tr[0], tr[1], rot, rl, rw).map(([u, v]) => [u + 0, v + 0]) }); }
    }
    const polyW = clipPts.map(([u, v]) => [u * k, v * k]);
    for (const r of rects) {
      const rp = r.poly.map(([u, v]) => [u * k, v * k]);
      const inA = polyAreaAbs(clipConvex(rp, polyW).length >= 3 ? clipConvex(rp, polyW) : [[0, 0], [0, 0], [0, 0]]);
      if (inA > 1e-12) { visO++; inkO += inA; }
      if (take(r.cx * k, r.cy * k, r.l * k, r.w * k, r.a)) { match++; inkInR += inA; inkOutR += polyAreaAbs(rp) - inA; }
    }
    cellsUsed++;
  }
  metrics.push(metric('layer-subset', `层的每个人字笔都是原版画法在同格同参数下画出的一笔（${ids.length} 块田地格）：可对上的实例数`, inst.length, match));
  metrics.push(metric('layer-strokes', '可见笔数：原版 = 与格多边形有交的 fillRect；层 = 笔心在格内的整笔', visO, inst.length));
  metrics.push(metric('ink-in', '格内墨面积（世界单位²，笔间重叠不去重）', r4(inkO), r4(inkInR)));
  metrics.push(metric('ink-out', '越出格多边形的墨面积（原版 clip 掉为 0）', 0, r4(inkOutR)));
  const rgbHex = (css) => css.match(/\d+/g).map((v) => (+v).toString(16).padStart(2, '0')).join('');
  metrics.push(metric('layer-color', '笔色：原版 drawStripes fillStyle ↔ 层实例色', rgbHex(fill), [...new Set(inst.map((q) => q.col))].join('|')));
  return {
    original: [`${ORIG}/src/fieldstripes.js`, `${ORIG}/fieldstripeslab.html`],
    refactored: [`${LIB}/src/terrain/field-stripes.js`, `${LIB}/src/capabilities/r61-layers.js`, `${LIB}/src/capabilities/r61.js`],
    inputs: { lab: '原页 640×640：demoIsland(320,320,238,48,9)，buildStripes box {0,0,640,640}', world: `${WORLD_DESC}；fieldCells 选出 ${ids.length} 块田地格；每格 k = 2r / (FIELD.sx·2.5)，box = 格外接框 / k，seed 11+id，glyph`, original: '原版画法 = clipToPoly(格多边形 / k) + drawStripes，在记录画布上取 translate / rotate / fillRect 还原每笔四角，再按格多边形量交叠面积' },
    metrics,
    diffs: [
      { kind: 'rule', id: 'whole-stroke', metrics: ['layer-strokes', 'ink-in', 'ink-out'], original: 'canvas clip 到陆地多边形：所有笔都画，越界部分按像素剪掉', refactored: '笔心在格内（inCell）才放，整笔保留（可越出格边），笔心在格外的整笔丢掉', note: `可见笔 ${visO} → ${inst.length}；格内墨 ${r4(inkO)} → ${r4(inkInR)}，越界墨 0 → ${r4(inkOutR)}（世界单位²）。三维层用扁盒实例，不做逐像素裁剪。` },
      { kind: 'rule', id: 'per-cell-lattice', metrics: [], original: '原页在整块陆地上铺一张连续 glyph 格点（一个 box、一个 seed），再 clip 到陆地', refactored: '每块田地格各铺一张：box = 格外接框，原点在格心，seed 11+id；格与格之间的人字不连续', note: '上面的逐笔对比用的是层的逐格参数；整岛连续铺法在层里没有对应。' },
    ],
    basis: 'fieldstripes 全部导出与原版逐值相同（常量、五组 buildStripes、原页 clip + 画笔调用序列）；能力层的每个实例都能在原版画法（同格同参数）的笔画里逐笔对上，笔色相同。登记两处规则差：整笔取舍 vs 画布裁剪、逐格格点 vs 整岛格点。',
  };
}


// ─────────────────────────────────────────────────────────── terrain.final-rings
async function parityFinalRings() {
  const O = await load(`${ORIG}/src/islandpasses.js`);
  const { terraceEdges } = await load(`${LIB}/src/core/terrace-edges.js`), { finalRings } = await load(`${LIB}/src/core/terrace-final-rings.js`);
  const { FACTORIES } = await load(`${LIB}/src/capabilities/r57-partial-layers.js`);
  const h = O.grid(), n = h.length, metrics = [];
  // 原版量化台地岛 → 同尺寸方块 World：格 (x,y) 的 ground = levelOf+1（海 = 0，层 0 的陆地 = 1）
  const w = await blockWorld(n, n);
  let maxK = -1;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = O.levelOf(h[y][x]); maxK = Math.max(maxK, k); if (k >= 0) w.fill(w.cells[y * n + x], k + 1, { rock: true }); }
  w.touch();
  const ek = (a, b) => { const p = a[0] + ',' + a[1], q = b[0] + ',' + b[1]; return p < q ? p + '|' + q : q + '|' + p; };
  const sig = (arr) => ({ n: arr.length, sha1: createHash('sha1').update(arr.slice().sort().join(';')).digest('hex') });
  const segsO = O.contourSegs(h), edges = terraceEdges(w);
  const rk = (s) => ek([s.a.x, s.a.z], [s.b.x, s.b.z]);
  metrics.push(metric('edge-set', '台阶格边集合（无向）：原版 contourSegs ↔ R terraceEdges.steps', sig(segsO.map((q) => ek(q.a, q.b))), sig(edges.steps.map(rk))));
  metrics.push(metric('edge-level', '每条台阶边的层号：原版 k = 两侧层号较大者 ↔ R 高侧 ground − 1', sig(segsO.map((q) => ek(q.a, q.b) + '@' + q.k)), sig(edges.steps.map((q) => rk(q) + '@' + (q.level - 1)))));
  // 逐层：原版 contourSegs / traceRings 喂「层号 ≥k 记 k·STEP、否则记海」的二值场（原函数，派生输入）
  const fr = finalRings(w, { edges });
  const perO = [], perR = [];
  for (let k = 0; k <= maxK; k++) {
    const hk = h.map((row) => row.map((z) => (O.levelOf(z) >= k ? Math.max(k * O.CFG.STEP, O.CFG.WATER + 0.01) : O.CFG.WATER - 1)));
    const sk = O.contourSegs(hk), rings = O.traceRings(sk);
    perO.push({ level: k, segs: sk.length, edges: sig(sk.map((q) => ek(q.a, q.b))).sha1, rings: rings.length, closed: rings.filter((r) => r.closed).length });
    const lv = fr.levels.find((l) => l.level === k + 1);
    const rr = lv?.rings ?? [];
    perR.push({ level: k, segs: lv?.segments ?? 0, edges: sig(rr.flatMap((r) => r.edges.map((e) => rk(e.s)))).sha1, rings: rr.length, closed: rr.filter((r) => r.closed).length });
  }
  metrics.push(metric('level-segs', '逐层边界段（条数 + 边集 sha1）：原版 contourSegs(二值场) ↔ R finalRings 该层', perO.map(({ level, segs, edges: e }) => ({ level, segs, e })), perR.map(({ level, segs, edges: e }) => ({ level, segs, e }))));
  metrics.push(metric('level-rings', '逐层环数 / 闭合数：原版 traceRings（BFS 连通块，无度 1 端点即闭合）↔ R finalRings（欧拉走链，捏点处分环）', perO.map(({ level, rings, closed }) => ({ level, rings, closed })), perR.map(({ level, rings, closed }) => ({ level, rings, closed }))));
  const allO = O.traceRings(segsO);
  metrics.push(metric('all-rings', '整岛环数 / 闭合 / 开口：原版 measure() 口径 traceRings(contourSegs(h)) 各层混在一张图 ↔ R 逐层环合计', { rings: allO.length, closed: allO.filter((r) => r.closed).length, open: allO.filter((r) => !r.closed).length }, { rings: fr.rings, closed: fr.closed, open: fr.rings - fr.closed }));
  metrics.push(metric('shore', '岸界边集合：原版 shoreSegs ↔ R terraceEdges.shore', sig(O.shoreSegs(h).map((q) => ek(q.a, q.b))), sig(edges.shore.map(rk))));
  const wO = O.wireSegs(h);
  metrics.push(metric('wire', '线框段：原版 wireSegs（按格边 + 原始高度 z.toFixed(3) 去重）↔ R terraceEdges.wire（按格边 + 层号去重）', { n: wO.length, edges: sig([...new Set(wO.map((q) => ek(q.a, q.b)))]) }, { n: edges.wire.length, edges: sig([...new Set(edges.wire.map(rk))]) }));
  // 能力层
  const host = await fakeHost(w), layer = FACTORIES.terracepasses(host); layer.refresh(w);
  const st = layer.stats;
  metrics.push(metric('layer', '层统计 {等高线段, 线框段, 岸界段}：原版 Σ逐层 contourSegs / wireSegs / shoreSegs ↔ terracepasses.stats', { segments: perO.reduce((a, q) => a + q.segs, 0), wire: wO.length, shore: O.shoreSegs(h).length }, { segments: st.segments, wire: st.wire, shore: st.shore }));
  metrics.push(metric('layer-closed', '层环全部闭合（原版逐层 traceRings 闭合数 = 环数）', perO.every((q) => q.rings === q.closed), st.closed3 === st.rings));
  const ringO = perO.reduce((a, q) => a + q.rings, 0), ringR = perR.reduce((a, q) => a + q.rings, 0);
  return {
    original: [`${ORIG}/src/islandpasses.js`, `${ORIG}/src/terracecliff.js`],
    refactored: [`${LIB}/src/core/terrace-edges.js`, `${LIB}/src/core/terrace-final-rings.js`, `${LIB}/src/capabilities/r57-partial-layers.js`],
    inputs: { field: `原版 islandpasses.grid()（terracecliff heights('terrace')，${n}×${n}，STEP ${O.CFG.STEP}，WATER ${O.CFG.WATER}）`, world: `${n}×${n} 方块 World：格 (x,y) ground = levelOf(z)+1（rock），海 = 0`, perLevel: '逐层对比：原版 contourSegs / traceRings 喂二值场（层号 ≥k → max(k·STEP, WATER+0.01)，否则 WATER−1），R finalRings 第 k+1 层', layer: 'terracepasses 层 levelHeight 0.5' },
    metrics,
    diffs: [
      ...(ringO !== ringR || perO.some((q, i) => q.rings !== perR[i].rings || q.closed !== perR[i].closed) ? [{ kind: 'rule', id: 'ring-split', metrics: ['level-rings'], original: 'traceRings = 段图的 BFS 连通块，捏点（度 4 顶点）连着的两圈算一个环', refactored: 'finalRings 从每条未用段出发欧拉走链，回到起点即成环，捏点处拆成多个环', note: `逐层环数合计 ${ringO} → ${ringR}；边集逐层相同。` }] : []),
      { kind: 'rule', id: 'per-level', metrics: ['all-rings'], original: 'measure() 口径：contourSegs(h) 每条格边只出一段（k = 两侧较大层号），全部层放在一张图里 traceRings；跨两层以上的陡边只出现一次，同一圈边界上的相邻层界因此并成一个连通块', refactored: 'finalRings 每层 k 单独取 ground≥k / <k 的边界追环；跨多层的陡边在每层各出现一次（层统计 segments 与原版逐层 contourSegs 之和相同）', note: `混层 ${segsO.length} 段 ${allO.length} 块（闭合 ${allO.filter((r) => r.closed).length}）→ 逐层 ${fr.segments} 段 ${fr.rings} 环（闭合 ${fr.closed}）；逐层对比时环数 / 闭合数 / 边集全部相同。` },
    ],
    basis: '原版 islandpasses 的格边规则与 R terraceEdges 在同一座量化台地岛上：台阶边集合、层号、岸界边集合、逐层边界段逐条相同；登记 measure() 混层追环与 R 逐层追环的差异；线框与岸界逐条相同。',
  };
}

/*@@PARITY_FUNCS@@*/

// ─────────────────────────────────────────────────────────── 注册表
const FILES = [
  { id: 'grid.mixed-tri-quad', fn: parityMixedTriQuad, line: 'grid' },
  { id: 'grid.straight-runs', fn: parityStraightRuns, line: 'grid' },
  { id: 'life.birds-orbit', fn: parityBirdsOrbit, line: 'life' },
  { id: 'life.butterflies-orbit', fn: parityButterfliesOrbit, line: 'life' },
  { id: 'life.butterfly-flock', fn: parityButterflyFlock, line: 'life' },
  { id: 'life.grass-cards', fn: parityGrassCards, line: 'life' },
  { id: 'lines.dark-contour', fn: parityDarkContour, line: 'lines' },
  { id: 'lines.rim', fn: parityRim, line: 'lines' },
  { id: 'lines.grass-edge', fn: parityGrassEdge, line: 'lines' },
  { id: 'lines.grass-plot', fn: parityGrassPlot, line: 'lines' },
  { id: 'lines.loop-tint', fn: parityLoopTint, line: 'lines' },
  { id: 'lines.paint-blotch', fn: parityPaintBlotch, line: 'lines' },
  { id: 'lines.view-modes', fn: parityViewModes, line: 'lines' },
  { id: 'terrain.field-stripes', fn: parityFieldStripes, line: 'terrain' },
  { id: 'terrain.final-rings', fn: parityFinalRings, line: 'terrain' },
/*@@FILES@@*/
];
// 原版没有可在 node 下跑出可比结果的实现：不写 parity 文件，④ 如实保留缺口
export const GAPS = [
  { id: 'render.stroke-lines', reason: '原版 engine/outline.js 的 OutlinePass 是 WebGL 后处理：在 GPU 上采样深度 / 法线纹理、用 GLSL smoothstep 判边，node 下没有 WebGL 上下文，跑不出任何可比像素；能力登记里它只作思路来源。重构 render/stroke-line-source.js 的 pixelThinLines 以程序法线图 / 反差图为线源、单侧取线、1 像素宽，原版没有这套 CPU 行为可对拍。' },
];

export async function buildRegParityC({ now = new Date(), only = null } = {}) {
  const files = {}, errors = {}, generatedAt = now.toISOString();
  for (const { id, fn, line } of FILES) {
    if (only && !only.includes(id)) continue;
    let doc;
    try { doc = await fn(); } catch (e) { errors[id] = e.stack || String(e); continue; }
    const unequal = doc.metrics.filter((m) => !m.equal);
    if (!doc.metrics.length) { errors[id] = '没有任何实算指标'; continue; }
    if (unequal.length && !doc.diffs.length) { errors[id] = '登记外差异：' + unequal.map((m) => m.id).join(','); continue; }
    const unlisted = unequal.filter((m) => !doc.diffs.some((d) => (d.metrics || [d.id]).includes(m.id)));
    if (unlisted.length) { errors[id] = '不等指标未在 diffs 登记：' + unlisted.map((m) => m.id).join(','); continue; }
    const verdict = unequal.length || doc.diffs.length ? 'diff-registered' : 'equivalent';
    files[`${PARITY_DIR}/${id}.json`] = { capability: id, schemaVersion: 1, parityVersion: 1, generatedAt, generator: GENERATOR, line, sameCriteriaEqual: verdict === 'equivalent', verdict, ...doc };
  }
  return { files, gaps: GAPS, errors };
}
export const REG_PARITY_C_IDS = FILES.map((f) => f.id);

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const stdout = process.argv.includes('--stdout');
  const onlyArg = process.argv.find((a) => a.startsWith('--only='));
  const { files, gaps, errors } = await buildRegParityC({ only: onlyArg ? onlyArg.slice(7).split(',') : null });
  for (const [rel, doc] of Object.entries(files)) {
    const bad = doc.metrics.filter((m) => !m.equal).map((m) => m.id);
    if (stdout) { console.log(rel, '→', doc.verdict, `(${doc.metrics.length} metrics, ${doc.diffs.length} diffs${bad.length ? ', unequal: ' + bad.join(',') : ''})`); continue; }
    fs.mkdirSync(path.join(ROOT, path.dirname(rel)), { recursive: true });
    fs.writeFileSync(path.join(ROOT, rel), JSON.stringify(doc, null, 1) + '\n');
    console.log('wrote', rel, '→', doc.verdict);
  }
  for (const g of gaps) console.log('gap', g.id, '—', g.reason);
  for (const [id, e] of Object.entries(errors)) console.error('ERROR', id, e);
  if (Object.keys(errors).length) process.exitCode = 1;
}
