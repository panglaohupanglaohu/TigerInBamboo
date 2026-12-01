// 高山圣城山形笔刷（2026-12-01 用户：「去掉原来的编辑菜单，保留旧城与新城的建筑模型，山型保留新城与旧城下面的台面，其他一概可以编辑」）。
//
// 编辑对象是信使真正踩的平滑原山面 citadel-oskar-grid-mountain-surface（体素山只是它的外观）：
//   · 在贴球局部坐标（citadelVoxelMountain.makeSphereFrame）铺一张 1 m 位移网格 D(x,z)，笔刷只改 D；
//   · 原山面每个顶点 = 原始位置沿径向抬 D(x,z)，同一位置的重复顶点得到同一位移，网格不开裂；
//   · 旧城 / 新城建筑、街面、台阶、广场的水平投影 + 外扩缓冲区构成锁定掩码，锁定区 D 恒为 0（台面与建筑不动）；
//   · 改完重建体素外观（__tmCitadelVoxel.rebuild），并通知行走 / 支撑缓存刷新，保证看到的山与走的山一致；
//   · D 稀疏存 localStorage，开局在体素化之前回放。
import * as THREE from 'three';
import { makeSphereFrame, buildHeightField } from './citadelVoxelMountain.js';
import { officialOceanLevelAt } from '../waterV8/officialOcean.js';

export const CITADEL_SCULPT_KEY = 'tm.citadel.mountain-sculpt.v1';
const SOURCE = 'citadel-oskar-grid-mountain-surface';
// 锁定来源：旧城 / 新城的建筑与可走台面（可见网格）
const LOCK_ROOTS = ['citadel-target-city-detail-candidate', 'highland-west-city', 'citadel-plaza-hero-statue', 'target-original-landmark-paving', 'citadel-old-shore-approach'];
const LOCK_SKIP = /cloud|forest|tree|canopy|cypress|planting|shrub|grass|vegetation|water|fall|ocean|bench-turf|light-volume|bird|banner|lantern-glow|highlight/i;
const MIN_HEIGHT = -2; // 压低不挖穿海面以下太多
const SLOPE_LIMIT = 1.15; // 笔刷造坡上限（每格高差 / 格宽；对角最陡 58.4° < 信使可站 60°）

const smooth01 = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const visibleChain = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };

/** 圣城山面的贴球坐标系；体素化与笔刷共用（缓存在原山面 userData，几何被编辑后也不漂）。 */
export function citadelMountainFrame(src, { seaR = 160, oceanLevelAt = officialOceanLevelAt } = {}) {
  if (src.userData.tmMountainFrame) return src.userData.tmMountainFrame;
  src.updateWorldMatrix(true, false);
  if (!src.geometry.boundingSphere) src.geometry.computeBoundingSphere();
  const up = src.geometry.boundingSphere.center.clone().applyMatrix4(src.matrixWorld).normalize();
  return (src.userData.tmMountainFrame = makeSphereFrame(up, seaR + oceanLevelAt(up)));
}

/** 旧城 / 新城锁定掩码：建筑三角形的水平投影按 bin 栅格化，hold 内全锁、到 fade 平滑放开。 */
export function buildCityLockMask(frame, castle, { bin = 2, hold = 3, fade = 8, roots = LOCK_ROOTS } = {}) {
  const marks = new Set(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Matrix4(), w = new THREE.Matrix4();
  const key = (x, z) => x * 100003 + z;
  const raster = () => {
    const x0 = Math.floor(Math.min(a.x, b.x, c.x) / bin), x1 = Math.floor(Math.max(a.x, b.x, c.x) / bin), z0 = Math.floor(Math.min(a.z, b.z, c.z) / bin), z1 = Math.floor(Math.max(a.z, b.z, c.z) / bin);
    for (const p of [a, b, c]) marks.add(key(Math.floor(p.x / bin), Math.floor(p.z / bin)));
    if ((x1 - x0 + 1) * (z1 - z0 + 1) > 4000) return;
    const d = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z); if (Math.abs(d) < 1e-9) return;
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const px = (x + 0.5) * bin, pz = (z + 0.5) * bin;
      const l1 = ((b.z - c.z) * (px - c.x) + (c.x - b.x) * (pz - c.z)) / d, l2 = ((c.z - a.z) * (px - c.x) + (a.x - c.x) * (pz - c.z)) / d;
      if (l1 >= -0.05 && l2 >= -0.05 && 1 - l1 - l2 >= -0.05) marks.add(key(x, z));
    }
  };
  let meshes = 0;
  for (const name of roots) {
    const root = castle.getObjectByName(name); if (!root || !visibleChain(root)) continue;
    root.updateWorldMatrix(true, true);
    root.traverse((o) => {
      if (!o.isMesh || !o.visible || !visibleChain(o) || LOCK_SKIP.test(o.name || '') || !o.geometry?.attributes?.position) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material]; if (mats.every((x) => !x || x.visible === false)) return;
      const g = o.geometry, pos = g.attributes.position, ix = g.index?.array, n = ix ? ix.length : pos.count;
      const count = o.isInstancedMesh ? Math.min(o.count, 4096) : 1;
      if (o.isInstancedMesh && n * count > 3e6) return;
      meshes++;
      for (let k = 0; k < count; k++) {
        if (o.isInstancedMesh) { o.getMatrixAt(k, m); w.multiplyMatrices(o.matrixWorld, m); } else w.copy(o.matrixWorld);
        for (let i = 0; i + 2 < n; i += 3) {
          frame.toLocal(a.fromBufferAttribute(pos, ix ? ix[i] : i).applyMatrix4(w), a);
          frame.toLocal(b.fromBufferAttribute(pos, ix ? ix[i + 1] : i + 1).applyMatrix4(w), b);
          frame.toLocal(c.fromBufferAttribute(pos, ix ? ix[i + 2] : i + 2).applyMatrix4(w), c);
          raster();
        }
      }
    });
  }
  const weights = new Map(), r = Math.ceil(fade / bin);
  for (const k of marks) {
    const x = Math.round(k / 100003), z = k - x * 100003;
    for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
      const dist = Math.hypot(dx, dz) * bin, wgt = dist <= hold ? 1 : 1 - smooth01((dist - hold) / (fade - hold)); if (wgt <= 0) continue;
      const kk = key(x + dx, z + dz); if ((weights.get(kk) ?? 0) < wgt) weights.set(kk, wgt);
    }
  }
  const lockAt = (x, z) => weights.get(key(Math.floor(x / bin), Math.floor(z / bin))) ?? 0;
  return { lockAt, weights, bin, marks: marks.size, meshes };
}

/**
 * 装上笔刷核心：回放存档位移；返回 { pick, stroke, apply, commit, undo, reset, save, ... }。
 * onTerrainChanged() 由调用方刷新行走 / 支撑缓存；体素外观经 globalThis.__tmCitadelVoxel.rebuild 重建。
 */
/**
 * 简化后的原山面在平缓处三角形很大（边长 10–100 m），笔刷半径内可能一个顶点都没有。这里把非索引三角网焊成共享顶点，
 * 按「最长边二分 + 邻面连带」（Rivara）细化：同一条边两侧一起切，细化前后形状完全一样、不出 T 形缝（信使不会从缝里掉下去）。
 * corners：每角贴球局部坐标（Float64Array 3·角数）；colors：每角颜色或 null；midpoint(a, b, out) 给出两点原始世界位置的直线中点（局部坐标）。
 */
export function createRefinableSurface(corners, colors, midpoint) {
  const V = [], C = [], T = [], alive = [], E = new Map(), weld = new Map();
  const ek = (a, b) => (a < b ? a * 4194304 + b : b * 4194304 + a);
  const vert = (x, y, z, r, g, b) => { V.push(x, y, z); C.push(r, g, b); return V.length / 3 - 1; };
  for (let i = 0; i < corners.length / 3; i++) {
    const x = corners[i * 3], y = corners[i * 3 + 1], z = corners[i * 3 + 2];
    const k = `${Math.round(x * 1e3)},${Math.round(y * 1e3)},${Math.round(z * 1e3)}`;
    let id = weld.get(k);
    if (id == null) { id = vert(x, y, z, colors ? colors[i * 3] : 1, colors ? colors[i * 3 + 1] : 1, colors ? colors[i * 3 + 2] : 1); weld.set(k, id); }
    T.push(id);
  }
  weld.clear();
  const link = (t) => { for (let j = 0; j < 3; j++) { const k = ek(T[3 * t + j], T[3 * t + (j + 1) % 3]); let s = E.get(k); if (!s) E.set(k, (s = new Set())); s.add(t); } };
  const unlink = (t) => { for (let j = 0; j < 3; j++) { const k = ek(T[3 * t + j], T[3 * t + (j + 1) % 3]), s = E.get(k); s?.delete(t); if (s && !s.size) E.delete(k); } alive[t] = 0; };
  for (let t = 0; t < T.length / 3; t++) { alive.push(1); link(t); }
  const len2 = (a, b) => { const dx = V[3 * a] - V[3 * b], dy = V[3 * a + 1] - V[3 * b + 1], dz = V[3 * a + 2] - V[3 * b + 2]; return dx * dx + dy * dy + dz * dz; };
  // 最长边（等长时按边键比大小，保证全网同一全序 → 递归必然终止）
  const longest = (t) => {
    let bu = -1, bv = -1, bl = -1, bk = -1;
    for (let j = 0; j < 3; j++) {
      const u = T[3 * t + j], v = T[3 * t + (j + 1) % 3], l = len2(u, v), k = ek(u, v);
      if (l > bl + 1e-9 || (Math.abs(l - bl) <= 1e-9 && k > bk)) { bu = u; bv = v; bl = l; bk = k; }
    }
    return [bu, bv, bl];
  };
  const m = new THREE.Vector3();
  function splitEdge(u, v, depth = 0) {
    const key = ek(u, v);
    for (let guard = 0; guard < 64; guard++) {
      let again = false;
      for (const n of E.get(key) ?? []) { const [p, q] = longest(n); if (ek(p, q) !== key) { if (depth > 200) return false; splitEdge(p, q, depth + 1); again = true; break; } }
      if (!again) break;
    }
    const list = [...(E.get(key) ?? [])];
    if (!list.length) return false;
    midpoint(u, v, m);
    const mid = vert(m.x, m.y, m.z, (C[3 * u] + C[3 * v]) / 2, (C[3 * u + 1] + C[3 * v + 1]) / 2, (C[3 * u + 2] + C[3 * v + 2]) / 2);
    for (const n of list) {
      const a = T[3 * n], b = T[3 * n + 1], c = T[3 * n + 2], P = [a, b, c];
      let i = 0; while (!((P[i] === u && P[(i + 1) % 3] === v) || (P[i] === v && P[(i + 1) % 3] === u))) i++;
      const p0 = P[i], p1 = P[(i + 1) % 3], w = P[(i + 2) % 3];
      unlink(n);
      for (const tri of [[p0, mid, w], [mid, p1, w]]) { T.push(...tri); alive.push(1); link(alive.length - 1); }
    }
    return true;
  }
  /** 细化 pick(t) 为真、最长边 > maxEdge 的三角形；返回新增三角形数（cap 封顶）。 */
  function refine(pick, maxEdge, cap = 300000) {
    const M2 = maxEdge * maxEdge, start = alive.length, q = [];
    for (let t = 0; t < alive.length; t++) if (alive[t] && longest(t)[2] > M2 && pick(t)) q.push(t);
    while (q.length && alive.length - start < cap) {
      const t = q.pop();
      if (!alive[t]) continue;
      const [u, v, l] = longest(t);
      if (l <= M2 || !pick(t)) continue;
      const before = alive.length;
      splitEdge(u, v);
      for (let n = before; n < alive.length; n++) if (alive[n]) q.push(n);
    }
    return alive.length - start;
  }
  /** 三角形在局部 xz 平面的包围盒 [minX, minZ, maxX, maxZ]。 */
  const box = (t) => {
    const a = T[3 * t], b = T[3 * t + 1], c = T[3 * t + 2];
    return [Math.min(V[3 * a], V[3 * b], V[3 * c]), Math.min(V[3 * a + 2], V[3 * b + 2], V[3 * c + 2]), Math.max(V[3 * a], V[3 * b], V[3 * c]), Math.max(V[3 * a + 2], V[3 * b + 2], V[3 * c + 2])];
  };
  /** 存活三角形的角 → 顶点表。 */
  const corners3 = () => { const out = []; for (let t = 0; t < alive.length; t++) if (alive[t]) out.push(T[3 * t], T[3 * t + 1], T[3 * t + 2]); return Int32Array.from(out); };
  return { V, C, refine, box, corners: corners3, get vertexCount() { return V.length / 3; }, get triangleCount() { let n = 0; for (const a of alive) n += a; return n; } };
}

export function attachCitadelMountainSculpt(castle, { onTerrainChanged = () => {}, storage = globalThis.localStorage, bin = 1, refineEdge = 2.5 } = {}) {
  const src = castle?.getObjectByName(SOURCE);
  if (!src?.geometry?.attributes?.position) return null;
  const frame = citadelMountainFrame(src);
  src.updateWorldMatrix(true, false);
  const pos0 = src.geometry.attributes.position, col0 = src.geometry.attributes.color, N = pos0.count;
  // 原始顶点（贴球局部坐标）焊成共享顶点的可细化网（见 createRefinableSurface）与原始山面高度场
  const corners = new Float64Array(N * 3), cols = col0 ? new Float32Array(N * 3) : null, v = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    frame.toLocal(v.fromBufferAttribute(pos0, i).applyMatrix4(src.matrixWorld), v); corners[i * 3] = v.x; corners[i * 3 + 1] = v.y; corners[i * 3 + 2] = v.z;
    if (cols) { cols[i * 3] = col0.getX(i); cols[i * 3 + 1] = col0.getY(i); cols[i * 3 + 2] = col0.getZ(i); }
  }
  const wa = new THREE.Vector3(), wb = new THREE.Vector3();
  const surf = createRefinableSurface(corners, cols, (a, b, out) => {
    const S = surf.V;
    frame.toWorld(S[3 * a], S[3 * a + 1], S[3 * a + 2], wa); frame.toWorld(S[3 * b], S[3 * b + 1], S[3 * b + 2], wb);
    return frame.toLocal(wa.add(wb).multiplyScalar(0.5), out);
  });
  let cornerIx = surf.corners(), applied = new Float32Array(surf.vertexCount), P = new Float32Array(surf.vertexCount * 3);
  for (let c = 0; c < cornerIx.length; c++) { const i = cornerIx[c]; P[3 * i] = pos0.getX(c); P[3 * i + 1] = pos0.getY(c); P[3 * i + 2] = pos0.getZ(c); }
  const baseMesh = new THREE.Mesh(src.geometry.clone()); baseMesh.matrixAutoUpdate = false; baseMesh.matrixWorld.copy(src.matrixWorld); baseMesh.updateWorldMatrix = () => {};
  const base = buildHeightField(frame, [baseMesh], 2); baseMesh.geometry.dispose();
  const { minX, maxX, minZ, maxZ } = base.bounds;
  const ox = Math.floor(minX) - 2, oz = Math.floor(minZ) - 2, nx = Math.ceil((maxX - ox) / bin) + 3, nz = Math.ceil((maxZ - oz) / bin) + 3;
  const D = new Float32Array(nx * nz);
  const baseGrid = new Float32Array(nx * nz).fill(NaN);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const h = base.heightAt(ox + i * bin, oz + j * bin); if (h != null) baseGrid[j * nx + i] = h; }
  const lock = buildCityLockMask(frame, castle);
  const lockGrid = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) lockGrid[j * nx + i] = lock.lockAt(ox + i * bin, oz + j * bin);
  const meta = { v: 1, bin, ox, oz, nx, nz, verts: N };

  const dAt = (x, z) => {
    const fx = (x - ox) / bin, fz = (z - oz) / bin, i = Math.floor(fx), j = Math.floor(fz);
    if (i < 0 || j < 0 || i >= nx - 1 || j >= nz - 1) return 0;
    const tx = fx - i, tz = fz - j, k = j * nx + i;
    return (D[k] * (1 - tx) + D[k + 1] * tx) * (1 - tz) + (D[k + nx] * (1 - tx) + D[k + nx + 1] * tx) * tz;
  };
  const heightAt = (x, z) => { const h = base.heightAt(x, z); return h == null ? null : h + dAt(x, z); };

  const inv = new THREE.Matrix4(), w = new THREE.Vector3();
  function writeCorners() {
    const attr = src.geometry.attributes.position, a = attr.array;
    for (let c = 0; c < cornerIx.length; c++) { const i = cornerIx[c]; a[3 * c] = P[3 * i]; a[3 * c + 1] = P[3 * i + 1]; a[3 * c + 2] = P[3 * i + 2]; }
    attr.needsUpdate = true; src.geometry.computeBoundingSphere(); src.geometry.computeBoundingBox();
  }
  /** 把位移网格写回原山面顶点（只重算位移变了的顶点）。 */
  function apply() {
    src.updateWorldMatrix(true, false); inv.copy(src.matrixWorld).invert();
    const S = surf.V, n = surf.vertexCount;
    let moved = 0;
    for (let i = 0; i < n; i++) {
      const x = S[i * 3], z = S[i * 3 + 2], d = dAt(x, z);
      if (Math.abs(d - applied[i]) < 1e-4) continue;
      applied[i] = d; moved++;
      frame.toWorld(x, S[i * 3 + 1] + d, z, w).applyMatrix4(inv);
      P[3 * i] = w.x; P[3 * i + 1] = w.y; P[3 * i + 2] = w.z;
    }
    if (moved) writeCorners();
    return moved;
  }
  /** 细化后换整套顶点属性（原山面仍是非索引网，只是三角形变多）。 */
  function rebuildTopology() {
    const n = surf.vertexCount;
    if (n > applied.length) {
      const a2 = new Float32Array(n).fill(NaN); a2.set(applied); applied = a2;
      const p2 = new Float32Array(n * 3); p2.set(P); P = p2;
    }
    cornerIx = surf.corners();
    const g = src.geometry, C = surf.C;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cornerIx.length * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(cornerIx.length * 3), 3));
    if (g.attributes.color) {
      const ca = new Float32Array(cornerIx.length * 3);
      for (let c = 0; c < cornerIx.length; c++) { const i = cornerIx[c]; ca[3 * c] = C[3 * i]; ca[3 * c + 1] = C[3 * i + 1]; ca[3 * c + 2] = C[3 * i + 2]; }
      g.setAttribute('color', new THREE.BufferAttribute(ca, 3));
    }
    apply(); writeCorners(); g.computeVertexNormals();
    if (report) report.tris = surf.triangleCount;
  }
  /** 笔刷圈（外扩 2 m）里的大三角先细化到 ≤ refineEdge 米。 */
  const refinedCircles = [];
  function refineAround(x, z, r) {
    if (refinedCircles.some((c) => Math.hypot(x - c[0], z - c[1]) + r <= c[2])) return 0;
    refinedCircles.push([x, z, r + 1.5]); if (refinedCircles.length > 256) refinedCircles.shift();
    const R2 = (r + 2) ** 2;
    const added = surf.refine((t) => { const b = surf.box(t), dx = Math.max(b[0] - x, 0, x - b[2]), dz = Math.max(b[1] - z, 0, z - b[3]); return dx * dx + dz * dz <= R2; }, refineEdge);
    if (added) rebuildTopology();
    return added;
  }
  /** 回放存档：有位移的格子附近（4 m 块 ± 2 m）细化。 */
  function refineEdited() {
    const B = 4, blocks = new Set();
    for (let k = 0; k < D.length; k++) if (Math.abs(D[k]) > 0.005) blocks.add(Math.floor((ox + (k % nx) * bin) / B) * 100003 + Math.floor((oz + Math.floor(k / nx) * bin) / B));
    if (!blocks.size) return 0;
    const added = surf.refine((t) => {
      const b = surf.box(t);
      for (let i = Math.floor((b[0] - 2) / B); i <= Math.floor((b[2] + 2) / B); i++) for (let j = Math.floor((b[1] - 2) / B); j <= Math.floor((b[3] + 2) / B); j++) if (blocks.has(i * 100003 + j)) return true;
      return false;
    }, refineEdge);
    if (added) rebuildTopology();
    return added;
  }
  let report = null;

  const listeners = new Set();
  let dirty = false, edits = 0;
  /** 改完一笔：法线、体素外观、行走缓存一起刷新。 */
  function commit({ voxel = true, terrain = true } = {}) {
    apply();
    src.geometry.computeVertexNormals();
    src.userData.tmGeometryVersion = (src.userData.tmGeometryVersion || 0) + 1;
    let voxelReport = null;
    if (voxel) { try { voxelReport = globalThis.__tmCitadelVoxel?.src === src ? globalThis.__tmCitadelVoxel.rebuild() : null; } catch (e) { console.warn('[citadelSculpt] voxel rebuild', e); } }
    if (terrain) { try { onTerrainChanged(); } catch (e) { console.warn('[citadelSculpt] terrain refresh', e); } }
    for (const fn of listeners) fn(state());
    return voxelReport;
  }

  // 撤销栈：每笔开始存一份 D
  const undoStack = [], redoStack = [];
  let strokeTarget = null;
  function beginStroke(x, z) { undoStack.push(D.slice()); if (undoStack.length > 12) undoStack.shift(); redoStack.length = 0; strokeTarget = heightAt(x, z); }

  /**
   * 笔刷一步：mode = raise | lower | smooth | flatten；radius 米；strength 米/秒（smooth/flatten 为每秒趋近比例 ×0.5）。
   * 返回本步实际改动的格数（锁定区与山外不计）。
   */
  function stroke(x, z, { mode = 'raise', radius = 12, strength = 4, dt = 1 / 30 } = {}) {
    refineAround(x, z, Math.max(1, radius));
    const r = Math.max(1, radius), i0 = Math.max(1, Math.floor((x - r - ox) / bin)), i1 = Math.min(nx - 2, Math.ceil((x + r - ox) / bin));
    const j0 = Math.max(1, Math.floor((z - r - oz) / bin)), j1 = Math.min(nz - 2, Math.ceil((z + r - oz) / bin));
    let blur = null;
    if (mode === 'smooth') {
      blur = new Map();
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        let s = 0, c = 0;
        for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const k = (j + dj) * nx + i + di, h = baseGrid[k]; if (Number.isFinite(h)) { s += h + D[k]; c++; } }
        if (c) blur.set(j * nx + i, s / c);
      }
    }
    const rate = Math.min(1, strength * 0.5 * dt);
    let changed = 0;
    const touched = [];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * nx + i, h0 = baseGrid[k]; if (!Number.isFinite(h0)) continue;
      const dist = Math.hypot(ox + i * bin - x, oz + j * bin - z); if (dist > r) continue;
      const q = 1 - (dist / r) ** 2, eff = q * q * (1 - lockGrid[k]); if (eff <= 1e-3) continue;
      const h = h0 + D[k];
      let next = D[k];
      if (mode === 'raise') next += strength * dt * eff;
      else if (mode === 'lower') next -= strength * dt * eff;
      else if (mode === 'smooth') { const t = blur.get(k); if (t == null) continue; next += (t - h) * rate * eff; }
      else if (mode === 'flatten') { if (strokeTarget == null) continue; next += (strokeTarget - h) * rate * eff; }
      next = Math.max(MIN_HEIGHT - h0, Math.min(60, next));
      if (next !== D[k]) { touched.push(k, D[k]); D[k] = next; changed++; }
    }
    if (touched.length) limitSlope(touched);
    if (changed) { dirty = true; edits++; }
    return changed;
  }

  // 坡度上限：笔刷改过的格子与 4 邻格高差 ≤ max(SLOPE_LIMIT×格宽, 原山同位置高差)，对角最陡 58.4° < 信使可站 60°，
  // 避免笔刷堆出站不住的陡壁（信使会沿陡壁陷进山体）。只把格子往笔画前的值拉回，不反向改。
  const NB = [1, -1, nx, -nx];
  function limitSlope(touched) {
    const talus = SLOPE_LIMIT * bin;
    for (let pass = 0; pass < 4; pass++) {
      const fwd = (pass & 1) === 0;
      for (let t = 0; t < touched.length; t += 2) {
        const n2 = fwd ? t : touched.length - 2 - t, k = touched[n2], prev = touched[n2 + 1], h0 = baseGrid[k];
        const up = D[k] > prev;
        if (D[k] === prev) continue;
        for (const o of NB) {
          const n = k + o, hb = baseGrid[n]; if (!Number.isFinite(hb)) continue;
          const allowed = Math.max(talus, Math.abs(h0 - hb)), hn = hb + D[n];
          if (up) { const lim = hn + allowed - h0; if (D[k] > lim) D[k] = Math.max(prev, lim); }
          else { const lim = hn - allowed - h0; if (D[k] < lim) D[k] = Math.min(prev, lim); }
        }
      }
    }
  }

  function serialize() {
    const cells = [];
    for (let k = 0; k < D.length; k++) if (Math.abs(D[k]) > 0.005) cells.push(k, Math.round(D[k] * 100));
    return { ...meta, cells };
  }
  function load(data) {
    if (!data || data.v !== 1 || data.bin !== bin || data.ox !== ox || data.oz !== oz || data.nx !== nx || data.nz !== nz || !Array.isArray(data.cells)) return false;
    D.fill(0);
    for (let n = 0; n + 1 < data.cells.length; n += 2) { const k = data.cells[n]; if (k >= 0 && k < D.length && lockGrid[k] < 1) D[k] = data.cells[n + 1] / 100 * (1 - lockGrid[k]); }
    return true;
  }
  function save() {
    try { const data = serialize(); if (data.cells.length) storage?.setItem(CITADEL_SCULPT_KEY, JSON.stringify(data)); else storage?.removeItem(CITADEL_SCULPT_KEY); dirty = false; for (const fn of listeners) fn(state()); return true; }
    catch (e) { console.warn('[citadelSculpt] save', e); return false; }
  }
  function undo() { const prev = undoStack.pop(); if (!prev) return false; redoStack.push(D.slice()); D.set(prev); dirty = true; commit(); return true; }
  function redo() { const next = redoStack.pop(); if (!next) return false; undoStack.push(D.slice()); D.set(next); dirty = true; commit(); return true; }
  function reset() { undoStack.push(D.slice()); D.fill(0); dirty = true; commit(); return true; }
  function editedCells() { let n = 0; for (let k = 0; k < D.length; k++) if (Math.abs(D[k]) > 0.005) n++; return n; }
  function state() { return { dirty, edits, editedCells: editedCells(), canUndo: undoStack.length > 0, canRedo: redoStack.length > 0 }; }

  // 拾取：原山面材质隐藏，用共享几何的代理网格做射线
  const proxy = new THREE.Mesh(src.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  proxy.matrixAutoUpdate = false;
  const ray = new THREE.Raycaster();
  /** 射线命中原山面 → { world, x, z, locked }。 */
  function pick(origin, direction, far = 2000) {
    src.updateWorldMatrix(true, false); proxy.geometry = src.geometry; proxy.matrixWorld.copy(src.matrixWorld);
    ray.set(origin, direction); ray.far = far;
    const hit = ray.intersectObject(proxy, false)[0]; if (!hit) return null;
    const l = frame.toLocal(hit.point, new THREE.Vector3());
    return { world: hit.point.clone(), x: l.x, z: l.z, y: l.y, locked: lock.lockAt(l.x, l.z) };
  }
  const toWorld = (x, y, z, out) => frame.toWorld(x, y, z, out);
  const lockAt = (x, z) => lock.lockAt(x, z);

  // 开局回放存档（体素化之前调用 → 体素直接按改后山形生成）
  let restored = false;
  try { const raw = storage?.getItem(CITADEL_SCULPT_KEY); if (raw && load(JSON.parse(raw))) { refineEdited(); apply(); src.geometry.computeVertexNormals(); restored = editedCells() > 0; } } catch (e) { console.warn('[citadelSculpt] restore', e); }

  report = { tris: surf.triangleCount, sourceTris: N / 3, verts: N, grid: [nx, nz], bin, lockMeshes: lock.meshes, lockMarks: lock.marks, lockedCells: lockGrid.reduce((s, x) => s + (x >= 1 ? 1 : 0), 0), landCells: baseGrid.reduce((s, x) => s + (Number.isFinite(x) ? 1 : 0), 0), restored };
  // 笔刷抬高了脚下的山面时，信使会被埋进山里、刷新行走缓存后直落海面：把被改动格子里埋着的点抬回新山面。
  // 只处理非锁定且有改动的格子（建筑、台面、桥下和未改动的悬崖下方都不动）。
  const _lift = new THREE.Vector3();
  function liftBuried(worldPos, out = new THREE.Vector3(), { clearance = 0.05, maxDepth = 40 } = {}) {
    const l = frame.toLocal(worldPos, _lift);
    if (lockAt(l.x, l.z) >= 0.5 || Math.abs(dAt(l.x, l.z)) < 0.01) return null;
    const h = heightAt(l.x, l.z);
    if (h == null || l.y >= h - clearance || l.y < h - maxDepth) return null;
    return toWorld(l.x, h + clearance, l.z, out);
  }
  const api = { report, frame, src, pick, stroke, beginStroke, apply, commit, undo, redo, reset, save, serialize, load, heightAt, lockAt, toWorld, liftBuried, displacementAt: dAt, state, lockBins: lock.weights, lockBin: lock.bin, onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); } };
  globalThis.__tmCitadelSculpt = api;
  return api;
}
