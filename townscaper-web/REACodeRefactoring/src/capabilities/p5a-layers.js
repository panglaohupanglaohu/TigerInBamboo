/**
 * p5a-layers.js — P5「能力线加厚」批 a 的显示层工厂（主线程，可 import three）。
 * 每个工厂直接调 R 里已重构、已有演示页的模块（见 p5a.js 各条 modules），只往场景加叠层几何；
 * 需要写体素的模块一律跑在 stagedWorld 暂存列上，原 World 不动：
 *   p5a-sphereinsert sphere/stereo-insert-c06.js createInsertionReplay / liftToSphere + planet-town stereoUnproject → 陆格逐点插入
 *   p5a-unitshadow   core/unit-shadow.js unitShadow → 6 个探针单位跳跃软影
 *   p5a-steelreveal  build/steel-frame-edit.js planSteelReveal / frameCollisions → 抽层后钢架逐根长出
 *   p5a-cage         terrain/cage-c09.js cageSlice / cageWallPoint / cageCollider → 崖肩形变切片 + 推出探针
 *   p5a-rockforms    terrain/rockforms-c09.js leaningRidge / pillar / capSlab + core/rock-topology.js → 岩脊岩柱岩盖
 *   p5a-caves        badnorth/island-caves.js caveSupply / carveBadNorthCaves + light/cave-light.js → 穿山洞
 *   p5a-prefab       tests/fixtures/g5-prefab.mjs forcePrefab（module-patch / module-search / wfc）→ 补丁缝入 + 3D prefab
 *   p5a-adjacency    core/adjacency.js buildFitTable / whichFits / selfCheck → 墙片边界边能拼哪些
 *   p5a-rarefeature  terrain/features.js addFeatures / forceChurch → 稀有特征逐个冒出 + 强制教堂
 *   p5a-frontier     core/frontier-candidates.js expandFrontier → 双锋面放置 + 导航图互连
 */
import * as THREE from 'three';
import { createInsertionReplay, liftToSphere } from '../sphere/stereo-insert-c06.js';
import { stereoUnproject } from '../sphere/planet-town.js';
import { unitShadow, LIGHT_DIR } from '../core/unit-shadow.js';
import { planSteelReveal, normalizeSteelEdits, stagedWorld, applySteelEdits, frameCollisions, segmentKey } from '../build/steel-frame-edit.js';
import { cageSlice, cageWallPoint, cageCollider } from '../terrain/cage-c09.js';
import { MeshWriter } from '../core/meshwriter.js';
import { buildTerrain } from '../terrain/terrainmesh.js';
import { shapeTerrain } from '../terrain/shape.js';
import { leaningRidge, pillar, capSlab, capUndersideArea } from '../terrain/rockforms-c09.js';
import { rockTopology } from '../core/rock-topology.js';
import { MAX_LEVEL } from '../core/world.js';
import { caveSupply, carveBadNorthCaves } from '../badnorth/island-caves.js';
import { planCaveLight, caveShadeAt } from '../light/cave-light.js';
import { forcePrefab } from '../../tests/fixtures/g5-prefab.mjs';
import { finishGrid, signedArea } from '../core/grid.js';
import { decorateCells } from '../core/spatial.js';
import { buildFitTable, whichFits, selfCheck } from '../core/adjacency.js';
import { addFeatures, forceChurch } from '../terrain/features.js';
import { expandFrontier } from '../core/frontier-candidates.js';
import { top } from './ops.js';
import { flatSpots } from './p4a.js';
import { landCenters, shadowWalks, steelSites, cageSites, rockformSites, featureSites, frontierCells, wallModuleCells } from './p5a.js';

const Lh = (host) => host.levelHeight ?? 0.5;
const col = (hex) => new THREE.Color(hex);
const clamp01 = (x) => Math.max(0, Math.min(1, x));
function groupLayer(host, name) {
  const g = new THREE.Group(); g.name = name; host.scene.add(g);
  const clear = () => { for (const o of [...g.children]) { g.remove(o); o.traverse((x) => { x.geometry?.dispose?.(); x.material?.dispose?.(); }); } };
  return { g, clear, dispose: () => { clear(); host.scene.remove(g); } };
}
const drop = (parent, o) => { if (!o) return; parent.remove(o); o.traverse((x) => { x.geometry?.dispose?.(); x.material?.dispose?.(); }); };
/** 线段：pos 为扁平 xyz（每 6 个一段）；colors 可选（每顶点 rgb），否则单色。 */
function lines(pos, color, { colors = null, opacity = 1, depthTest = true, order = 0 } = {}) {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (colors) geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const m = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: colors ? 0xffffff : color, vertexColors: !!colors, transparent: opacity < 1, opacity, depthTest }));
  m.frustumCulled = false; m.renderOrder = order; return m;
}
/** 三角面：pos 扁平 xyz（每 9 个一面），colors 每顶点 rgb。 */
function tris(pos, colors, { opacity = 1, color = 0xffffff, depthTest = true, order = 0, offset = 0 } = {}) {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (colors) geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, vertexColors: !!colors, side: THREE.DoubleSide, transparent: opacity < 1, opacity, depthTest, depthWrite: opacity >= 1,
    polygonOffset: !!offset, polygonOffsetFactor: -offset, polygonOffsetUnits: -offset }));
  m.frustumCulled = false; m.renderOrder = order; return m;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
/** 盒子批（可逐帧改位置）：返回 InstancedMesh，set(i,x,y,z,s) 改第 i 个。 */
function boxBatch(n, color, { depthTest = true, order = 0 } = {}) {
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color, depthTest }), Math.max(1, n));
  m.count = n; m.frustumCulled = false; m.renderOrder = order;
  m.set = (i, x, y, z, s = 0.12, c = null) => { _m.compose(_p.set(x, y, z), _q.identity(), _s.set(s, s, s)); m.setMatrixAt(i, _m); if (c) m.setColorAt(i, c); };
  m.done = () => { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; };
  return m;
}
const pushC = (arr, c, k = 1) => { for (let i = 0; i < k; i++) arr.push(c.r, c.g, c.b); };
const ringSegs = (out, pts, y, shrink = 1, cx = 0, cz = 0) => {
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    out.push(cx + (a.x - cx) * shrink, y, cz + (a.z - cz) * shrink, cx + (b.x - cx) * shrink, y, cz + (b.z - cz) * shrink);
  }
};
const circleSegs = (out, x, y, z, r, n = 24) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2; out.push(x + Math.cos(a) * r, y, z + Math.sin(a) * r, x + Math.cos(b) * r, y, z + Math.sin(b) * r); } };
/** 一格一层的棱柱面：顶 / 底 / 各侧按 want 回调决定画不画；颜色按面朝向略分明暗。 */
function prism(pos, cs, cell, y0, y1, color, { topF = true, botF = false, side = () => true, shrink = 1, botColor = null } = {}) {
  const P = cell.pts.map((p) => [cell.cx + (p.x - cell.cx) * shrink, cell.cz + (p.z - cell.cz) * shrink]), n = P.length;
  const face = (a, b, c, k) => { pos.push(...a, ...b, ...c); pushC(cs, k, 3); };
  if (topF) { const k = color.clone().multiplyScalar(1.08); for (let i = 1; i + 1 < n; i++) face([P[0][0], y1, P[0][1]], [P[i][0], y1, P[i][1]], [P[i + 1][0], y1, P[i + 1][1]], k); }
  if (botF) { const k = botColor ?? color.clone().multiplyScalar(0.6); for (let i = 1; i + 1 < n; i++) face([P[0][0], y0, P[0][1]], [P[i + 1][0], y0, P[i + 1][1]], [P[i][0], y0, P[i][1]], k); }
  for (let i = 0; i < n; i++) {
    if (!side(i)) continue;
    const a = P[i], b = P[(i + 1) % n], k = color.clone().multiplyScalar(0.72 + 0.22 * Math.abs(Math.sin(Math.atan2(b[1] - a[1], b[0] - a[0]))));
    face([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], k); face([a[0], y0, a[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], k);
  }
}
/** 暂存列 s 相对原 World w 多出来（或少掉）的体素 [{cell, lv}]。 */
function voxelDiff(w, s, { added = true } = {}) {
  const out = [];
  for (const c of w.cells) {
    const m = added ? s.solid[c.id] & ~w.solid[c.id] : w.solid[c.id] & ~s.solid[c.id];
    if (!m) continue;
    for (let lv = 1; lv <= MAX_LEVEL; lv++) if ((m >> (lv - 1)) & 1) out.push({ cell: c, lv });
  }
  return out;
}
/** 体素集按暂存列 s 的暴露面画棱柱；悬空底面（下面是空气、lv>1）用 under 色。返回面数。 */
function voxelFaces(pos, cs, s, vox, L, color, under = null) {
  const before = pos.length;
  for (const { cell, lv } of vox) {
    prism(pos, cs, cell, (lv - 1) * L, lv * L, typeof color === 'function' ? color(cell, lv) : color, {
      topF: !s.isSolid(cell, lv + 1), botF: lv > 1 && !s.isSolid(cell, lv - 1), botColor: under,
      side: (i) => { const o = s.neighbor(cell, i); return !o || !s.isSolid(o, lv); } });
  }
  return (pos.length - before) / 9;
}
export const FACTORIES = {};

// ── 1. 球极投影逐点 Delaunay 插入 ────────────────────────────────────────────
FACTORIES['p5a-sphereinsert'] = (host) => {
  const { g, clear, dispose } = groupLayer(host, 'p5a-sphereinsert');
  const RATE = 30, HOLD = 3, ROPE = 0.9, NEW = col('#ffd23f'), OLD = col('#e8eef2'), TENT = col('#7fb7c9');
  let st = null, t = 0, shown = -1, dyn = null, globeN = 0, dynN = 0;
  const draw = () => {
    const k = Math.min(st.total, 3 + Math.floor(t * RATE)); if (k === shown) return; shown = k;
    drop(g, dyn); dyn = null;
    const f = st.replay.frame(k), T = f.graph, last = k ? 2 + k : -1, fresh = new Set(), seen = new Set(), pos = [], cs = [];
    const key = (a, b) => (a < b ? a * 100003 + b : b * 100003 + a);
    for (const tri of T.tris) if (tri.includes(last)) for (let e = 0; e < 3; e++) fresh.add(key(tri[e], tri[(e + 1) % 3]));
    for (const tri of T.tris) for (let e = 0; e < 3; e++) {
      const a = tri[e], b = tri[(e + 1) % 3], kk = key(a, b); if (seen.has(kk) || (a < 3 && b < 3)) continue; seen.add(kk);
      if (a < 3 || b < 3) {   // 连向超级三角的边：画成从真点出发、朝超级顶点方向的一截“帐篷绳”
        const [r, s] = a < 3 ? [b, a] : [a, b], p = st.pt(r), dx = T.x[s] - T.x[r], dz = T.y[s] - T.y[r], l = Math.hypot(dx, dz) || 1;
        pos.push(p[0], p[1], p[2], p[0] + dx / l * ROPE, p[1] + 0.45, p[2] + dz / l * ROPE); pushC(cs, TENT, 2);
      } else { const p = st.pt(a), q = st.pt(b); pos.push(...p, ...q); pushC(cs, fresh.has(kk) ? NEW : OLD, 2); }
    }
    if (last >= 3) { const p = st.pt(last); pos.push(p[0], p[1], p[2], p[0], p[1] + 0.6, p[2]); pushC(cs, NEW, 2); }
    dynN = pos.length / 6; if (!pos.length) return;
    dyn = lines(pos, 0xffffff, { colors: cs, order: 3 }); g.add(dyn);
  };
  const api = {
    refresh(w) {
      clear(); st = null; t = 0; shown = -1; dyn = null; globeN = 0; dynN = 0;
      const cells = landCenters(w); if (cells.length < 4) return;
      const L = Lh(host), mx = cells.reduce((s, c) => s + c.cx, 0) / cells.length, mz = cells.reduce((s, c) => s + c.cz, 0) / cells.length;
      const maxR = Math.max(...cells.map((c) => Math.hypot(c.cx - mx, c.cz - mz))) || 1, sc = maxR / 2.5;
      const points = [[0, 1, 0], ...cells.map((c) => stereoUnproject([(c.cx - mx) / sc, (c.cz - mz) / sc]))];
      let replay;
      try { replay = createInsertionReplay(points); } catch { return; }
      const ys = cells.map((c) => top(w, c.id) * L + 0.06);
      st = { replay, total: replay.items.length, pt: (j) => { const i = replay.items[j - 3].i - 1, c = cells[i]; return [c.cx, ys[i], c.cz]; } };
      // 同一批点抬回球面闭合（liftToSphere），作小球悬在岛上方
      try {
        const { tris: S } = liftToSphere(points, createInsertionReplay(points)), R = 1.6, cy = Math.max(...ys) + 3.2, seen = new Set(), pos = [];
        for (const [a, b, c] of S) for (const [u, v] of [[a, b], [b, c], [c, a]]) {
          const k = u < v ? u * 100003 + v : v * 100003 + u; if (seen.has(k)) continue; seen.add(k);
          pos.push(mx + points[u][0] * R, cy + points[u][1] * R, mz + points[u][2] * R, mx + points[v][0] * R, cy + points[v][1] * R, mz + points[v][2] * R);
        }
        globeN = pos.length / 6; if (globeN) g.add(lines(pos, 0x9fd6e6, { opacity: 0.75 }));
      } catch { globeN = 0; }
      draw();
    },
    update(dt) {
      if (!st) return;
      t += dt; if (t > st.total / RATE + HOLD) { t = 0; shown = -1; }
      draw();
    },
    dispose,
    get count() { return globeN + dynN; },
  };
  return api;
};

// ── 2. 单位软影 ───────────────────────────────────────────────────────────────
FACTORIES['p5a-unitshadow'] = (host) => {
  const { g, clear, dispose } = groupLayer(host, 'p5a-unitshadow');
  const CAP = 9 * 160, PAL = ['#ff6b5b', '#ffd23f', '#5bc0eb', '#9bc53d', '#c879ff', '#ff9f1c'].map(col);
  let units = [], t = 0, tri = 0;
  const step = () => {
    tri = 0;
    for (const u of units) {
      const n = u.cells.length, seg = n - 1;
      let s = (t * 0.9 + u.phase * seg) % (2 * seg); if (s > seg) s = 2 * seg - s;
      const i = Math.min(seg - 1, Math.floor(s)), f = s - i, a = u.cells[i], b = u.cells[i + 1];
      const x = a.cx + (b.cx - a.cx) * f, z = a.cz + (b.cz - a.cz) * f, cur = f < 0.5 ? i : i + 1;
      const footY = u.groundY + Math.abs(Math.sin((t + u.phase) * Math.PI * 1.4)) * 0.45;
      let r = null;
      try { r = unitShadow({ x, z, footY, groundY: u.groundY, footprints: u.prints[cur], radius: 0.25, maxHeight: 0.8, alpha: 0.55, light: LIGHT_DIR }); } catch { r = null; }
      const nv = r ? Math.min(r.position.length, CAP) : 0, attr = u.mesh.geometry.attributes.position;
      if (nv) attr.array.set(nv === r.position.length ? r.position : r.position.slice(0, nv));
      attr.needsUpdate = true; u.mesh.geometry.setDrawRange(0, nv / 3);
      u.mesh.material.opacity = r ? Math.min(0.85, r.alpha * 1.4) : 0; tri += nv / 9;
      u.body.position.set(x, footY + 0.2, z);
    }
  };
  return {
    refresh(w) {
      clear(); units = []; t = 0; tri = 0;
      const L = Lh(host);
      units = shadowWalks(w).map((p, k) => {
        const cells = p.cells.map((id) => w.cells[id]);
        const prints = cells.map((c) => [c, ...c.edgeNeighbors.filter((id) => id >= 0 && top(w, id) === p.top && w.cells[id].convex !== false).map((id) => w.cells[id])].map((o) => o.pts));
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(CAP), 3)); geo.setDrawRange(0, 0);
        const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x0b1a22, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
        mesh.frustumCulled = false; mesh.renderOrder = 2; g.add(mesh);
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.36, 10), new THREE.MeshBasicMaterial({ color: PAL[k % PAL.length] })); g.add(body);
        return { cells, prints, mesh, body, groundY: p.top * L, phase: k * 0.37 };
      });
      step();
    },
    update(dt) { if (!units.length) return; t += dt; step(); },
    dispose,
    get count() { return Math.round(tri) + units.length; },
  };
};

// ── 3. 抽层 → 钢架显露 ──────────────────────────────────────────────────────
FACTORIES['p5a-steelreveal'] = (host) => {
  const { g, clear, dispose } = groupLayer(host, 'p5a-steelreveal');
  const D = 6, KIND = { column: col('#d9e2e8'), beam: col('#8fc1e3'), brace: col('#ffb347') }, OTHER = col('#c7f0d8'), GHOST = col('#ff5a4f');
  let sites = [], t = 0, segLines = null, nSeg = 0, ghostFaces = 0, hitsOn = 0;
  const frame = () => {
    nSeg = 0; ghostFaces = 0; hitsOn = 0; if (!sites.length) return;
    const p = t % (D * sites.length), si = Math.floor(p / D), u = p - si * D;
    sites.forEach((s, i) => { s.ghost.visible = i === si; s.hits.visible = i === si && u >= 4 && u < 5.6; });
    const s = sites[si], out = clamp01((D - u) / 0.6), attr = segLines.geometry.attributes.position, col3 = segLines.geometry.attributes.color;
    ghostFaces = s.faces; s.ghost.children.forEach((o) => { o.material.opacity = 0.18 + 0.32 * clamp01(u / 0.8) * out; });
    if (s.hits.visible) hitsOn = s.hitCount;
    s.segs.forEach((sg, j) => {
      const g0 = 1 + 3 * j / Math.max(1, s.segs.length), gr = clamp01((u - g0) / 0.6) * out, o = j * 6;
      attr.array.set([...sg.a, sg.a[0] + (sg.b[0] - sg.a[0]) * gr, sg.a[1] + (sg.b[1] - sg.a[1]) * gr, sg.a[2] + (sg.b[2] - sg.a[2]) * gr], o);
      const c = KIND[sg.kind] ?? OTHER; col3.array.set([c.r, c.g, c.b, c.r, c.g, c.b], o);
      if (gr > 0) nSeg++;
    });
    attr.needsUpdate = true; col3.needsUpdate = true; segLines.geometry.setDrawRange(0, s.segs.length * 2);
  };
  return {
    refresh(w) {
      clear(); sites = []; t = 0; segLines = null; nSeg = 0; ghostFaces = 0; hitsOn = 0;
      const L = Lh(host), order = { column: 0, beam: 1, brace: 2 };
      const cand = steelSites(w).map((ids) => {
        const cells = ids.slice(0, 4).filter((id) => top(w, id) >= 3);
        const edits = cells.map((id) => ({ label: 'cell ' + id, ops: [{ cell: id, level: Array.from({ length: top(w, id) - 2 }, (_, k) => k + 2), on: false }] }));
        if (!edits.length) return null;
        let plan; try { plan = planSteelReveal(w, edits, { L }); } catch { return null; }
        if (!plan.ok || !plan.revealed.length) return null;
        const left = new Map(); for (const k of plan.revealed) left.set(k, (left.get(k) ?? 0) + 1);
        const segs = plan.after.segments.filter((sg) => { const k = segmentKey(sg), n = left.get(k) ?? 0; if (n > 0) { left.set(k, n - 1); return true; } return false; })
          .sort((a, b) => (order[a.kind] ?? 3) - (order[b.kind] ?? 3));
        const staged = stagedWorld(w); applySteelEdits(staged, normalizeSteelEdits(w, edits).steps);
        let hits = []; try { hits = frameCollisions(staged, { segments: segs }, { L }); } catch { hits = []; }
        return { ids, edits, segs, hits, revealed: plan.revealed.length, byKind: plan.revealedByKind };
      }).filter(Boolean).sort((a, b) => b.revealed - a.revealed || a.ids[0] - b.ids[0]).slice(0, 4);
      if (!cand.length) return;
      const maxSeg = Math.max(...cand.map((s) => s.segs.length), 1);
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxSeg * 6), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(maxSeg * 6), 3));
      segLines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false })); segLines.frustumCulled = false; segLines.renderOrder = 12; g.add(segLines);
      for (const s of cand) {
        const pos = [], cs = [], wire = [];
        for (const e of s.edits) for (const op of e.ops) {
          const c = w.cells[op.cell];
          for (const lv of op.level) { prism(pos, cs, c, (lv - 1) * L, lv * L, GHOST, { topF: true, botF: true, shrink: 0.94 }); ringSegs(wire, c.pts, (lv - 1) * L, 0.94, c.cx, c.cz); ringSegs(wire, c.pts, lv * L, 0.94, c.cx, c.cz); }
        }
        const ghost = new THREE.Group(); ghost.add(tris(pos, cs, { opacity: 0.4, depthTest: false, order: 10 })); ghost.add(lines(wire, 0xff8f86, { opacity: 0.9, depthTest: false, order: 11 }));
        const hb = boxBatch(s.hits.length, 0xff2d2d, { depthTest: false, order: 13 });
        s.hits.forEach((h, i) => { const c = w.cells[h.cell]; hb.set(i, c.cx, h.y, c.cz, 0.1); }); hb.done();
        const hits = new THREE.Group(); hits.add(hb);
        g.add(ghost); g.add(hits);
        sites.push({ ...s, ghost, hits, faces: pos.length / 9, hitCount: s.hits.length });
      }
      frame();
    },
    update(dt) { if (!sites.length) return; t += dt; frame(); },
    dispose,
    get count() { return nSeg + ghostFaces + hitsOn; },
    get sites() { return sites.map((s) => ({ cells: s.ids, revealed: s.revealed, byKind: s.byKind, hits: s.hitCount })); },
  };
};

// ── 4. 连续笼形变 ─────────────────────────────────────────────────────────────
function collideTerrain(w, L) {
  const proxy = Object.create(w); proxy.terrainCollide = true;
  const shape = shapeTerrain(proxy); buildTerrain(new MeshWriter(), proxy, { L, shape });
  return { proxy, shape };
}
FACTORIES['p5a-cage'] = (host) => {
  const { g, clear, dispose } = groupLayer(host, 'p5a-cage');
  let dots = null, walls = [], t = 0, nSlice = 0, nProbe = 0, ctx = null;
  const slide = () => {
    if (!dots) return;
    walls.forEach((wq, k) => {
      const u = (t * 0.35 + k * 0.137) % 1, P = cageWallPoint(ctx.shape, wq.a, wq.b, wq.lv, u, 0.5, ctx.L);
      dots.set(k, P[0], P[1], P[2], 0.07);
    });
    dots.done();
  };
  return {
    refresh(w) {
      clear(); dots = null; walls = []; t = 0; nSlice = 0; nProbe = 0; ctx = null;
      const ids = cageSites(w); if (!ids.length) return;
      const L = Lh(host); let built;
      try { built = collideTerrain(w, L); } catch { return; }
      const { proxy, shape } = built, surf = proxy.terrainSurface; if (!surf?.walls) return;
      ctx = { shape, L };
      const byCell = new Map(); for (const wq of surf.walls) { if (!byCell.has(wq.cell)) byCell.set(wq.cell, []); byCell.get(wq.cell).push(wq); }
      const cc = cageCollider(shape, proxy, L), slice = [], probe = [], pFrom = [], pTo = [];
      for (const id of ids) {
        const c = w.cells[id], h = top(w, id);
        let prev = null;
        for (let s = 0.25; s <= h + 1e-9; s += 0.5) {
          const ring = cageSlice(shape, c, s), y = s * L;
          for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; slice.push(a[0], y, a[1], b[0], y, b[1]); }
          if (prev) for (let i = 0; i < ring.length; i++) slice.push(prev.r[i][0], prev.y, prev.r[i][1], ring[i][0], y, ring[i][1]);
          prev = { r: ring, y };
        }
        const own = (byCell.get(id) ?? []).sort((a, b) => a.lv - b.lv || a.edge - b.edge);
        for (const wq of own.filter((_, k) => k % Math.max(1, Math.ceil(own.length / 8)) === 0)) walls.push({ a: c.pts[wq.edge], b: c.pts[(wq.edge + 1) % c.n], lv: wq.lv });
        const w0 = own[Math.floor(own.length / 2)];
        if (w0) {
          try {
            const P = cageWallPoint(shape, c.pts[w0.edge], c.pts[(w0.edge + 1) % c.n], w0.lv, 0.5, 0.5, L), [nx, , nz] = w0.out, y = (w0.lv - 0.5) * L;
            const x0 = P[0] - nx * 0.08, z0 = P[2] - nz * 0.08, res = cc.pushOut(x0, y, z0, 0.15);
            pFrom.push([x0, y, z0]); pTo.push([res.x, y, res.z]); probe.push(x0, y, z0, res.x, y, res.z);
          } catch { /* 该格墙面推不出：只画切片 */ }
        }
      }
      nSlice = slice.length / 6; nProbe = pFrom.length;
      if (slice.length) g.add(lines(slice, 0xffffff, { opacity: 0.85, depthTest: false, order: 8 }));
      if (probe.length) g.add(lines(probe, 0xffffff, { depthTest: false, order: 10 }));
      const pb = boxBatch(pFrom.length * 2, 0xffffff, { depthTest: false, order: 11 });
      pFrom.forEach((p, i) => { pb.set(2 * i, ...p, 0.1, col('#ff3b30')); pb.set(2 * i + 1, ...pTo[i], 0.1, col('#00c853')); }); pb.done(); g.add(pb);
      dots = boxBatch(walls.length, 0xff9a3c, { depthTest: false, order: 9 }); g.add(dots);
      slide();
    },
    update(dt) { if (!ctx) return; t += dt; slide(); },
    dispose,
    get count() { return nSlice + nProbe + walls.length; },
  };
};

// ── 5. 斜岩脊 + 岩柱 + 石桌岩盖 ─────────────────────────────────────────────
FACTORIES['p5a-rockforms'] = (host) => {
  const { g, clear, dispose } = groupLayer(host, 'p5a-rockforms');
  const ROCK = col('#a3968a'), UNDER = col('#ff9a3c');
  let faces = 0, stats = null;
  return {
    refresh(w) {
      clear(); faces = 0; stats = null;
      const site = rockformSites(w); if (!site) return;
      const L = Lh(host), s = stagedWorld(w);
      const ridge = leaningRidge(s, site.ridge), cols = site.pillars.map((p) => pillar(s, p)), cap = site.cap ? capSlab(s, site.cap) : [];
      const vox = voxelDiff(w, s), pos = [], cs = [];
      faces = voxelFaces(pos, cs, s, vox, L, (c, lv) => ROCK.clone().multiplyScalar(0.85 + 0.03 * (lv % 4)), UNDER);
      if (pos.length) g.add(tris(pos, cs, { offset: 1 }));
      const wire = []; for (const { cell, lv } of vox) if (lv > 1 && !s.isSolid(cell, lv - 1)) ringSegs(wire, cell.pts, (lv - 1) * L - 0.01);
      if (wire.length) g.add(lines(wire, 0xff7a1a, { order: 2 }));
      let topo = null, under = null;
      try { const r = rockTopology(s); topo = { rockVoxels: r.rockVoxels, unsupported: r.unsupported, undersides: r.undersides, cavityColumns: r.cavityColumns }; } catch { topo = null; }
      try { under = capUndersideArea(s, shapeTerrain(s)); } catch { under = null; }
      stats = { added: vox.length, ridgeCells: ridge.length, pillarCells: cols.map((c) => c.length), capCells: cap.length, topology: topo, underside: under };
    },
    update() {},
    dispose,
    get count() { return faces; },
    get stats() { return stats; },
  };
};

// ── 6. 穿山洞 ─────────────────────────────────────────────────────────────────
FACTORIES['p5a-caves'] = (host) => {
  const { g, clear, dispose } = groupLayer(host, 'p5a-caves');
  const THRU = col('#3ddc84'), DEAD = col('#8a9aa0'), CARVE = col('#1d2a33'), ROOF = col('#9b6bff'), LIT = col('#f4dca0'), DARK = col('#2a1c3a');
  let paths = [], walkers = null, t = 0, n = 0, tunnels = [];
  const walk = () => {
    if (!walkers) return;
    const at = (poly, s) => { const seg = poly.length - 1; if (!seg) return poly[0]; let q = s % (2 * seg); if (q > seg) q = 2 * seg - q; const i = Math.min(seg - 1, Math.floor(q)), f = q - i; return poly[i].map((v, k) => v + (poly[i + 1][k] - v) * f); };
    paths.forEach((p, i) => { const a = at(p.floor, t * 0.8), b = at(p.roof, t * 0.8 + p.roof.length - 1); walkers.set(2 * i, ...a, 0.16, col('#ffd23f')); walkers.set(2 * i + 1, ...b, 0.16, col('#5bc0eb')); });
    walkers.done();
  };
  return {
    refresh(w) {
      clear(); paths = []; walkers = null; t = 0; n = 0; tunnels = [];
      const L = Lh(host), supply = caveSupply(w);
      const mk = boxBatch(supply.length, 0xffffff, { order: 4 });
      supply.forEach((s, i) => mk.set(i, s.cell.cx, s.top * L + 0.1, s.cell.cz, 0.12, s.through ? THRU : DEAD)); mk.done(); if (supply.length) g.add(mk);
      n = supply.length;
      const s = stagedWorld(w);
      try { tunnels = carveBadNorthCaves(s, 7, { count: 3 }); } catch { tunnels = []; }
      if (!tunnels.length) return;
      let plan = null; try { plan = planCaveLight(s, { L }); } catch { plan = null; }
      const carved = voxelDiff(w, s, { added: false }), roof = voxelDiff(w, s);
      const pos = [], cs = [], wire = [];
      for (const { cell, lv } of carved) { prism(pos, cs, cell, (lv - 1) * L, lv * L, CARVE, { topF: false, shrink: 0.97 }); ringSegs(wire, cell.pts, (lv - 1) * L, 0.97, cell.cx, cell.cz); ringSegs(wire, cell.pts, lv * L, 0.97, cell.cx, cell.cz); }
      if (pos.length) g.add(tris(pos, cs, { opacity: 0.5, depthTest: false, order: 6 }));
      if (wire.length) g.add(lines(wire, 0xff9a3c, { depthTest: false, order: 7 }));
      const rp = [], rc = []; voxelFaces(rp, rc, s, roof, L, ROOF); if (rp.length) g.add(tris(rp, rc, { opacity: 0.85, offset: 1 }));
      const fp = [], fc = [];
      for (const tn of tunnels) for (const id of tn.cells) {
        const c = w.cells[id], y = tn.floor * L + 0.03, P = c.pts;
        const shade = (x, z) => { const k = plan ? clamp01(caveShadeAt(plan, x, tn.floor * L + 0.25, z)) : 1; return DARK.clone().lerp(LIT, k); };
        for (let i = 1; i + 1 < P.length; i++) for (const p of [P[0], P[i], P[i + 1]]) { fp.push(p.x, y, p.z); pushC(fc, shade(p.x, p.z)); }
      }
      if (fp.length) g.add(tris(fp, fc, { depthTest: false, order: 8 }));
      for (const tn of tunnels) {
        const cells = tn.cells.map((id) => w.cells[id]), f = tn.floor, inT = new Set(tn.cells);
        const lowNb = (c, skip) => c.edgeNeighbors.map((id) => (id >= 0 ? w.cells[id] : null)).find((o) => o && !inT.has(o.id) && !skip.has(o.id) && s.top(o) >= f && s.top(o) <= f + 1);
        const mouth = lowNb(cells[0], new Set()), exit = lowNb(cells.at(-1), new Set(mouth ? [mouth.id] : []));
        const floorC = [mouth, ...cells, exit].filter(Boolean);
        paths.push({ floor: floorC.map((c) => [c.cx, (inT.has(c.id) ? f : s.top(c)) * L + 0.12, c.cz]), roof: cells.map((c) => [c.cx, s.top(c) * L + 0.12, c.cz]) });
      }
      walkers = boxBatch(paths.length * 2, 0xffffff, { depthTest: false, order: 9 }); g.add(walkers);
      n += carved.length + roof.length + fp.length / 9 + paths.length * 2;
      walk();
    },
    update(dt) { if (!walkers) return; t += dt; walk(); },
    dispose,
    get count() { return n; },
    get tunnels() { return tunnels; },
  };
};

// ── 7. 强制模块：补丁缝入 + 3D prefab ─────────────────────────────────────────
function subGrid(w, x, z, R) {
  const keep = w.cells.filter((c) => Math.hypot(c.cx - x, c.cz - z) <= R), verts = [], map = new Map();
  const clone = (p) => { if (!map.has(p.id)) { const v = { id: verts.length, x: p.x, z: p.z, pinned: false }; verts.push(v); map.set(p.id, v); } return map.get(p.id); };
  const polys = keep.map((c) => { const p = c.pts.map(clone); if (signedArea(p) < 0) p.reverse(); return p; });
  return decorateCells(finishGrid(polys, verts, { radius: R, hexSize: w.grid?.hexSize ?? 1, kind: w.grid?.kind ?? 'quad', triangles: 0 }));
}
FACTORIES['p5a-prefab'] = (host) => {
  const { g, clear, dispose } = groupLayer(host, 'p5a-prefab');
  const D = 9, TILE = { block: '#8d8a84', pillar: '#c9b28f', wall: '#efe6d2', window: '#7fb3d5', door: '#8a5a3c', floor: '#d8cfb8', ledge: '#b9a98e', prefab: '#a4442c' };
  let blocks = null, ends = [], nPre = 0, t = 0, nGrid = 0, shown = 0, info = null;
  const reveal = () => {
    if (!blocks) return;
    const u = t % D, k = u < 0.5 ? 0 : Math.min(ends.length, nPre + Math.floor(clamp01((u - 1.5) / 5.5) * (ends.length - nPre)));
    shown = k; blocks.geometry.setDrawRange(0, k ? ends[k - 1] : 0);
  };
  return {
    refresh(w) {
      clear(); blocks = null; ends = []; nPre = 0; t = 0; nGrid = 0; shown = 0; info = null;
      const sp = flatSpots(w, { r: 2.2, k: 1 })[0]; if (!sp) return;
      const L = Lh(host), y0 = sp.top * L;
      let F = null;
      try { F = forcePrefab(subGrid(w, sp.x, sp.z, 6.5), { seed: 1, forceSplice: true, at: { x: sp.x, z: sp.z } }); } catch { F = null; }
      if (!F?.spliced) return;
      const sub = F.spliced, R = (sub.holeRadius ?? 2) + 0.7, near = (c) => Math.hypot(c.cx - sp.x, c.cz - sp.z) <= R;
      const byId = new Map(F.grid.cells.map((c) => [c.id, c])), patch = new Set(sub.patchCellIds), seam = new Set(sub.seamCellIds);
      const gl = { patch: [], seam: [], other: [] };
      for (const c of F.grid.cells) { if (!near(c)) continue; ringSegs(patch.has(c.id) ? gl.patch : seam.has(c.id) ? gl.seam : gl.other, c.pts, y0 + 0.04); }
      if (gl.other.length) g.add(lines(gl.other, 0xffffff, { opacity: 0.35, order: 3 }));
      if (gl.seam.length) g.add(lines(gl.seam, 0xff9a3c, { order: 4 }));
      if (gl.patch.length) g.add(lines(gl.patch, 0x22d3ee, { order: 5 }));
      nGrid = (gl.other.length + gl.seam.length + gl.patch.length) / 6;
      info = { patchCells: sub.patchCellIds.length, seamCells: sub.seamCellIds.length, removed: sub.removedCells.length, ok: !!F.result?.ok, closure: F.closure ?? null };
      if (!F.result?.ok) return;
      const H = F.lattice.H, list = [];
      for (const [id, tid] of Object.entries(F.result.tiles)) {
        const lid = Number(id), base = byId.get(Math.floor(lid / H)), k = lid % H + 1, name = String(tid).startsWith('prefab#') ? 'prefab' : String(tid).split('/')[0];
        if (!base || !near(base) || name === 'air' || !TILE[name]) continue;
        list.push({ base, k, name, d: Math.hypot(base.cx - sp.x, base.cz - sp.z) });
      }
      list.sort((a, b) => (a.name === 'prefab' ? 0 : 1) - (b.name === 'prefab' ? 0 : 1) || a.d - b.d || a.k - b.k || a.base.id - b.base.id);
      nPre = list.filter((b) => b.name === 'prefab').length;
      const pos = [], cs = [];
      for (const b of list) { prism(pos, cs, b.base, y0 + (b.k - 1) * L, y0 + b.k * L - 0.02, col(TILE[b.name]), { topF: true, shrink: 0.86 }); ends.push(pos.length / 3); }
      if (!pos.length) return;
      blocks = tris(pos, cs, { offset: 1 }); g.add(blocks);
      info.blocks = list.length; info.prefabParts = nPre;
      reveal();
    },
    update(dt) { if (!blocks) return; t += dt; reveal(); },
    dispose,
    get count() { return nGrid + shown; },
    get info() { return info; },
  };
};

// ── 8. 从墙片网格抽邻接 ─────────────────────────────────────────────────────
FACTORIES['p5a-adjacency'] = (host) => {
  const { g, clear, dispose } = groupLayer(host, 'p5a-adjacency');
  const STEP = 1.4;
  let fit = null, picks = [], t = 0, cur = -1, dyn = null, nStatic = 0, nDyn = 0, stats = null;
  const show = () => {
    if (!picks.length) return;
    const i = Math.floor(t / STEP) % picks.length; if (i === cur) return; cur = i;
    drop(g, dyn); dyn = new THREE.Group(); g.add(dyn);
    const { mi, slot } = picks[i], matches = whichFits(fit, mi, slot.key), mid = (s) => s.a.map((v, k) => (v + s.b[k]) / 2);
    const sel = [...slot.a, ...slot.b], grn = [], arc = [], m0 = mid(slot);
    for (const m of matches) {
      const s = fit.table[m.module].slots.find((x) => x.key === m.edge); if (!s) continue;
      grn.push(...s.a, ...s.b); const m1 = mid(s), top3 = [(m0[0] + m1[0]) / 2, Math.max(m0[1], m1[1]) + 0.5, (m0[2] + m1[2]) / 2];
      arc.push(...m0, ...top3, ...top3, ...m1);
    }
    dyn.add(lines(sel, 0xffd23f, { depthTest: false, order: 12 }));
    if (grn.length) dyn.add(lines(grn, 0x3ddc84, { depthTest: false, order: 11 }));
    if (arc.length) dyn.add(lines(arc, 0x3ddc84, { opacity: 0.5, depthTest: false, order: 10 }));
    nDyn = 1 + grn.length / 6 + arc.length / 6;
  };
  return {
    refresh(w) {
      clear(); fit = null; picks = []; t = 0; cur = -1; dyn = null; nStatic = 0; nDyn = 0; stats = null;
      const L = Lh(host), modules = [];
      for (const id of wallModuleCells(w)) {
        const c = w.cells[id], h = top(w, id), verts = [], ts = [];
        for (let i = 0; i < c.n; i++) {
          const nid = c.edgeNeighbors[i], nh = nid >= 0 ? top(w, nid) : 0; if (nh >= h) continue;
          const a = c.pts[i], b = c.pts[(i + 1) % c.n], o = verts.length;
          verts.push({ x: a.x, y: nh * L, z: a.z }, { x: b.x, y: nh * L, z: b.z }, { x: b.x, y: h * L, z: b.z }, { x: a.x, y: h * L, z: a.z });
          ts.push([o, o + 1, o + 2], [o, o + 2, o + 3]);
        }
        if (ts.length) modules.push({ name: 'col' + id, verts, tris: ts });
      }
      if (!modules.length) return;
      try { fit = buildFitTable(modules); } catch { fit = null; return; }
      const all = [];
      fit.table.forEach((m, mi) => m.slots.forEach((slot) => all.push({ mi, slot, n: whichFits(fit, mi, slot.key).length })));
      const fits = all.filter((p) => p.n > 0), every = Math.max(1, Math.floor(fits.length / 16));
      picks = fits.filter((_, k) => k % every === 0).slice(0, 16);
      const pos = [], cs = [], B = col('#9fc4d0'), I = col('#4d6b75');
      for (const m of fit.table) for (const [k, e] of m.edges) {
        const a = m.merged[e.a], b = m.merged[e.b]; pos.push(a.x, a.y, a.z, b.x, b.y, b.z); pushC(cs, e.faces.length === 1 ? B : I, 2);
      }
      nStatic = pos.length / 6; if (pos.length) g.add(lines(pos, 0xffffff, { colors: cs, opacity: 0.8, depthTest: false, order: 9 }));
      let audit = null; try { const r = selfCheck(w.grid ?? { cells: w.cells }, w); audit = { cells: r.cells, slots: r.slots, mismatched: r.mismatched, nonManifold: r.nonManifold, fitSlots: r.fitSlots }; } catch { audit = null; }
      stats = { modules: modules.length, slots: all.length, slotsWithFit: fits.length, audit };
      show();
    },
    update(dt) { if (!picks.length) return; t += dt; show(); },
    dispose,
    get count() { return nStatic + nDyn; },
    get stats() { return stats; },
  };
};

// ── 9. 稀有特征“噗” + 强制教堂 ──────────────────────────────────────────────
FACTORIES['p5a-rarefeature'] = (host) => {
  const { g, clear, dispose } = groupLayer(host, 'p5a-rarefeature');
  const STEP = 1.4, CH = 3.5, TAIL = 1.5, ROCK = col('#b5a796'), CHURCH = col('#dfe8ff');
  let feats = [], church = null, t = 0, faces = 0, sites = 0, info = null;
  const frame = () => {
    faces = 0; if (!feats.length && !church) return;
    const cyc = feats.length * STEP + (church ? CH : 0) + TAIL, u = t % cyc;
    feats.forEach((f, i) => {
      const s = i * STEP, on = u >= s; f.mesh.visible = on; f.mesh.material.opacity = 0.25 + 0.75 * clamp01((u - s) / 0.35);
      const k = (u - s) / 0.7; f.ring.visible = on && k <= 1; if (f.ring.visible) { f.ring.scale.setScalar(0.3 + 1.3 * k); f.ring.material.opacity = 1 - k; }
      if (on) faces += f.faces;
    });
    if (church) { const on = u >= feats.length * STEP; church.g.visible = on; if (on) faces += church.faces; }
  };
  return {
    refresh(w) {
      clear(); feats = []; church = null; t = 0; faces = 0; sites = 0; info = null;
      const L = Lh(host), fs = featureSites(w), mk = [];
      for (const id of fs.lips) { const c = w.cells[id]; ringSegs(mk, c.pts, top(w, id) * L + 0.03, 0.6, c.cx, c.cz); }
      for (const id of fs.stacks) { const c = w.cells[id]; circleSegs(mk, c.cx, 0.04, c.cz, 0.18, 8); }
      for (const id of fs.tall) { const c = w.cells[id], y = top(w, id) * L; mk.push(c.cx, y + 0.02, c.cz, c.cx, y + 0.2, c.cz); }
      sites = mk.length / 6; if (mk.length) g.add(lines(mk, 0x9fe3ff, { opacity: 0.35, order: 2 }));
      if (!w.cells.some((c) => top(w, c.id) > 0)) return;
      const s1 = stagedWorld(w);
      let out; try { out = addFeatures(s1, { seed: 7, overhangs: 4, arches: 1, stacks: 3 }); } catch { out = { at: [] }; }
      const vox = voxelDiff(w, s1), groups = out.at.map(([kind, id]) => ({ kind, cell: w.cells[id], vox: [] }));
      for (const v of vox) { let best = null, bd = Infinity; for (const f of groups) { const d = Math.hypot(f.cell.cx - v.cell.cx, f.cell.cz - v.cell.cz); if (d < bd) { bd = d; best = f; } } best?.vox.push(v); }
      for (const f of groups) {
        if (!f.vox.length) continue;
        const pos = [], cs = [], n = voxelFaces(pos, cs, s1, f.vox, L, ROCK, col('#ff9a3c'));
        const mesh = tris(pos, cs, { opacity: 0.99, offset: 1 }); g.add(mesh);
        const hy = Math.max(...f.vox.map((v) => v.lv)) * L + 0.05, rp = []; circleSegs(rp, 0, 0, 0, 1.2, 32);
        const ring = lines(rp, 0xfff3a0, { opacity: 1, depthTest: false, order: 6 }); ring.position.set(f.cell.cx, hy, f.cell.cz); g.add(ring);
        feats.push({ kind: f.kind, cell: f.cell.id, mesh, ring, faces: n });
      }
      const s2 = stagedWorld(s1);
      let ch = null; try { ch = forceChurch(s2, { seed: 7, color: 3 }); } catch { ch = null; }
      if (ch) {
        const cg = new THREE.Group(), add = voxelDiff(s1, s2).filter((v) => !s2.isRock(v.cell, v.lv)), pos = [], cs = [], wire = [];
        const n = voxelFaces(pos, cs, s2, add, L, CHURCH);
        const h = s2.ground(ch.center), area = new Set(); const ring = (c, r) => { let f = [c.id]; area.add(c.id); for (let k = 0; k < r; k++) { const nx = []; for (const id of f) for (const o of w.cells[id].edgeNeighbors) if (o >= 0 && !area.has(o)) { area.add(o); nx.push(o); } f = nx; } };
        ring(ch.center, 2); for (const id of area) ringSegs(wire, w.cells[id].pts, h * L + 0.03, 0.95, w.cells[id].cx, w.cells[id].cz);
        if (pos.length) cg.add(tris(pos, cs, { opacity: 0.55, depthTest: false, order: 7 }));
        if (wire.length) cg.add(lines(wire, 0xffffff, { opacity: 0.8, order: 8 }));
        g.add(cg); church = { g: cg, faces: n + wire.length / 6 };
      }
      info = { features: feats.map((f) => [f.kind, f.cell]), church: ch ? { center: ch.center.id, nave: ch.nave.map((c) => c.id), tower: ch.tower.id, flattened: ch.flattened } : null };
      frame();
    },
    update(dt) { t += dt; frame(); },
    dispose,
    get count() { return sites + faces; },
    get info() { return info; },
  };
};

// ── 10. 坍缩边缘扩张 + 导航图互连 ───────────────────────────────────────────
const TILES = [3, 4].flatMap((n) => Array.from({ length: 2 ** n }, (_, i) => ({ id: n + ':' + i, edges: Array.from({ length: n }, (_, e) => (i >> e) & 1) })));
const hSum = (t) => t.edges.reduce((a, b) => a + b, 0);
const walkable = (a, ea, b, eb) => a.edges[ea] === b.edges[eb] && Math.abs(hSum(a) - hSum(b)) <= 1;
const preferH = (c, t) => Math.abs(hSum(t) - Math.round(c.n / 2));
const tileFor = (c) => TILES.find((t) => t.edges.length === c.n && hSum(t) === Math.min(c.n, Math.round(c.n / 2)));
function farPair(cells) {
  const byId = new Map(cells.map((c) => [c.id, c])), inner = cells.filter((c) => c.edgeNeighbors.every((n) => n >= 0));
  const from = inner.length ? inner : cells;
  const bfs = (s) => { const d = new Map([[s, 0]]), q = [s]; for (let i = 0; i < q.length; i++) for (const n of byId.get(q[i]).edgeNeighbors) { if (n < 0 || d.has(n)) continue; d.set(n, d.get(q[i]) + 1); q.push(n); } return d; };
  let best = [from[0].id, from[0].id, -1];
  for (const s of from.slice(0, 48)) for (const [id, dist] of bfs(s.id)) if (dist > best[2]) best = [s.id, id, dist];
  return best;
}
FACTORIES['p5a-frontier'] = (host) => {
  const { g, clear, dispose } = groupLayer(host, 'p5a-frontier');
  const RATE = 30, HOLD = 3, CA = col('#bcbc6c'), CB = col('#4acb79'), CO = col('#dbe7e4');
  let st = null, t = 0, shown = -1, dyn = null, nDyn = 0;
  const draw = () => {
    const k = Math.min(st.order.length, 2 + Math.floor(t * RATE)); if (k === shown) return; shown = k;
    drop(g, dyn); dyn = new THREE.Group(); g.add(dyn);
    const parent = new Map(), group = new Map(), placed = new Set();
    const find = (x) => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
    const union = (a, b) => { const ra = find(a), rb = find(b); if (ra === rb) return; parent.set(rb, ra); group.set(ra, Math.min(group.get(ra), group.get(rb))); };
    for (let i = 0; i < k; i++) {
      const id = st.order[i].cell; placed.add(id); parent.set(id, id); group.set(id, id === st.seeds[0] ? 0 : id === st.seeds[1] ? 1 : 2);
      for (const nid of st.links.get(id) ?? []) if (placed.has(nid)) union(nid, id);
    }
    const pos = [], cs = [];
    for (let i = 0; i < k; i++) {
      const id = st.order[i].cell;
      for (const nid of st.links.get(id) ?? []) {
        if (!placed.has(nid)) continue; const gp = group.get(find(id)), c = gp === 0 ? CA : gp === 1 ? CB : CO;
        pos.push(...st.p(id), ...st.p(nid)); pushC(cs, c, 2);
      }
    }
    const front = [], dead = [];
    for (const id of placed) for (const nid of st.cell.get(id).edgeNeighbors) if (nid >= 0 && !placed.has(nid) && !st.dead.has(nid)) { const c = st.cell.get(nid); ringSegs(front, st.w.cells[nid].pts, st.y(nid) + 0.05, 0.8, c.cx, c.cz); }
    if (k >= st.order.length) for (const id of st.dead) { const c = st.w.cells[id]; ringSegs(dead, c.pts, st.y(id) + 0.05, 0.8, c.cx, c.cz); }
    const merge = st.merges.filter((m) => m.at <= k && k - m.at < RATE), ring = [];
    for (const m of merge) { const [a, b] = m.cells, pa = st.p(a), pb = st.p(b); circleSegs(ring, (pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2 + 0.05, (pa[2] + pb[2]) / 2, 0.3 + 1.2 * (k - m.at) / RATE); }
    if (pos.length) dyn.add(lines(pos, 0xffffff, { colors: cs, order: 6 }));
    if (front.length) dyn.add(lines(front, 0xffffff, { opacity: 0.9, order: 5 }));
    if (dead.length) dyn.add(lines(dead, 0xc2564a, { order: 5 }));
    if (ring.length) dyn.add(lines(ring, 0xfff3a0, { depthTest: false, order: 7 }));
    nDyn = (pos.length + front.length + dead.length + ring.length) / 6;
  };
  return {
    refresh(w) {
      clear(); st = null; t = 0; shown = -1; dyn = null; nDyn = 0;
      const ids = frontierCells(w); if (ids.length < 2) return;
      const L = Lh(host), set = new Set(ids);
      const cells = ids.map((id) => { const c = w.cells[id]; return { id, n: c.n, cx: c.cx, cz: c.cz, edgeNeighbors: c.edgeNeighbors.map((n) => (set.has(n) ? n : -1)), edgeTwins: c.edgeTwins.map((tw, e) => (set.has(c.edgeNeighbors[e]) ? tw : -1)) }; });
      const cell = new Map(cells.map((c) => [c.id, c])), [a, b] = farPair(cells), seeds = {};
      for (const id of new Set([a, b])) { const tl = tileFor(cell.get(id)); if (tl) seeds[id] = tl.id; }
      let r; try { r = expandFrontier({ cells }, { tiles: TILES, seeds, walkable, prefer: preferH, seed: 1, twoFronts: true }); } catch { return; }
      const links = new Map(); for (const [x, y] of r.nav) { if (!links.has(x)) links.set(x, []); links.get(x).push(y); }
      const y = (id) => top(w, id) * L + 0.08;
      st = { w, order: r.order, links, cell, seeds: [a, b], dead: new Set(r.dead), merges: r.merges, y, p: (id) => [w.cells[id].cx, y(id), w.cells[id].cz],
        stats: { cells: cells.length, placed: r.order.length, nav: r.nav.length, dead: r.dead.length, merges: r.merges.length } };
      const sb = boxBatch(Object.keys(seeds).length, 0xffffff, { order: 8 });
      Object.keys(seeds).map(Number).forEach((id, i) => sb.set(i, ...st.p(id), 0.22, id === a ? CA : CB)); sb.done(); g.add(sb);
      draw();
    },
    update(dt) { if (!st) return; t += dt; if (t > st.order.length / RATE + HOLD) { t = 0; shown = -1; } draw(); },
    dispose,
    get count() { return st ? nDyn + 2 : 0; },
    get stats() { return st?.stats ?? null; },
  };
};
