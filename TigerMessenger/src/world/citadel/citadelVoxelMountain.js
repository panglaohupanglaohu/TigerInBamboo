// 高山圣城山体体素化（2026-11-10 用户：「建筑下基础平面不动，将原来的山体体素化，减少面……计算的方式简单可行」）。
//
// 做法（全部复用 REACodeRefactoring 的地形管线，vendor 副本）：
//   1. 在圣城中心取「贴球」局部坐标（x,z = 沿球面弧长，y = 离海面径向高度，单位米），把原山体 citadel-oskar-grid-mountain-surface 的三角形
//      全部换到这个坐标、按水平格分桶；
//   2. 铺一张 REA 不规则四边形网格（core/grid.js buildQuadGrid），每格中心竖直向下取原山面最高点 → 按层高取整写进 REA World（core/world.js）；
//   3. 用 REA 地形网格生成（terrain/terrainmesh.js buildTerrain：台地顶扇形混色、崖壁按层明暗 + 沉积线、崖顶暖色亮边、草皮垂边）出新山体；
//   4. 顶点从贴球坐标换回世界、再换到原山体父节点的局部坐标，挂在原山体旁边；
//   5. 原山体**不删、不改几何**：只把它的材质换成 visible=false 的克隆——走路 / 放房子 / 种树 / 岸线这些消费者仍读原平滑山面
//      （「建筑下基础平面不动」）；背光亮边层同样隐藏。
// 层数受 REA World 上限（MAX_LEVEL 12）限制：层高 = 山高 / 11 向上取整到 0.5 m。格宽默认 6 m（?citadelVoxelCell=），?citadelVoxel=0 关。
import * as THREE from 'three';
import { buildQuadGrid } from '../../vendor/townscaper-rea-refactoring/src/core/grid.js';
import { decorateCells } from '../../vendor/townscaper-rea-refactoring/src/core/spatial.js';
import { World, MAX_LEVEL } from '../../vendor/townscaper-rea-refactoring/src/core/world.js';
import { MeshWriter } from '../../vendor/townscaper-rea-refactoring/src/core/meshwriter.js';
import { buildTerrain } from '../../vendor/townscaper-rea-refactoring/src/terrain/terrainmesh.js';
import { officialOceanLevelAt } from '../waterV8/officialOcean.js';

const SOURCE = 'citadel-oskar-grid-mountain-surface';

/** 贴球局部坐标系（米）。center = 圣城中心方向上的海面点。 */
export function makeSphereFrame(up, seaR) {
  up = up.clone().normalize();
  const east = new THREE.Vector3(0, 1, 0).cross(up); if (east.lengthSq() < 1e-6) east.set(1, 0, 0); east.normalize();
  const north = up.clone().cross(east).normalize();
  return {
    up, east, north, seaR,
    toLocal(w, out = new THREE.Vector3()) {
      const r = w.length() || 1, d = Math.max(-1, Math.min(1, w.dot(up) / r)), th = Math.acos(d);
      const h = w.clone().multiplyScalar(1 / r).addScaledVector(up, -d), hl = h.length(), rho = th * seaR;
      if (hl < 1e-12) return out.set(0, r - seaR, 0);
      h.multiplyScalar(1 / hl);
      return out.set(h.dot(east) * rho, r - seaR, -h.dot(north) * rho);
    },
    toWorld(x, y, z, out = new THREE.Vector3()) {
      const rho = Math.hypot(x, z), th = rho / seaR, R = seaR + y;
      if (rho < 1e-9) return out.copy(up).multiplyScalar(R);
      const t = east.clone().multiplyScalar(x / rho).addScaledVector(north, -z / rho);
      return out.copy(up).multiplyScalar(Math.cos(th)).addScaledVector(t, Math.sin(th)).multiplyScalar(R);
    },
  };
}

/**
 * 把一组三角形（世界坐标）按局部 xz 分桶，返回 heightAt(x,z)：该点径向线与三角形交点的最高 y（局部米）。
 * 三角形在世界里是平的：大三角（10–100 m）在贴球坐标里中间比三个角的线性插值低（弦下垂，50 m 边约 1.6 m），
 * 所以交点按世界坐标精确求（Möller–Trumbore，射线从球心出发），局部坐标只用来分桶。
 */
export function buildHeightField(frame, meshes, bin = 2) {
  const bins = new Map(), tris = [], world = [], PAD = 0.5;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const la = new THREE.Vector3(), lb = new THREE.Vector3(), lc = new THREE.Vector3();
  for (const o of meshes) {
    o.updateWorldMatrix(true, false);
    const g = o.geometry, pos = g.attributes.position, ix = g.index?.array, n = ix ? ix.length : pos.count;
    for (let i = 0; i < n; i += 3) {
      a.fromBufferAttribute(pos, ix ? ix[i] : i).applyMatrix4(o.matrixWorld);
      b.fromBufferAttribute(pos, ix ? ix[i + 1] : i + 1).applyMatrix4(o.matrixWorld);
      c.fromBufferAttribute(pos, ix ? ix[i + 2] : i + 2).applyMatrix4(o.matrixWorld);
      frame.toLocal(a, la); frame.toLocal(b, lb); frame.toLocal(c, lc);
      const k = tris.length; tris.push(la.x, la.y, la.z, lb.x, lb.y, lb.z, lc.x, lc.y, lc.z); world.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      const x0 = Math.floor((Math.min(la.x, lb.x, lc.x) - PAD) / bin), x1 = Math.floor((Math.max(la.x, lb.x, lc.x) + PAD) / bin), z0 = Math.floor((Math.min(la.z, lb.z, lc.z) - PAD) / bin), z1 = Math.floor((Math.max(la.z, lb.z, lc.z) + PAD) / bin);
      if ((x1 - x0 + 1) * (z1 - z0 + 1) > 2500) continue;
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const key = x * 100003 + z; let l = bins.get(key); if (!l) bins.set(key, (l = [])); l.push(k); }
    }
  }
  const T = Float32Array.from(tris), Wd = Float64Array.from(world);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, maxY = -Infinity;
  for (let i = 0; i < T.length; i += 3) { minX = Math.min(minX, T[i]); maxX = Math.max(maxX, T[i]); maxY = Math.max(maxY, T[i + 1]); minZ = Math.min(minZ, T[i + 2]); maxZ = Math.max(maxZ, T[i + 2]); }
  const dir = new THREE.Vector3();
  const heightAt = (x, z) => {
    const l = bins.get(Math.floor(x / bin) * 100003 + Math.floor(z / bin)); if (!l) return null;
    frame.toWorld(x, 0, z, dir).normalize();
    const dx = dir.x, dy = dir.y, dz = dir.z;
    let best = null;
    for (const k of l) {
      const ax = Wd[k], ay = Wd[k + 1], az = Wd[k + 2];
      const e1x = Wd[k + 3] - ax, e1y = Wd[k + 4] - ay, e1z = Wd[k + 5] - az, e2x = Wd[k + 6] - ax, e2y = Wd[k + 7] - ay, e2z = Wd[k + 8] - az;
      const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(det) < 1e-12) continue;
      const inv = 1 / det, sx = -ax, sy = -ay, sz = -az, u = (sx * px + sy * py + sz * pz) * inv;
      if (u < -1e-6 || u > 1 + 1e-6) continue;
      const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (dx * qx + dy * qy + dz * qz) * inv;
      if (v < -1e-6 || u + v > 1 + 1e-6) continue;
      const t = (e2x * qx + e2y * qy + e2z * qz) * inv; if (t <= 0) continue;
      const y = t - frame.seaR; if (best === null || y > best) best = y;
    }
    return best;
  };
  return { heightAt, tris: T.length / 9, bounds: { minX, maxX, minZ, maxZ, maxY } };
}

// 步道：街面、踏步、台阶、广场、门槛、路基等贴地可走的建筑网格（2026-12-01 用户选「步道附近体素顶跟随行走面，只改局部」）。
const WALKWAY = /street|tread|stair|step|path|plaza|paving|landing|road|alley|lane|walk|sill|route|court|footing|podium|terrace|bridge|quay|promenade|square|apron|shelf|plinth|floor|gate|curb/i;
const NOT_WALKWAY = /cloud|canopy|leaf|tree|trunk|water|fountain|voxel|oskar-grid-mountain|highlight|lantern|window|roof|railing|parapet|coping/i;

/**
 * 步道邻域权重 weightAt(x,z)∈[0,1]（贴球局部米）：离贴地步道 ≤ near 米为 1，far 米外为 0，中间平滑过渡。
 * 只收离原山面竖直 ≤ maxLift 米的步道点（桥面、塔楼高处不算）。
 */
export function buildWalkwayMask(frame, field, meshes, { bin = 2, near = 8, far = 16, maxLift = 4 } = {}) {
  const marks = new Set(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3();
  const mark = (q) => { const s = field.heightAt(q.x, q.z); if (s == null || Math.abs(q.y - s) > maxLift) return; marks.add(Math.floor(q.x / bin) * 100003 + Math.floor(q.z / bin)); };
  for (const o of meshes) {
    o.updateWorldMatrix(true, false);
    const pos = o.geometry?.attributes?.position; if (!pos) continue;
    const ix = o.geometry.index?.array, n = ix ? ix.length : pos.count - (pos.count % 3);
    for (let i = 0; i < n; i += 3) {
      frame.toLocal(a.fromBufferAttribute(pos, ix ? ix[i] : i).applyMatrix4(o.matrixWorld), a);
      frame.toLocal(b.fromBufferAttribute(pos, ix ? ix[i + 1] : i + 1).applyMatrix4(o.matrixWorld), b);
      frame.toLocal(c.fromBufferAttribute(pos, ix ? ix[i + 2] : i + 2).applyMatrix4(o.matrixWorld), c);
      const k = Math.min(24, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / bin));
      for (let u = 0; u <= k; u++) for (let v = 0; v <= k - u; v++) {
        const s = u / k || 0, t = v / k || 0;
        mark(p.copy(a).multiplyScalar(1 - s - t).addScaledVector(b, s).addScaledVector(c, t));
      }
    }
  }
  const W = new Map(), R = Math.ceil(far / bin);
  for (const key of marks) {
    const bx = Math.round(key / 100003), bz = key - bx * 100003;
    for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) {
      const d = Math.hypot(dx, dz) * bin; if (d >= far) continue;
      const t = d <= near ? 1 : 1 - (d - near) / (far - near), w = t * t * (3 - 2 * t);
      const kk = (bx + dx) * 100003 + bz + dz; if (w > (W.get(kk) ?? 0)) W.set(kk, w);
    }
  }
  const at = (x, z) => W.get(Math.floor(x / bin) * 100003 + Math.floor(z / bin)) ?? 0;
  // 双线性：格中心之间插值，避免过渡带出现 2 m 台阶
  const weightAt = (x, z) => {
    const fx = x / bin - 0.5, fz = z / bin - 0.5, x0 = Math.floor(fx), z0 = Math.floor(fz), tx = fx - x0, tz = fz - z0;
    const g = (i, j) => W.get((x0 + i) * 100003 + z0 + j) ?? 0;
    return (g(0, 0) * (1 - tx) + g(1, 0) * tx) * (1 - tz) + (g(0, 1) * (1 - tx) + g(1, 1) * tx) * tz;
  };
  return { weightAt, at, marks: marks.size, bins: W.size };
}

/**
 * 纯计算：原山体 → REA World → REA 地形网格（贴球局部米坐标转回世界）。
 * follow(x,z, field) → 0..1：该处体素顶向原山面（行走面）靠拢的比例；1 = 顶面贴行走面、崖面压扁消失。
 * 返回 { geometry(世界坐标), stats }。
 */
/** 非索引几何：选中的朝上三角形按最长边细分成 k² 个小三角（所有属性线性插值），其余原样拷贝。坐标为 REA 网格单位，unit 米/单位。 */
export function subdivideTops(g, unit, step, pick, { walls = false } = {}) {
  const pos = g.attributes.position, n = pos.count - (pos.count % 3), names = Object.keys(g.attributes);
  const ks = new Uint8Array(n / 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), nn = new THREE.Vector3();
  let total = 0;
  for (let t = 0; t < n / 3; t++) {
    a.fromBufferAttribute(pos, 3 * t); b.fromBufferAttribute(pos, 3 * t + 1); c.fromBufferAttribute(pos, 3 * t + 2);
    nn.subVectors(b, a).cross(c.clone().sub(a));
    let k = 1;
    const len = nn.length();
    if (len > 1e-9 && (walls || Math.abs(nn.y) / len > 0.7)) {
      const mx = (a.x + b.x + c.x) / 3, mz = (a.z + b.z + c.z) / 3;
      if (pick(mx * unit, mz * unit) || pick(a.x * unit, a.z * unit) || pick(b.x * unit, b.z * unit) || pick(c.x * unit, c.z * unit))
        k = Math.min(16, Math.max(1, Math.ceil((Math.max(Math.hypot(a.x - b.x, a.z - b.z), Math.hypot(b.x - c.x, b.z - c.z), Math.hypot(c.x - a.x, c.z - a.z)) * unit) / step)));
    }
    ks[t] = k; total += k * k;
  }
  if (total === n / 3) return g;
  const out = new THREE.BufferGeometry(), src = names.map((nm) => g.attributes[nm]), dst = src.map((at) => new Float32Array(total * 3 * at.itemSize));
  let o = 0;
  const put = (t, u, v) => {   // 顶点 = (1-u-v)·A + u·B + v·C
    for (let j = 0; j < src.length; j++) {
      const at = src[j], s = at.itemSize, d = dst[j];
      for (let q = 0; q < s; q++) d[o * s + q] = at.getComponent(3 * t, q) * (1 - u - v) + at.getComponent(3 * t + 1, q) * u + at.getComponent(3 * t + 2, q) * v;
    }
    o++;
  };
  for (let t = 0; t < n / 3; t++) {
    const k = ks[t];
    for (let i = 0; i < k; i++) for (let j = 0; j < k - i; j++) {
      put(t, i / k, j / k); put(t, (i + 1) / k, j / k); put(t, i / k, (j + 1) / k);
      if (j < k - i - 1) { put(t, (i + 1) / k, j / k); put(t, (i + 1) / k, (j + 1) / k); put(t, i / k, (j + 1) / k); }
    }
  }
  names.forEach((nm, j) => out.setAttribute(nm, new THREE.Float32BufferAttribute(dst[j], src[j].itemSize)));
  g.dispose();
  return out;
}

export function voxelizeMountain({ frame, meshes, cell = 6, level = null, seaMin = 0.3, follow = null, followBias = 0.05, followStep = 1.5, followWalls = true, followSplitMin = 0.5, field: given = null }) {
  const field = given ?? buildHeightField(frame, meshes, Math.max(1, cell / 3));
  const { bounds } = field;
  const L = level ?? Math.max(1, Math.ceil((bounds.maxY / (MAX_LEVEL - 1)) * 2) / 2);
  const extent = Math.max(Math.abs(bounds.minX), Math.abs(bounds.maxX), Math.abs(bounds.minZ), Math.abs(bounds.maxZ));
  // REA 网格的格子比 hexSize 小（四边形约 0.46 单位）：先建一张小网格量平均边长与覆盖半径，再按格宽 cell 米定单位缩放 unit 和需要的网格半径。
  const probe = decorateCells(buildQuadGrid({ radius: 6, hexSize: 1, seed: 20261110 }));
  const edgeOf = (gr) => { let s = 0, n = 0; for (const c of gr.cells) for (let i = 0; i < c.n; i++) { const a = c.pts[i], b = c.pts[(i + 1) % c.n]; s += Math.hypot(a.x - b.x, a.z - b.z); n++; } return s / n; };
  const reach = (gr) => Math.min(...gr.cells.filter((c) => c.edgeNeighbors.some((x) => x < 0)).map((c) => Math.hypot(c.cx, c.cz)));
  const unit = cell / edgeOf(probe);                       // 1 网格单位 = unit 米
  const radius = Math.max(4, Math.ceil(6 * (extent + cell) / (reach(probe) * unit)) + 1);
  const grid = decorateCells(buildQuadGrid({ radius, hexSize: 1, seed: 20261110 }));
  const world = new World(grid);
  let land = 0, maxLv = 0;
  for (const c of grid.cells) {
    const y = field.heightAt(c.cx * unit, c.cz * unit);
    if (y == null || y < seaMin) continue;
    const lv = Math.max(1, Math.min(MAX_LEVEL - 1, Math.round(y / L)));
    world.fill(c, lv, { rock: true }); land++; maxLv = Math.max(maxLv, lv);
  }
  world.touch();
  const w = new MeshWriter();
  buildTerrain(w, world, { L: L / unit });
  let g = w.toGeometry();
  // 6 m 的体素顶面只有格角几个顶点，贴到起伏的行走面上中间会悬空 / 埋脚：跟随区里的三角形（含随后压扁的崖壁）先按水平边长细分到 ≈followStep 米再贴。
  if (follow) g = subdivideTops(g, unit, followStep, (x, z) => follow(x, z, field) >= followSplitMin, { walls: followWalls });
  // 单位 → 米 → 世界（贴球）
  const pos = g.attributes.position, v = new THREE.Vector3();
  let followed = 0;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) * unit, z = pos.getZ(i) * unit;
    let y = pos.getY(i) * unit;
    const w = follow ? follow(x, z, field) : 0;
    if (w > 0) {
      const s = field.heightAt(x, z);
      if (s != null) {
        // 顶面 / 唇边的毫米级抬高保留，崖面、沉积线、草皮垂边全部收向行走面（崖面退化为零面积）
        const r = y - Math.round(y / L) * L, keep = Math.abs(r) < 0.02 ? r : 0;
        y += w * (s - followBias + keep - y); followed++;
      }
    }
    frame.toWorld(x, y, z, v); pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  g.deleteAttribute('normal'); g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox();
  return { geometry: g, world, field, stats: { followedVerts: followed, sourceTris: field.tris, voxelTris: pos.count / 3, cells: grid.cells.length, land, maxLevel: maxLv, cell, unit: +unit.toFixed(2), level: L, radius, extent: +extent.toFixed(1), maxY: +bounds.maxY.toFixed(1) } };
}

/** 装进游戏：生成体素山体、隐藏原山体显示（几何留作地面）。 */
/** 贴地步道网格：城堡里名字像街面 / 踏步 / 广场的可见网格。 */
export function collectWalkwayMeshes(castle) {
  const out = [], visible = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  castle.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && WALKWAY.test(o.name || '') && !NOT_WALKWAY.test(o.name || '') && visible(o)) out.push(o); });
  return out;
}

/** 装进游戏：生成体素山体、隐藏原山体显示（几何留作地面）。 */
export function installCitadelVoxelMountain(castle, { seaR = 160, oceanLevelAt = officialOceanLevelAt } = {}) {
  const q = new URLSearchParams(globalThis.location?.search || '');
  if (q.get('citadelVoxel') === '0' || !castle) return { skipped: true };
  const src = castle.getObjectByName(SOURCE);
  if (!src?.geometry?.attributes?.position || src.userData.tmVoxelized) return { skipped: !src ? 'no-source' : 'done' };
  const t0 = performance.now();
  src.updateWorldMatrix(true, false);
  if (!src.geometry.boundingSphere) src.geometry.computeBoundingSphere();
  const centre = src.geometry.boundingSphere.center.clone().applyMatrix4(src.matrixWorld), up = centre.clone().normalize();
  // 山形笔刷（citadelMountainSculpt.js）先装时已按原始几何定好坐标系，复用它，编辑后的包围球不让坐标系漂移
  const frame = src.userData.tmMountainFrame ?? (src.userData.tmMountainFrame = makeSphereFrame(up, seaR + oceanLevelAt(up)));
  const cell = Number(q.get('citadelVoxelCell')) > 0 ? Number(q.get('citadelVoxelCell')) : 6;
  const level = Number(q.get('citadelVoxelLevel')) > 0 ? Number(q.get('citadelVoxelLevel')) : null;
  // 步道附近体素顶跟随行走面（?citadelVoxelFollow=0 关；?citadelVoxelFollowNear= / Far= 调半径，米）
  const followOn = q.get('citadelVoxelFollow') !== '0';
  const near = Number(q.get('citadelVoxelFollowNear')) > 0 ? Number(q.get('citadelVoxelFollowNear')) : 8;
  const far = Math.max(near + 1, Number(q.get('citadelVoxelFollowFar')) > 0 ? Number(q.get('citadelVoxelFollowFar')) : 16);
  const walkways = followOn ? collectWalkwayMeshes(castle) : [];
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  mat.name = 'citadel-voxel-mountain';
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  mesh.name = 'citadel-voxel-mountain'; mesh.castShadow = src.castShadow; mesh.receiveShadow = true;
  mesh.userData.voxelOf = SOURCE; mesh.userData.noRaycast = true; mesh.raycast = () => {};   // 只是外观；地面 / 碰撞仍是原山面
  src.parent.add(mesh);
  let report = null, mask = null;
  /** 按原山面当前几何重建体素层（山形编辑后调用；步道位置不变，掩码复用）。 */
  const rebuild = () => {
    const t = performance.now();
    src.updateWorldMatrix(true, false);
    const field = buildHeightField(frame, [src], Math.max(1, cell / 3));
    if (followOn && !mask) mask = buildWalkwayMask(frame, field, walkways, { near, far });
    const { geometry, stats } = voxelizeMountain({ frame, meshes: [src], cell, level, field, follow: mask ? (x, z) => mask.weightAt(x, z) : null });
    // 世界 → 原山体父节点局部
    geometry.applyMatrix4(src.parent.matrixWorld.clone().invert()); geometry.computeVertexNormals(); geometry.computeBoundingSphere();
    const old = mesh.geometry; mesh.geometry = geometry; old.dispose();
    mesh.userData.tmGeometryVersion = (mesh.userData.tmGeometryVersion || 0) + 1;
    report = { ...stats, follow: followOn ? { near, far, walkwayMeshes: walkways.length, marks: mask?.marks ?? 0 } : false, ms: Math.round(performance.now() - t) };
    if (globalThis.__tmCitadelVoxel) globalThis.__tmCitadelVoxel.report = report;
    return report;
  };
  rebuild();
  // 原山体：几何保留给走路 / 放置 / 岸线，材质换成不画的克隆
  const hide = (o) => { if (!o) return; const m = o.material; o.userData.tmVoxelOrigMaterial = m; const h = (Array.isArray(m) ? m : [m]).map((x) => { const c = x.clone(); c.visible = false; return c; }); o.material = Array.isArray(m) ? h : h[0]; o.castShadow = false; };
  hide(src); hide(castle.getObjectByName('backlit-highlight-' + SOURCE));
  src.userData.tmVoxelized = true;
  report.ms = Math.round(performance.now() - t0);
  globalThis.__tmCitadelVoxel = { report, mesh, src, frame, rebuild, weightAt: (x, z) => mask?.weightAt(x, z) ?? 0, restore() { for (const o of [src, castle.getObjectByName('backlit-highlight-' + SOURCE)]) if (o?.userData.tmVoxelOrigMaterial) { o.material = o.userData.tmVoxelOrigMaterial; o.castShadow = true; } mesh.removeFromParent(); src.userData.tmVoxelized = false; } };
  return report;
}
