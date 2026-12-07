/**
 * p4a-layers.js — 能力缺口计划 P4 批 a 的显示层工厂（主线程，可 import three）。
 * 每个工厂直接调 R 里已重构好的模块（见 p4a.js 各条 modules），只往场景加叠层几何，不改体素：
 *   p4a-triinsert   core/trigraph.js + trigraph-edit-c08.js addTracked → 陆格格心逐个插点，新边高亮
 *   p4a-gridkinds   core/grid-kinds-c08.js PURE_GRIDS → 南面水上三种纯格线框
 *   p4a-infinite    core/infinite.js createInfiniteStream + infinite-c06.js streamWindow / windowDual → 焦点漫游
 *   p4a-radialpatch core/radial-patch.js fitTemplatePatch → 平顶上 radial / courtyard 补丁
 *   p4a-graphbands  core/graph-bands-c08.js → BFS 外扩 + 桥 + 2-边连通分量
 *   p4a-rockstages  core/rock-island-c08.js rockIslandStage → 五阶段循环
 *   p4a-fieldsurface core/field-surface.js → 列高栅格化 → morph → blur → surface nets 分身
 *   p4a-mixedpersp  core/mixed-perspective.js compareProjection / verticalEdge → 对照卡
 *   p4a-floatbands  world/float-bands.js（内部 core/float-advect.js）→ 世界网格平流色带
 *   p4a-vertexdual  world/vertex-dual-overlay.js（内部 core/vertex-dual.js）→ 对偶网脉冲
 *   p4a-barygizmo   world/bary-gizmo.js → 重心 gizmo
 *   p4a-wfctrace    core/wfc.js solveWFC / repairWFC + core/adjacency.js gridEdgeSlots → 槽位回放 + 修复
 *   p4a-piperepair  core/pipe-repair.js generate / findLeaks / repair → 平台上管道修复循环
 *   p4a-visibility  world/visibility.js（内部 core/nav-visibility.js）→ 可见性射线扇
 *   p4a-softnormals terrain/terrainmesh.js buildTerrain + core/meshwriter.js normals() → 软法线刺
 *   p4a-strata      terrainmesh terrainSurface + terrain/terrain-strokes-c09.js surfaceSegments → 地层线
 *   p4a-blotchatlas terrain/blotch-atlas.js + terrain/blotch-tongue-c09.js → 顶面色斑 + 崖肩舌
 *   p4a-islandviz   terrain/island-viz-c09.js + core/stroke-reveal-c09.js → 陆格点上的帐篷/点阵/线稿/线网/等高线/着色六层计时
 */
import * as THREE from 'three';
import { TriGraph } from '../core/trigraph.js';
import { addTracked } from '../core/trigraph-edit-c08.js';
import { PURE_GRIDS, gridKindSummary } from '../core/grid-kinds-c08.js';
import { createInfiniteStream } from '../core/infinite.js';
import { streamWindow, windowDual, patchLattice } from '../core/infinite-c06.js';
import { fitTemplatePatch } from '../core/radial-patch.js';
import { bandedGraph, findBridges, twoEdgeComponents, bfsLayers } from '../core/graph-bands-c08.js';
import { rockIslandStage, ROCK_ISLAND_STAGES } from '../core/rock-island-c08.js';
import { makeField, rasterizeBoxes, blurField, chunkPlan, morphField, surfaceNets } from '../core/field-surface.js';
import { compareProjection, verticalEdge } from '../core/mixed-perspective.js';
import { createFieldBands } from '../world/float-bands.js';
import { VertexDualOverlay } from '../world/vertex-dual-overlay.js';
import { BaryGizmo } from '../world/bary-gizmo.js';
import { solveWFC, repairWFC } from '../core/wfc.js';
import { gridEdgeSlots } from '../core/adjacency.js';
import { generate as pipeGenerate, findLeaks, repair as pipeRepair, largestComponent, DIRS as PIPE_DIRS, idx as pipeIdx } from '../core/pipe-repair.js';
import { VisibilityOverlay } from '../world/visibility.js';
import { MeshWriter } from '../core/meshwriter.js';
import { buildTerrain } from '../terrain/terrainmesh.js';
import { shapeTerrain } from '../terrain/shape.js';
import { surfaceSegments } from '../terrain/terrain-strokes-c09.js';
import { createBlotchAtlasData, sampleBlotchAtlas, buildBlotchRimField, blotchRimTint, swirlUV } from '../terrain/blotch-atlas.js';
import { tongueAmount, tongueWallMask, TONGUE_DEFAULTS } from '../terrain/blotch-tongue-c09.js';
import { delaunaySteps, edgesOf, contourSegments, triLevels, triAdjacency, faceAO, faceShadow, cliffEdges } from '../terrain/island-viz-c09.js';
import { createLayerTimeline, roundSeed, chainSegments, createStrokeReveal3D } from '../core/stroke-reveal-c09.js';
import { meshReport } from '../terrain/pipeline-stages.js';
import { top, ground } from './ops.js';
import { P4A_SPOTS, insertOrder, flatSpots, wfcRegion, gizmoCell } from './p4a.js';

const Lh = (host) => host.levelHeight ?? 0.5;
const col = (hex) => new THREE.Color(hex);
function groupLayer(host, name) {
  const g = new THREE.Group(); g.name = name; host.scene.add(g);
  const clear = () => { for (const o of [...g.children]) { g.remove(o); o.traverse((x) => { x.geometry?.dispose?.(); x.material?.dispose?.(); }); } };
  return { g, clear, dispose: () => { clear(); host.scene.remove(g); } };
}
/** 线段：pos 为扁平 xyz（每 6 个一段）；colors 可选（每顶点 rgb），否则单色。 */
function lines(pos, color, { colors = null, opacity = 1, depthTest = true, order = 0 } = {}) {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (colors) geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const m = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: colors ? 0xffffff : color, vertexColors: !!colors, transparent: opacity < 1, opacity, depthTest }));
  m.frustumCulled = false; m.renderOrder = order; return m;
}
/** 三角面：pos 扁平 xyz（每 9 个一面），colors 每顶点 rgb。 */
function tris(pos, colors, { opacity = 1, color = 0xffffff, lit = false, side = THREE.DoubleSide, offset = 0 } = {}) {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (colors) geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  if (lit) geo.computeVertexNormals();
  const opts = { color, vertexColors: !!colors, side, transparent: opacity < 1, opacity, polygonOffset: !!offset, polygonOffsetFactor: -offset, polygonOffsetUnits: -offset };
  const m = new THREE.Mesh(geo, lit ? new THREE.MeshLambertMaterial(opts) : new THREE.MeshBasicMaterial(opts));
  m.frustumCulled = false; return m;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
/** 盒子批：items = [{x,y,z,sx,sy,sz,color}]。 */
function boxes(items, mat) {
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, Math.max(1, items.length));
  m.count = items.length; m.frustumCulled = false;
  items.forEach((b, i) => { _m.compose(_p.set(b.x, b.y, b.z), _q.identity(), _s.set(b.sx, b.sy, b.sz)); m.setMatrixAt(i, _m); if (b.color) m.setColorAt(i, b.color); });
  m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  return m;
}
const pushC = (arr, c) => arr.push(c.r, c.g, c.b);
/** 格的外轮廓线段（y 固定）。 */
const ringSegs = (out, pts, y) => { for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; out.push(a.x, y, a.z, b.x, y, b.z); } };

export const FACTORIES = {};

// ── 1. trigraph 增量插点 ───────────────────────────────────────────────────────
FACTORIES['p4a-triinsert'] = (host) => {
  const { g, clear, dispose } = groupLayer(host, 'p4a-triinsert');
  const RATE = 24, NEW = col('#ffd23f'), OLD = col('#e8eef2');
  let pts = [], tg = null, k = 0, acc = 0, added = [], count = 0;
  const reset = () => { tg = new TriGraph(200); k = 0; added = []; };
  const step = () => {
    if (!pts.length) return;
    if (k >= pts.length) { reset(); for (let i = 0; i < 12 && k < pts.length; i++) addTracked(tg, pts[k].x, pts[k++].z); }
    const p = pts[k++]; added = addTracked(tg, p.x, p.z).added;
  };
  const draw = () => {
    clear(); if (!tg) { count = 0; return; }
    const fresh = new Set(added.map(([a, b]) => (a < b ? a + ',' + b : b + ',' + a))), seen = new Set(), pos = [], cs = [];
    for (const t of tg.triangles()) for (let i = 0; i < 3; i++) {
      const a = t[i], b = t[(i + 1) % 3], key = a < b ? a + ',' + b : b + ',' + a;
      if (a < 3 || b < 3 || seen.has(key)) continue; seen.add(key);
      const P = pts[a - 3], Q = pts[b - 3], c = fresh.has(key) ? NEW : OLD;
      pos.push(P.x, P.y, P.z, Q.x, Q.y, Q.z); pushC(cs, c); pushC(cs, c);
    }
    if (pos.length) g.add(lines(pos, 0, { colors: cs, order: 6 }));
    count = seen.size;
  };
  return {
    refresh(w) {
      const L = Lh(host);
      pts = insertOrder(w).map((id) => { const c = w.cells[id]; return { x: c.cx, z: c.cz, y: top(w, id) * L + 0.04 }; });
      reset(); acc = 0; for (let i = 0; i < 16; i++) step(); draw();
    },
    update(dt) { acc += dt * RATE; let n = 0; while (acc >= 1) { acc -= 1; step(); n++; } if (n) draw(); },
    dispose, get count() { return count; },
  };
};

// ── 2. 三种纯格 ────────────────────────────────────────────────────────────────
FACTORIES['p4a-gridkinds'] = (host) => {
  const { g, clear, dispose } = groupLayer(host, 'p4a-gridkinds');
  const SIDE = { 6: col('#f2c14e'), 4: col('#7fd1ff'), 3: col('#ff8fa3') };
  let count = 0;
  return {
    refresh() {
      clear(); count = 0;
      ['hex', 'square', 'tri'].forEach((k, i) => {
        const grid = PURE_GRIDS[k].build(), [ox, oz] = P4A_SPOTS.kinds[i], sum = gridKindSummary(grid);
        const R = Math.max(...grid.cells.map((c) => Math.hypot(c.cx, c.cz))) || 1, s = 4.6 / R, pos = [], cs = [];
        for (const c of grid.cells) for (let e = 0; e < c.n; e++) {
          const a = c.pts[e], b = c.pts[(e + 1) % c.n], cc = SIDE[c.n] || SIDE[4];
          pos.push(ox + a.x * s, 0.06, oz + a.z * s, ox + b.x * s, 0.06, oz + b.z * s); pushC(cs, cc); pushC(cs, cc);
        }
        const m = lines(pos, 0, { colors: cs }); m.userData.summary = sum; g.add(m); count += grid.cells.length;
      });
    },
    update() {}, dispose, get count() { return count; },
  };
};

// ── 3. 无限格流式松弛 ──────────────────────────────────────────────────────────
FACTORIES['p4a-infinite'] = (host) => {
  const { g, clear, dispose } = groupLayer(host, 'p4a-infinite');
  const RAD = 3.2, RING = 1.1, ORBIT = 7, SPEED = 0.18, STEPS = 48;
  let stream = null, lattice = null, t = 0, shown = -1, count = 0, stats = null;
  const draw = (q) => {
    const th = (q / STEPS) * Math.PI * 2, focus = [Math.cos(th) * ORBIT, Math.sin(th) * ORBIT];
    const win = streamWindow(stream, { focus, radius: RAD, ring: RING, lattice }), dual = windowDual(win);
    const span = RAD + RING * lattice.spacing, s = 6.5 / span, [ox, oz] = P4A_SPOTS.infinite;
    const X = (x) => ox + (x - focus[0]) * s, Z = (z) => oz + (z - focus[1]) * s;
    const fin = [], raw = [], du = [];
    for (const P of win.finals) for (const qd of P.quads) for (let i = 0; i < 4; i++) {
      const a = P.pos.get(qd[i].id), b = P.pos.get(qd[(i + 1) % 4].id); if (!a || !b) continue;
      fin.push(X(a[0]), 0.07, Z(a[1]), X(b[0]), 0.07, Z(b[1]));
    }
    for (const P of win.raws) for (const qd of P.quads) for (let i = 0; i < 4; i++) {
      const a = qd[i], b = qd[(i + 1) % 4]; raw.push(X(a.x0), 0.05, Z(a.z0), X(b.x0), 0.05, Z(b.z0));
    }
    for (const f of dual.faces) for (let i = 0; i < f.pts.length; i++) { const a = f.pts[i], b = f.pts[(i + 1) % f.pts.length]; du.push(X(a[0]), 0.09, Z(a[1]), X(b[0]), 0.09, Z(b[1])); }
    clear();
    if (raw.length) g.add(lines(raw, 0x5b6770, { opacity: 0.7 }));
    if (fin.length) g.add(lines(fin, 0xf4f7f9));
    if (du.length) g.add(lines(du, 0x37d6c5, { opacity: 0.8 }));
    const ring = []; for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, b = (i + 1) / 48 * Math.PI * 2; ring.push(ox + Math.cos(a) * RAD * s, 0.08, oz + Math.sin(a) * RAD * s, ox + Math.cos(b) * RAD * s, 0.08, oz + Math.sin(b) * RAD * s); }
    g.add(lines(ring, 0xffd23f));
    stats = { finals: win.finals.length, raws: win.raws.length, evicted: win.evicted, cached: win.cached, dualFaces: dual.faces.length };
    count = (fin.length + raw.length) / 6; shown = q;
  };
  return {
    refresh() { stream = createInfiniteStream({ N: 3, passes: 30 }); lattice = patchLattice(stream); t = 0; shown = -1; draw(0); },
    update(dt) { if (!stream) return; t += dt; const q = Math.floor(t * SPEED * STEPS) % STEPS; if (q !== shown) draw(q); },
    dispose, get count() { return count; }, get stats() { return stats; },
  };
};

// ── 4. 径向 / 庭院补丁 ─────────────────────────────────────────────────────────
FACTORIES['p4a-radialpatch'] = (host) => {
  const { g, clear, dispose } = groupLayer(host, 'p4a-radialpatch');
  let count = 0;
  return {
    refresh(w) {
      clear(); count = 0; const L = Lh(host);
      flatSpots(w, { r: 2.2, k: 2 }).forEach((s, i) => {
        let res; try { res = fitTemplatePatch(w.grid, { template: i ? 'courtyard' : 'radial', x: s.x, z: s.z, radius: 2.2 }); } catch (e) { if (e instanceof RangeError) return; throw e; }
        const y = s.top * L, fresh = [], old = [], hole = [], holeSet = new Set(res.patch.holeCellIds);
        for (const id of res.patch.removedIds) ringSegs(old, w.cells[id].pts, y + 0.02);
        for (const id of res.patch.cellIds) { const c = res.cells[id]; if (holeSet.has(id)) continue; ringSegs(fresh, c.pts, y + 0.035); }
        for (const id of holeSet) { const c = res.cells[id]; for (let k = 1; k + 1 < c.n; k++) hole.push(c.pts[0].x, y + 0.03, c.pts[0].z, c.pts[k].x, y + 0.03, c.pts[k].z, c.pts[k + 1].x, y + 0.03, c.pts[k + 1].z); }
        if (old.length) g.add(lines(old, 0x8a949b, { opacity: 0.6 }));
        if (fresh.length) g.add(lines(fresh, 0xffffff, { order: 5 }));
        if (hole.length) g.add(tris(hole, null, { color: 0xe0b040, opacity: 0.55, offset: 2 }));
        count += res.patch.cellIds.length;
      });
    },
    update() {}, dispose, get count() { return count; },
  };
};

// ── 5. 图分带（曼陀罗）────────────────────────────────────────────────────────
FACTORIES['p4a-graphbands'] = (host) => {
  const { g, clear, dispose } = groupLayer(host, 'p4a-graphbands');
  const BAND = ['#ffd166', '#06d6a0', '#118ab2', '#ef476f', '#c77dff'].map(col), FRONT = col('#ffffff'), BRIDGE = col('#ff3b30');
  let G = null, bridges = null, comps = null, bfs = null, maxD = 0, edges = [], t = 0, shown = -1, count = 0;
  const S = 0.5;
  const draw = (d) => {
    clear(); const [ox, oz] = P4A_SPOTS.bands, pos = [], cs = [], dots = [], dcs = [];
    const P = (id) => G.pos.get(id), Y = 0.07; let lit = 0;
    for (const [a, b] of edges) {
      const da = bfs.depth.get(a), db = bfs.depth.get(b); if (da === undefined || db === undefined || Math.max(da, db) > d) continue;
      const key = a < b ? a + ',' + b : b + ',' + a, front = Math.max(da, db) === d && da !== db;
      const c = bridges.has(key) ? BRIDGE : front ? FRONT : BAND[Math.min(G.band.get(a), G.band.get(b)) % BAND.length];
      const pa = P(a), pb = P(b); pos.push(ox + pa[0] * S, Y, oz + pa[1] * S, ox + pb[0] * S, Y, oz + pb[1] * S); pushC(cs, c); pushC(cs, c); lit++;
    }
    for (const id of G.ids) { const dd = bfs.depth.get(id); if (dd === undefined || dd > d) continue; const p = P(id); dots.push(ox + p[0] * S, Y + 0.01, oz + p[1] * S); pushC(dcs, BAND[comps.comp.get(id) % BAND.length]); }
    if (pos.length) g.add(lines(pos, 0, { colors: cs, order: 5 }));
    if (dots.length) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(dots, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(dcs, 3)); const m = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.12, vertexColors: true })); m.frustumCulled = false; g.add(m); }
    count = lit; shown = d;
  };
  const depthAt = () => Math.min(maxD, 1 + Math.floor(t * 4) % (maxD + 8));
  return {
    refresh() {
      G = bandedGraph(); bridges = findBridges(G.ids, G.nb); comps = twoEdgeComponents(G.ids, G.nb, bridges); bfs = bfsLayers(G.ids, G.nb, G.center);
      maxD = Math.max(...bfs.depth.values()); edges = [];
      for (const a of G.ids) for (const b of G.nb(a)) if (a < b) edges.push([a, b]);
      t = 0; shown = -1; draw(depthAt());
    },
    update(dt) { if (!G) return; t += dt; const d = depthAt(); if (d !== shown) draw(d); },
    dispose, get count() { return count; },
  };
};

// ── 6. 岩岛五阶段 ──────────────────────────────────────────────────────────────
FACTORIES['p4a-rockstages'] = (host) => {
  const { g, clear, dispose } = groupLayer(host, 'p4a-rockstages');
  const SHOW = { blank: [], wire: ['lines', 'seams'], shaded: ['solid', 'lines', 'seams'], cuts: ['solid', 'lines', 'cuts'], solid: ['solid', 'cuts', 'blocks'] };
  const HOLD = 1.6;
  let parts = {}, sizes = {}, t = 0, stage = -1, count = 0;
  const apply = (s) => {
    stage = s; const name = ROCK_ISLAND_STAGES[s], on = new Set(SHOW[name] || []); count = 0;
    for (const [k, m] of Object.entries(parts)) { m.visible = on.has(k); if (m.visible) count += sizes[k]; }
  };
  const stageAt = () => 1 + Math.floor(t / HOLD) % (ROCK_ISLAND_STAGES.length - 1);   // blank 阶段没有可画的东西，循环 wire..solid
  return {
    refresh(w) {
      clear(); parts = {}; sizes = {}; const L = Lh(host), r = rockIslandStage(w, { cut: 0.5, L });
      g.position.y = 0.012;
      if (r.solid.position.length) { parts.solid = tris(r.solid.position, r.solid.color, { offset: 2 }); sizes.solid = r.solid.position.length / 9; }
      if (r.lines.length) { parts.lines = lines(r.lines, 0xf7f3e8, { order: 4 }); sizes.lines = r.lines.length / 6; }
      if (r.seams.length) { parts.seams = lines(r.seams, 0x3d3a36); sizes.seams = r.seams.length / 6; }
      if (r.cuts.position.length) { parts.cuts = lines(r.cuts.position, 0, { colors: r.cuts.color, order: 5 }); sizes.cuts = r.cuts.position.length / 6; }
      if (r.blocks.length) { parts.blocks = boxes(r.blocks.map((b) => ({ x: b.x, y: b.y + 0.12, z: b.z, sx: 0.24, sy: 0.24, sz: 0.24 })), new THREE.MeshLambertMaterial({ color: 0xffffff })); sizes.blocks = r.blocks.length; }
      for (const m of Object.values(parts)) g.add(m);
      t = 0; apply(stageAt());
    },
    update(dt) { t += dt; const s = stageAt(); if (s !== stage) apply(s); },
    dispose, get count() { return count; },
  };
};

// ── 7. 场面 surface nets 分身 ──────────────────────────────────────────────────
FACTORIES['p4a-fieldsurface'] = (host) => {
  const { g, clear, dispose } = groupLayer(host, 'p4a-fieldsurface');
  const LIFT = 3, SPEED = 0.2;
  let field = null, plan = null, t = 0, shown = -1, count = 0, mesh = null;
  const mat = () => new THREE.MeshLambertMaterial({ color: 0xeef0ea, side: THREE.DoubleSide });
  const build = (p) => {
    morphField(field, plan, p, { lift: LIFT });
    blurField(field, { passes: 2, radius: 1 });
    const m = surfaceNets(field), idx = [];
    for (let f = 0; f < m.quads.length; f += 4) idx.push(m.quads[f], m.quads[f + 1], m.quads[f + 2], m.quads[f], m.quads[f + 2], m.quads[f + 3]);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(m.positions, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(m.normals, 3)); geo.setIndex(idx);
    if (!mesh) { mesh = new THREE.Mesh(geo, mat()); mesh.frustumCulled = false; g.add(mesh); } else { mesh.geometry.dispose(); mesh.geometry = geo; }
    count = m.faces; shown = p;
  };
  const progress = () => { const u = (t * SPEED) % 2; return Math.round((u < 1 ? u : 2 - u) * 40) / 40; };
  return {
    refresh(w) {
      clear(); mesh = null;
      const L = w.cells.filter((c) => top(w, c.id) > 0); if (!L.length) { count = 0; return; }
      const minX = Math.min(...L.map((c) => c.cx)), minZ = Math.min(...L.map((c) => c.cz));
      const rock = new Map(), full = new Map();
      for (const c of L) {
        const k = Math.floor(c.cx - minX) + ',' + Math.floor(c.cz - minZ);
        rock.set(k, Math.max(rock.get(k) || 0, ground(w, c.id))); full.set(k, Math.max(full.get(k) || 0, top(w, c.id)));
      }
      const toBoxes = (m) => [...m].filter(([, h]) => h > 0).map(([k, h]) => { const [x, z] = k.split(',').map(Number); return { x, y: 0, z, w: 1, h, d: 1 }; });
      const from = toBoxes(rock), to = toBoxes(full);
      const W = Math.max(...to.map((b) => b.x)) + 1, D = Math.max(...to.map((b) => b.z)) + 1, H = Math.max(...to.map((b) => b.h));
      field = makeField([W + 3, H + LIFT + 3, D + 3]);
      rasterizeBoxes(field, to);                 // 先按终态写一遍校验盒子合法（morphField 每帧会清空重写）
      plan = chunkPlan(from, to, { chunk: 4, seed: 3 });
      const [ox, oz] = P4A_SPOTS.field, s = 12 / W;
      g.scale.setScalar(s); g.position.set(ox - (W / 2 + 1) * s, 0.05 - s, oz - (D / 2 + 1) * s);
      t = 0; shown = -1; build(progress());
    },
    update(dt) { if (!plan) return; t += dt; const p = progress(); if (p !== shown) build(p); },
    dispose, get count() { return count; },
  };
};

// ── 8. 混合透视对照卡 ──────────────────────────────────────────────────────────
FACTORIES['p4a-mixedpersp'] = (host) => {
  const { g, clear, dispose } = groupLayer(host, 'p4a-mixedpersp');
  let count = 0;
  return {
    refresh(w) {
      clear(); count = 0; const L = Lh(host);
      const tallC = w.cells.filter((c) => top(w, c.id) >= 6).sort((a, b) => top(w, b.id) - top(w, a.id) || a.id - b.id).slice(0, 6);
      if (!tallC.length) return;
      const land = w.cells.filter((c) => top(w, c.id) > 0), cx = land.reduce((s, c) => s + c.cx, 0) / land.length, cz = land.reduce((s, c) => s + c.cz, 0) / land.length;
      const { stock, mixed } = compareProjection({ eye: [cx + 22, 18, cz + 26], target: [cx, 1.5, cz], fov: 30, aspect: 1.4, k: 1 });
      const edges = (m) => tallC.map((c) => verticalEdge(m, c.cx, c.cz, 0, top(w, c.id) * L)).filter(Boolean);
      const E = { stock: edges(stock), mixed: edges(mixed) };
      const all = [...E.stock, ...E.mixed], xs = all.flatMap((e) => [e.bottomX, e.topX]), ys = all.flatMap((e) => [e.bottomY, e.topY]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const [ox, oz] = P4A_SPOTS.persp, HW = 1.9, HH = 1.5, BASE = 0.4 + HH, sc = Math.min((2 * HW - 0.4) / Math.max(1e-6, x1 - x0), (2 * HH - 0.4) / Math.max(1e-6, y1 - y0));
      const card = [], frame = [];
      const panel = (px, list, color) => {
        const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, seg = [];
        for (const e of list) seg.push(px + (e.bottomX - mx) * sc, BASE + (e.bottomY - my) * sc, oz + 0.02, px + (e.topX - mx) * sc, BASE + (e.topY - my) * sc, oz + 0.02);
        for (let i = 0; i + 1 < list.length; i++) { const a = list[i], b = list[i + 1]; seg.push(px + (a.bottomX - mx) * sc, BASE + (a.bottomY - my) * sc, oz + 0.015, px + (b.bottomX - mx) * sc, BASE + (b.bottomY - my) * sc, oz + 0.015); }
        g.add(lines(seg, color, { order: 7 })); count += list.length;
        const l = px - HW, r = px + HW, b = BASE - HH, t = BASE + HH;
        card.push(l, b, oz, r, b, oz, r, t, oz, l, b, oz, r, t, oz, l, t, oz);
        frame.push(l, b, oz + 0.01, r, b, oz + 0.01, r, b, oz + 0.01, r, t, oz + 0.01, r, t, oz + 0.01, l, t, oz + 0.01, l, t, oz + 0.01, l, b, oz + 0.01);
      };
      panel(ox - HW - 0.1, E.stock, 0xff5a4e); panel(ox + HW + 0.1, E.mixed, 0x58e07a);
      g.add(tris(card, null, { color: 0x1d2a33, opacity: 0.85 })); g.add(lines(frame, 0xf2f2f2));
      const tie = []; for (const c of tallC) tie.push(c.cx, top(w, c.id) * L, c.cz, ox, BASE + HH, oz);
      g.add(lines(tie, 0xffffff, { opacity: 0.25 }));
    },
    update() {}, dispose, get count() { return count; },
  };
};

// ── 9. 浮力色带 ────────────────────────────────────────────────────────────────
FACTORIES['p4a-floatbands'] = (host) => {
  let bands = null, acc = 0, count = 0;
  const STEPS_PER_SEC = 30;
  const findLand = () => { let m = null; host.scene.traverse((o) => { if (!m && o.isMesh && !o.userData.p4aFloat && !o.userData.isBacklitRim && o.geometry?.getAttribute?.('aEdge')) m = o; }); return m; };
  const drop = () => { if (bands) { bands.dispose(); bands = null; } count = 0; };
  return {
    refresh() {
      drop(); const src = findLand(); if (!src) return;
      src.updateMatrixWorld?.(true);
      bands = createFieldBands({ view: { worldMesh: src, scene: host.scene }, size: 64 });
      bands.mesh.userData.p4aFloat = true; bands.mesh.matrixAutoUpdate = false; bands.mesh.matrix.copy(src.matrixWorld);
      bands.material.polygonOffset = true; bands.material.polygonOffsetFactor = -1; bands.material.polygonOffsetUnits = -2;
      acc = 0; bands.advance(4); count = bands.tris;
    },
    update(dt) { if (!bands) return; acc += dt * STEPS_PER_SEC; const n = Math.floor(acc); if (n > 0) { acc -= n; bands.advance(n); } },
    dispose: drop, get count() { return count; },
  };
};

// ── 10. 顶点对偶脉冲 ───────────────────────────────────────────────────────────
FACTORIES['p4a-vertexdual'] = (host) => {
  let ov = null, t = 0;
  const drop = () => { ov?.dispose(); ov = null; };
  const verts = () => { let n = 0; ov?.group.traverse((o) => { n += o.geometry?.attributes?.position?.count || 0; }); return n; };
  // vertexDual 限 10000 点，而整张格网（含海面）可超出：只把陆格及其角点重编号成紧凑子网交给覆盖层。
  // 覆盖层本来就跳过 top<=0 的格，结果与全网相同；格 id 不变，w.top(c) 照旧读共享 World。
  const landView = (w) => {
    const verts = [], remap = new Map(), cells = [];
    for (const c of w.cells) {
      if (top(w, c.id) <= 0) continue;
      cells.push({ ...c, pts: c.pts.map((p) => { let q = remap.get(p.id); if (!q) { q = { ...p, id: verts.length }; verts.push(q); remap.set(p.id, q); } return q; }) });
    }
    const grid = Object.create(w.grid); Object.defineProperties(grid, { cells: { value: cells }, verts: { value: verts } });
    return Object.create(w, { cells: { value: cells }, grid: { value: grid } });
  };
  let src = null;
  return {
    refresh(w) {
      if (!ov || src !== w) { drop(); src = w; ov = new VertexDualOverlay(landView(w), host.scene, { levelHeight: Lh(host) }); }
      ov.group.visible = true; ov.version = -1; t = 0; ov.update(t);
    },
    update(dt) { if (!ov) return; t += dt; ov.update(t); },
    dispose: drop, get count() { return ov ? verts() : 0; },
  };
};

// ── 11. 重心 gizmo ─────────────────────────────────────────────────────────────
FACTORIES['p4a-barygizmo'] = (host) => {
  let gz = null;
  const drop = () => { gz?.dispose(); gz = null; };
  return {
    refresh(w) {
      drop(); const c = gizmoCell(w); if (!c) return;
      gz = new BaryGizmo({ scene: host.scene, levelHeight: Lh(host) }, w, { cell: c });
    },
    update(dt) { gz?.update(dt); },
    dispose: drop, get count() { return gz ? gz.group.children.length : 0; }, get stats() { return gz?.stats ?? null; },
  };
};

// ── 12. WFC 槽位回放 + 修复 ────────────────────────────────────────────────────
FACTORIES['p4a-wfctrace'] = (host) => {
  const { g, clear, dispose } = groupLayer(host, 'p4a-wfctrace');
  const FRAME = 0.22, HOLD = 2.5, PIPE = col('#f5f7fa'), RED = col('#ff4136'), PILL = col('#5fb3ff');
  const tiles = Array.from({ length: 16 }, (_, i) => ({ id: '4:' + i, edges: [0, 1, 2, 3].map((e) => (i >> e) & 1) }));
  const byId = new Map(tiles.map((t) => [t.id, t]));
  let sub = null, cellsById = null, yOf = null, trace = [], final = null, repaired = null, t = 0, shown = -1, count = 0;
  const pipes = (tilesOf, redSet, pos, cs) => {
    for (const c of sub.cells) {
      const id = tilesOf(c.id); if (!id) continue; const tl = byId.get(id), y = yOf.get(c.id), cc = redSet?.has(c.id) ? RED : PIPE;
      for (let e = 0; e < c.n; e++) if (tl.edges[e]) { const a = c.pts[e], b = c.pts[(e + 1) % c.n]; pos.push(c.cx, y, c.cz, (a.x + b.x) / 2, y, (a.z + b.z) / 2); pushC(cs, cc); pushC(cs, cc); }
    }
  };
  const draw = (f) => {
    clear(); const pos = [], cs = []; count = 0;
    if (f < trace.length) {
      const dom = trace[f].domains, pill = [];
      pipes((id) => (dom[id]?.length === 1 ? dom[id][0] : null), null, pos, cs);
      for (const c of sub.cells) { const n = dom[c.id]?.length ?? 0; if (n > 1) { pill.push({ x: c.cx, y: yOf.get(c.id) + n * 0.04, z: c.cz, sx: 0.14, sy: n * 0.08, sz: 0.14, color: PILL }); } }
      if (pill.length) g.add(boxes(pill, new THREE.MeshBasicMaterial({ color: 0xffffff }))); count += pill.length;
    } else {
      const red = repaired?.ok ? new Set(repaired.changedCells) : null, tl = repaired?.ok ? repaired.tiles : final;
      pipes((id) => tl[id], red, pos, cs);
      if (red) { const ring = []; for (const id of red) ringSegs(ring, cellsById.get(id).pts, yOf.get(id) + 0.01); if (ring.length) g.add(lines(ring, 0xff4136, { order: 6 })); }
    }
    if (pos.length) g.add(lines(pos, 0, { colors: cs, order: 5 })); count += pos.length / 6; shown = f;
  };
  const frameAt = () => { const cyc = trace.length * FRAME + HOLD, u = t % cyc; return u < trace.length * FRAME ? Math.floor(u / FRAME) : trace.length; };
  return {
    refresh(w) {
      const L = Lh(host), ids = wfcRegion(w), set = new Set(ids);
      if (!ids.length) { sub = null; trace = []; final = null; repaired = null; clear(); count = 0; return; }
      sub = { cells: ids.map((id) => { const c = w.cells[id]; return { id, n: c.n, pts: c.pts, cx: c.cx, cz: c.cz, edgeNeighbors: c.edgeNeighbors.map((n) => (set.has(n) ? n : -1)) }; }) };
      cellsById = new Map(sub.cells.map((c) => [c.id, c])); yOf = new Map(ids.map((id) => [id, top(w, id) * L + 0.05]));
      const fits = new Map(); for (const s of gridEdgeSlots(sub, w)) fits.set(s.cell + ':' + s.edge, s.fits);
      const allowed = {};
      for (const c of sub.cells) allowed[c.id] = tiles.filter((tl) => tl.edges.length === c.n && tl.edges.every((b, e) => !b || fits.get(c.id + ':' + e))).map((tl) => tl.id);
      const res = solveWFC(sub, { tiles, seed: 7, allowed, traceLimit: 200 });
      trace = res.trace || []; final = res.ok ? res.tiles : {}; repaired = null;
      if (res.ok) {
        const mid = sub.cells.reduce((a, b) => (allowed[b.id].length > allowed[a.id].length ? b : a));
        const alt = allowed[mid.id].filter((id) => id !== final[mid.id]).sort((a, b) => byId.get(b).edges.reduce((s, x) => s + x, 0) - byId.get(a).edges.reduce((s, x) => s + x, 0))[0];
        if (alt) repaired = repairWFC(sub, { tiles, current: final, edits: { [mid.id]: alt }, seed: 7 });
      }
      t = 0; shown = -1; draw(frameAt());
    },
    update(dt) { if (!sub) return; t += dt; const f = frameAt(); if (f !== shown) draw(f); },
    dispose, get count() { return count; },
  };
};

// ── 13. 管道 tileset 修复 ──────────────────────────────────────────────────────
FACTORIES['p4a-piperepair'] = (host) => {
  const { g, clear, dispose } = groupLayer(host, 'p4a-piperepair');
  const S = 0.5, SHOW = 1.4, ITER = 0.6, SEEDS = [6, 15, 1, 14, 3, 10];
  let spot = null, base = 0, seedK = 0, state = null, phase = 'show', clock = 0, count = 0, ver = 0;
  const regen = () => { const seed = SEEDS[seedK % SEEDS.length]; state = pipeGenerate({ library: 'normal', steps: 40, seed, corrupt: 0.3 }); phase = 'show'; clock = 0; };
  const draw = () => {
    clear(); count = 0; if (!spot) return;
    const { g: G, lib } = state, ox = spot.x - (G.W * S) / 2, oz = spot.z - (G.D * S) / 2;
    g.add(boxes([{ x: spot.x, y: base + 0.03, z: spot.z, sx: G.W * S + 0.2, sy: 0.06, sz: G.D * S + 0.2 }], new THREE.MeshLambertMaterial({ color: 0x9aa3a8 })));
    const at = (x, y, z) => [ox + (x + 0.5) * S, base + 0.06 + (y + 0.5) * S, oz + (z + 0.5) * S], pipe = [];
    for (let y = 0; y < G.H; y++) for (let z = 0; z < G.D; z++) for (let x = 0; x < G.W; x++) {
      const i = pipeIdx(G, x, y, z); if (!G.cells[i] || G.mod[i] < 0) continue;
      const [px, py, pz] = at(x, y, z), mask = lib[G.mod[i]].mask; pipe.push({ x: px, y: py, z: pz, sx: 0.16, sy: 0.16, sz: 0.16 });
      for (let d = 0; d < 6; d++) if (mask & (1 << d)) { const v = PIPE_DIRS[d]; pipe.push({ x: px + v.x * S / 4, y: py + v.y * S / 4, z: pz + v.z * S / 4, sx: v.x ? S / 2 : 0.09, sy: v.y ? S / 2 : 0.09, sz: v.z ? S / 2 : 0.09 }); }
      count++;
    }
    if (pipe.length) g.add(boxes(pipe, new THREE.MeshLambertMaterial({ color: 0xf4f4f0 })));
    const leaks = findLeaks(G, lib), seen = new Set(), red = [];
    for (const l of leaks) { if (seen.has(l.a)) continue; seen.add(l.a); const x = l.a % G.W, z = Math.floor(l.a / G.W) % G.D, y = Math.floor(l.a / (G.W * G.D)), [px, py, pz] = at(x, y, z); red.push({ x: px, y: py, z: pz, sx: S * 0.92, sy: S * 0.92, sz: S * 0.92 }); }
    if (red.length) g.add(boxes(red, new THREE.MeshBasicMaterial({ color: 0xff3b30, wireframe: true })));
    state.leaks = leaks.length; state.largest = largestComponent(G, lib); ver++;
  };
  return {
    refresh(w) {
      const s = flatSpots(w, { r: 2.2, k: 3 })[2] ?? flatSpots(w, { r: 1.6, k: 1 })[0];
      spot = s || null; base = s ? s.top * Lh(host) : 0; seedK = 0; regen(); draw();
    },
    update(dt) {
      if (!spot) return; clock += dt;
      if (phase === 'show' && clock >= SHOW) { phase = 'repair'; clock = 0; }
      else if (phase === 'repair' && clock >= ITER) {
        clock = 0; const r = pipeRepair(state.g, state.lib, { maxIter: 1 }); state.iters = (state.iters || 0) + 1;
        if (r.leaks === 0 || state.iters >= 12) phase = 'done'; draw();
      } else if (phase === 'done' && clock >= SHOW) { seedK++; regen(); draw(); }
    },
    dispose, get count() { return count; }, get stats() { return state ? { leaks: state.leaks, largest: state.largest, phase } : null; },
  };
};

// ── 14. 导航可见性 ─────────────────────────────────────────────────────────────
FACTORIES['p4a-visibility'] = (host) => {
  let ov = null;
  const drop = () => { if (ov) { ov.dispose(); host.scene.remove(ov.group); ov = null; } };
  return {
    refresh(w) {
      if (!ov || ov.world !== w) { drop(); ov = new VisibilityOverlay(w, { levelHeight: Lh(host) }); host.scene.add(ov.group); }
      ov.version = -1; ov.setVisible(true);
    },
    update() {}, dispose: drop,
    get count() { return ov ? (ov.lines.geometry.attributes.position?.count || 0) / 2 : 0; },
  };
};

// ── 15/16. 世界代理上重建地形（软法线 / 地层线共用）──────────────────────────
function buildProxyTerrain(w, L, { collide = false } = {}) {
  const proxy = Object.create(w); if (collide) proxy.terrainCollide = true;
  const mw = new MeshWriter(); buildTerrain(mw, proxy, { L, shape: shapeTerrain(proxy) });
  return { mw, proxy };
}
FACTORIES['p4a-softnormals'] = (host) => {
  const { g, clear, dispose } = groupLayer(host, 'p4a-softnormals');
  const LEN = 0.22, MIN = 2 * Math.PI / 180, CAP = 2400, LO = col('#4aa3ff'), HI = col('#ff9a3c');
  let count = 0;
  return {
    refresh(w) {
      clear(); count = 0;
      const { mw } = buildProxyTerrain(w, Lh(host)), { normal } = mw.normals(), P = mw.pos, T = P.length / 9, seen = new Set(), hits = [];
      for (let t = 0; t < T; t++) {
        const o = t * 9, ux = P[o + 3] - P[o], uy = P[o + 4] - P[o + 1], uz = P[o + 5] - P[o + 2], vx = P[o + 6] - P[o], vy = P[o + 7] - P[o + 1], vz = P[o + 8] - P[o + 2];
        let fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx; const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
        for (let v = 0; v < 3; v++) {
          const q = o + v * 3, nx = normal[q], ny = normal[q + 1], nz = normal[q + 2];
          const ang = Math.acos(Math.max(-1, Math.min(1, nx * fx + ny * fy + nz * fz))); if (ang < MIN) continue;
          const key = Math.round(P[q] * 500) + ',' + Math.round(P[q + 1] * 500) + ',' + Math.round(P[q + 2] * 500) + '|' + Math.round(nx * 50) + ',' + Math.round(ny * 50) + ',' + Math.round(nz * 50);
          if (seen.has(key)) continue; seen.add(key); hits.push([P[q], P[q + 1], P[q + 2], nx, ny, nz, ang]);
        }
      }
      const stride = Math.max(1, Math.ceil(hits.length / CAP)), pos = [], cs = [], tmp = new THREE.Color();
      for (let i = 0; i < hits.length; i += stride) {
        const [x, y, z, nx, ny, nz, a] = hits[i]; pos.push(x, y, z, x + nx * LEN, y + ny * LEN, z + nz * LEN);
        tmp.copy(LO).lerp(HI, Math.min(1, a / (Math.PI / 4))); pushC(cs, tmp); pushC(cs, tmp);
      }
      if (pos.length) g.add(lines(pos, 0, { colors: cs, order: 4 }));
      count = pos.length / 6;
    },
    update() {}, dispose, get count() { return count; },
  };
};
FACTORIES['p4a-strata'] = (host) => {
  const { g, clear, dispose } = groupLayer(host, 'p4a-strata');
  let count = 0;
  return {
    refresh(w) {
      clear(); count = 0;
      const { proxy } = buildProxyTerrain(w, Lh(host), { collide: true }), surf = proxy.terrainSurface;
      if (!surf) return;
      const segs = surfaceSegments(surf, { verticals: false, rims: false }), pos = [];
      for (const [a, b] of segs) pos.push(a[0], a[1], a[2], b[0], b[1], b[2]);
      if (pos.length) g.add(lines(pos, 0x3b2f2a, { order: 4 }));
      count = segs.length;
    },
    update() {}, dispose, get count() { return count; },
  };
};

// ── 17. 世界空间色斑图集 + 崖肩舌 ──────────────────────────────────────────────
FACTORIES['p4a-blotchatlas'] = (host) => {
  const { g, clear, dispose } = groupLayer(host, 'p4a-blotchatlas');
  const SUB = 3, MIN_COVER = 0.18, MOSS = col('#8fae5a'), TONGUE = col(TONGUE_DEFAULTS.color), SEG = 4;
  let count = 0;
  return {
    refresh(w) {
      clear(); count = 0; const L = Lh(host);
      const atlas = createBlotchAtlasData({ size: 128 }), sample = (u, v) => sampleBlotchAtlas(atlas, u, v);
      const rim = buildBlotchRimField(w, { levelHeight: L, index: host.index?.cellAt ? host.index : null });
      const topPos = [], topCol = [], tonPos = [], tonCol = [], tmp = new THREE.Color();
      const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u });
      for (const c of w.cells) {
        const h = top(w, c.id); if (h <= 0) continue; const y = h * L;
        // 顶面子面片：四边格双线性 SUB×SUB；其他格按扇三角各自一片
        const quads = [];
        if (c.n === 4) {
          const [A, B, C, D] = c.pts, at = (u, v) => { const p = lerp(A, B, u), q = lerp(D, C, u); return lerp(p, q, v); };
          for (let i = 0; i < SUB; i++) for (let j = 0; j < SUB; j++) quads.push([at(i / SUB, j / SUB), at((i + 1) / SUB, j / SUB), at((i + 1) / SUB, (j + 1) / SUB), at(i / SUB, (j + 1) / SUB)]);
        } else for (let k = 0; k < c.n; k++) { const a = c.pts[k], b = c.pts[(k + 1) % c.n], m = { x: c.cx, z: c.cz }; quads.push([m, a, b, m]); }
        for (const q of quads) {
          const mx = (q[0].x + q[1].x + q[2].x + q[3].x) / 4, mz = (q[0].z + q[1].z + q[2].z + q[3].z) / 4;
          const r = blotchRimTint(atlas, rim, [mx, y, mz], [0, 1, 0]); if (r.coverage < MIN_COVER) continue;
          tmp.copy(MOSS).multiply(new THREE.Color(r.tint[0], r.tint[1], r.tint[2]));
          const Y = y + 0.022;
          for (const k of [0, 1, 2, 0, 2, 3]) { topPos.push(q[k].x, Y, q[k].z); pushC(topCol, tmp); }
          count++;
        }
        // 崖肩舌：本格比邻格高的边，沿边分段按 tongueAmount 垂下
        for (let e = 0; e < c.n; e++) {
          const nb = c.edgeNeighbors[e], hn = nb >= 0 ? top(w, nb) : 0; if (hn >= h) continue;
          const a = c.pts[e], b = c.pts[(e + 1) % c.n], drop = (h - hn) * L;
          let ox = (a.x + b.x) / 2 - c.cx, oz = (a.z + b.z) / 2 - c.cz; const ol = Math.hypot(ox, oz) || 1; ox = ox / ol * 0.015; oz = oz / ol * 0.015;
          for (let s = 0; s < SEG; s++) {
            const p = lerp(a, b, s / SEG), q = lerp(a, b, (s + 1) / SEG), mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2;
            const amt = tongueAmount(sample, mx, mz, { lobe: TONGUE_DEFAULTS.lobe, swirlUV });
            const len = Math.min(drop, TONGUE_DEFAULTS.depth * amt);
            if (len < 0.03 || !tongueWallMask({ below: len * 0.5, amt, normalY: 0 })) continue;
            const y0 = y - len, Y = y + 0.01;
            for (const [X, YY, Z] of [[p.x, Y, p.z], [q.x, Y, q.z], [q.x, y0, q.z], [p.x, Y, p.z], [q.x, y0, q.z], [p.x, y0, p.z]]) { tonPos.push(X + ox, YY, Z + oz); pushC(tonCol, TONGUE); }
            count++;
          }
        }
      }
      if (topPos.length) g.add(tris(topPos, topCol, { opacity: 0.9, offset: 2 }));
      if (tonPos.length) g.add(tris(tonPos, tonCol, { opacity: 0.92, offset: 2 }));
    },
    update() {}, dispose, get count() { return count; },
  };
};

// ── 18. 岛生成器分阶段计时可视化（1448039167057879048） ────────────────────────────
// island-stages-c09.html?mode=talk 的六层错峰计时搬到小镇真实陆格上：每轮按 roundSeed 从陆格格心里抽一批间距均匀的点，
// 高度 = 格的 top 层；delaunaySteps 逐点插入（帐篷 = 连向超级三角形三远点的边）→ 点阵 → 崖线逐笔线稿 → 共享边线网 → 等高线 → AO/软阴影着色，
// createLayerTimeline 自动推进，4 轮换一批点。
FACTORIES['p4a-islandviz'] = (host) => {
  const { g, clear, dispose } = groupLayer(host, 'p4a-islandviz');
  const LAYERS = [['tent', 1.6], ['lattice', 2.4], ['strokes', 5], ['net', 3], ['contour', 2], ['color', 3.5]];
  const TL = createLayerTimeline(LAYERS.map(([name, duration]) => ({ name, duration })), { rounds: 4 });
  const SUN = { x: -0.7, y: 0.55, z: -0.45 }, TARGET = 170, TENT = 4, FPS = 15;
  const PAL = { sand: '#9fb7a6', grass: '#88a99a', moss: '#7d9a99', rock: '#8e9bb8', cliff: '#7a86a6' };
  let w = null, cand = [], cellArea = 0, L = 0.5, t = 0, key = '', count = 0, last = null;
  const islands = new Map();
  const polyArea = (c) => { let a = 0; for (let i = 0; i < c.pts.length; i++) { const p = c.pts[i], q = c.pts[(i + 1) % c.pts.length]; a += p.x * q.z - q.x * p.z; } return Math.abs(a) / 2; };
  const hash = (id, seed) => { let h = (id * 2654435761 + seed * 40503) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; return (h ^ (h >>> 13)) >>> 0; };
  const island = (round) => {
    if (islands.has(round)) return islands.get(round);
    const seed = roundSeed(7, round), d0 = 0.8 * Math.sqrt((cand.length * cellArea) / TARGET), picked = [];
    for (const c of [...cand].sort((a, b) => hash(a.id, seed) - hash(b.id, seed) || a.id - b.id)) {
      if (picked.length >= TARGET) break;
      if (picked.every((p) => Math.hypot(p.cx - c.cx, p.cz - c.cz) >= d0)) picked.push(c);
    }
    // 原版按 x 排序后插入：三角网从一侧一条条长过去
    const pts = picked.sort((a, b) => a.cx - b.cx || a.cz - b.cz || a.id - b.id).map((c, i) => ({ x: c.cx, z: c.cz, index: i, cell: c.id }));
    const n = pts.length, heights = pts.map((p) => top(w, p.cell)), lift = (i) => heights[i] * L + 0.06;
    let I = { seed, pts, n, heights, lift, D: null, tris: [], edges: [], feat: [], cont: [], faces: null, report: null, rv: {} };
    if (n >= 3) {
      const D = delaunaySteps(pts, { span: 2.2 }), maxE = 3 * d0;
      // 去掉凸包上跨水的长条三角：真实陆格之间留出海峡
      const tris = D.final.filter((t3) => [0, 1, 2].every((e) => { const a = pts[t3[e]], b = pts[t3[(e + 1) % 3]]; return Math.hypot(a.x - b.x, a.z - b.z) <= maxE; }));
      const levels = triLevels(tris, heights), adj = triAdjacency(tris);
      const ao = faceAO(pts, tris, levels, { L }), sh = faceShadow(pts, tris, levels, SUN, { L });
      const feat = [];
      for (const c of cliffEdges(tris, levels, adj)) {
        const A = pts[c.a], B = pts[c.b], y = (h) => h * L + 0.06;
        feat.push([[A.x, y(c.hi), A.z], [B.x, y(c.hi), B.z]]);
        if (c.hi > c.lo) { feat.push([[A.x, y(c.lo), A.z], [B.x, y(c.lo), B.z]]); feat.push([[A.x, y(c.lo), A.z], [A.x, y(c.hi), A.z]]); }
      }
      const maxH = Math.max(...heights), iso = []; for (let h = 0.5; h < maxH; h += 1) iso.push(h);
      I = { ...I, D, tris, levels, adj, ao, sh, feat, edges: edgesOf(tris), cont: contourSegments(pts, tris, heights, iso), maxH, report: meshReport(pts, tris) };
    }
    islands.set(round, I); return I;
  };
  const reveal = (I, name, segs, maxPoints, duration) => {
    if (!(name in I.rv)) {
      const strokes = chainSegments(segs, { eps: 1e-3, maxPoints });
      try { I.rv[name] = strokes.length ? createStrokeReveal3D({ strokes, duration, stagger: 0.75, order: 'random', seed: I.seed, ease: 'smooth' }) : null; } catch { I.rv[name] = null; }
    }
    return I.rv[name];
  };
  const P3 = (I, i) => [I.pts[i].x, I.lift(i), I.pts[i].z];
  const draw = (st) => {
    clear(); count = 0; const I = island(st.round); last = { round: st.round, seed: I.seed, layer: st.layer, norm: +st.norm.toFixed(3), points: I.n, tris: I.tris.length };
    if (I.n < 3) return;
    const seg = [], segC = [], add = (a, b, c) => { seg.push(...a, ...b); pushC(segC, c); pushC(segC, c); count++; };
    const shownPts = st.layer === 'tent' ? Math.max(1, Math.min(I.n, Math.round(st.norm * I.n))) : I.n;
    // 点阵：已插入的点（帐篷层逐个出现，之后各层都保留作底）
    const dots = []; for (let i = 0; i < shownPts; i++) dots.push(...P3(I, i));
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(dots, 3));
    const pm = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xe8e8e8, size: 0.14 })); pm.frustumCulled = false; g.add(pm); count += shownPts;
    if (st.layer === 'tent') {
      // D.steps[k]：插入 k 个点后的三角集合（含超级三角形顶点 n..n+2）；连向远点的边截成 TENT 长的"帐篷绳"
      const GREY = col('#9a9a9a'), SUPER = col('#d6c76a');
      let superEdges = 0;
      for (const [a, b] of edgesOf(I.D.steps[shownPts])) {
        if (a < I.n && b < I.n) { add(P3(I, a), P3(I, b), GREY); continue; }
        superEdges++; if (a >= I.n && b >= I.n) continue;
        const r = a < I.n ? a : b, s = I.D.all[a < I.n ? b : a], p = P3(I, r), dx = s.x - p[0], dz = s.z - p[2], len = Math.hypot(dx, dz) || 1, k = Math.min(1, TENT / len);
        add(p, [p[0] + dx * k, 0.06, p[2] + dz * k], SUPER);
      }
      last.superEdges = superEdges;
    } else if (st.layer === 'lattice') {
      const C = col('#a0a0a0'); for (const [a, b] of I.edges) add(P3(I, a), P3(I, b), C);
    } else if (st.layer === 'strokes' || st.layer === 'net') {
      const net = st.layer === 'net', rv = net ? reveal(I, 'net', I.edges.map(([a, b]) => [P3(I, a), P3(I, b)]), 5, 2.6) : reveal(I, 'strokes', I.feat, 8, 4.2);
      const C = col(net ? '#ebebeb' : '#ffffff');
      if (rv) { for (const s of rv.sampleAt(st.local)) for (let i = 1; i < s.points.length; i++) add(s.points[i - 1], s.points[i], C); const sa = rv.statsAt(st.local); last.drawn = +sa.ratio.toFixed(3); last.strokes = rv.strokeCount; }
    } else if (st.layer === 'contour') {
      // 等高线按层自下而上逐档出现
      const C = col('#d2e1e1'), upto = 0.5 + st.norm * I.maxH;
      for (const [a, b, h] of I.cont) if (h <= upto) add([a[0], h * L + 0.06, a[1]], [b[0], h * L + 0.06, b[1]], C);
    } else {
      const pos = [], cs = [], { tris: T, levels, ao, sh, pts } = I, sl = Math.hypot(SUN.x, SUN.y, SUN.z);
      T.forEach((t3, k) => {
        const lv = levels[k], y = lv * L + 0.05, base = col(lv <= 0 ? PAL.sand : lv >= 7 ? PAL.rock : lv >= 4 ? PAL.moss : PAL.grass).multiplyScalar((0.6 + 0.4 * ao[k]) * (0.72 + 0.28 * sh[k]) * 1.12);
        for (const i of t3) { pos.push(pts[i].x, y, pts[i].z); pushC(cs, base); }
        count++;
        for (let e = 0; e < 3; e++) {
          const o = I.adj[k][e], lo = o < 0 ? 0 : levels[o]; if (lo >= lv) continue;
          const A = pts[t3[e]], B = pts[t3[(e + 1) % 3]], ex = B.x - A.x, ez = B.z - A.z, el = Math.hypot(ex, ez) || 1;
          const lam = Math.max(0, Math.abs(ez / el * SUN.x - ex / el * SUN.z) / sl), c = col(PAL.cliff).multiplyScalar((0.62 + 0.38 * lam) * (0.66 + 0.34 * ao[k]));
          const yl = lo * L + 0.05;
          pos.push(A.x, y, A.z, B.x, y, B.z, B.x, yl, B.z, A.x, y, A.z, B.x, yl, B.z, A.x, yl, A.z); for (let j = 0; j < 6; j++) pushC(cs, c);
          count++;
        }
      });
      if (pos.length) g.add(tris(pos, cs, { offset: 2 }));
    }
    if (seg.length) g.add(lines(seg, 0, { colors: segC, order: 6 }));
  };
  const frame = () => {
    const st = TL.at(t), k = `${st.round}:${st.layer}:${st.layer === 'lattice' || st.layer === 'color' ? 0 : Math.floor(st.local * FPS)}`;
    if (k !== key) { key = k; draw(st); }
  };
  return {
    refresh(world) {
      w = world; L = Lh(host); islands.clear(); key = ''; t = 0; last = null;
      cand = w.cells.filter((c) => top(w, c.id) > 0);
      if (cand.length < 3) { cand = []; clear(); count = 0; return; }
      cellArea = cand.reduce((s, c) => s + polyArea(c), 0) / cand.length;
      frame();
    },
    update(dt) { if (!cand.length) return; t += dt; frame(); },
    dispose, get count() { return count; }, get stats() { return last; },
  };
};
