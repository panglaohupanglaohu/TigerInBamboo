// 圣城山形体素管线（2026-12-06，用户要求「用 8766 端口的地形管线优化 8931 山型」）：
// 不再用高度场三角化近似（buildMesh），直接把 vendor 里 8766 验证过的真管线搬来——
//   plan.h 高度场 → 四边形 cell 体素层（World.fill rock 柱）
//   → shape.js   Taubin 层级轮廓平滑 + 笼形变形（taper 收分 / wobble 鼓凹 / twist 斜棱 / footBulge 圆肩）+ B 样条顶沿
//   → terrainmesh.js 逐层三角化：级差墙沿弯边横分、台顶扇形、崖脚裙边、崖顶亮边、沉积线
//   → MeshWriter.toGeometry → 每顶点 ×step 折回米制 → chart.toWorld 贴球（与 buildMesh 同一通道）。
// 层高 L 取 mountain.terrace 的量化级距：plan.h 全是 L 的整数倍 → 体素顶面高 = plan.h 分毫不差，
// 玩家地面函数 / 扶手栈道踏步 / 战斗导航采样读到的就是同一组数字。
import * as THREE from 'three';
import { World } from '../../vendor/townscaper-rea-refactoring/src/core/world.js';
import { MeshWriter } from '../../vendor/townscaper-rea-refactoring/src/core/meshwriter.js';
import { shapeTerrain } from '../../vendor/townscaper-rea-refactoring/src/terrain/shape.js';
import { buildTerrain } from '../../vendor/townscaper-rea-refactoring/src/terrain/terrainmesh.js';
import { prepareSoftLevels, makeSoftGround, softEnabled, SOFT_CAP } from './mountainSoftField.js?v=soft-r4';

/** plan → 8766 体素地形网格。plan.terrace 缺失时返回 null（调用方回落旧的高度场三角化）。 */
export function buildVoxelMountain(c, plan, { shape: shapeOpts = {} } = {}) {
  if (!plan?.terrace) return null;
  const { n, step, half, chart } = c;
  const L = Math.max(1, plan.terrace.level || 7);
  // ① 场 → 四边形 cell：一格心对一个场顶点。用「格」作单位跑笼形变形
  //    （wobble / taper / twist 幅度按格尺寸调定），网格出来再 ×step 折回米制。
  const W = n + 1, off = (n - 1) / 2 + 0.5, V = (j, i) => j * W + i;
  const verts = [];
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) verts.push({ id: V(j, i), x: i - off, z: j - off });
  const cells = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const id = j * n + i;
    cells.push({
      id, n: 4, cx: i - off + 0.5, cz: j - off + 0.5,
      pts: [verts[V(j, i)], verts[V(j, i + 1)], verts[V(j + 1, i + 1)], verts[V(j + 1, i)]],
      edgeNeighbors: [j > 0 ? id - n : -1, i < n - 1 ? id + 1 : -1, j < n - 1 ? id + n : -1, i > 0 ? id - 1 : -1],
    });
  }
  // vertexCells：顶点 → 共角 cell id 列表（terrainmesh 顶面角点混色用）
  const vertexCells = new Map(verts.map((v) => [v.id, []]));
  for (const cell of cells) for (const p of cell.pts) vertexCells.get(p.id).push(cell.id);
  // ② 体素场：海 / 空图填 0，陆地填 h/L 层岩柱；超过 12 层的峰顶被削平（统计在 capped 里报）。
  //    走廊格（plan.pathway.route，细步凿的坡道）取 floor：台面压在踏步底下，楼梯不被岩体埋住；
  //    其他格 round——台地格本来就是 L 的倍数，保护格 ±L/2 内取整让建筑底座嵌进岩体。
  const corridor = new Set();
  if (Array.isArray(plan.pathway?.route)) for (const [x, , z] of plan.pathway.route) {
    const i = Math.round((x + half) / step), j = Math.round((z + half) / step);
    if (i >= 0 && j >= 0 && i < n && j < n) corridor.add(j * n + i);
  }
  const world = new World({ cells, verts, vertexCells });
  const soft = !!plan.terrace.soft && softEnabled(), cap = soft ? SOFT_CAP : 12;
  // 软坡模式：走廊格不再 floor 成石台（那会在缓坡上立出一串石柱），和其他格一样 round 并强制为缓坡省——
  // 栈道整条焊进 softTops 斜面，踏步再按网格真实顶面铺（mountainPathway ground 模式）。
  const level = new Int32Array(cells.length);
  let capped = 0, filled = 0;
  // v2（plan.anchor）：建筑 / 轨道格取 floor——岩顶永远不高过建筑底 / 轨底，空当交给 mountainCandidate 的自动垫台
  const floorPinned = !!plan.anchor && !!c.cls;
  for (const cell of cells) {
    const h = plan.h[cell.id], lv = Number.isFinite(h) && h > 0
      ? ((corridor.has(cell.id) && !soft) || (floorPinned && c.cls[cell.id] !== 0) ? Math.floor(h / L + 1e-6) : Math.round(h / L)) : 0;
    if (lv > cap) capped++;
    level[cell.id] = Math.min(cap, lv);
  }
  // ②b 地形高度场（mountainSoftField）：去毛刺 + slopeMask 缓坡省/陡崖省 + limitSoftSlopes，softTops 焊斜面
  let softStats = null;
  if (soft) {
    const pinned = new Set();
    if (c.cls) for (let q = 0; q < cells.length; q++) if (c.cls[q] !== 0) pinned.add(q);
    const r = prepareSoftLevels(cells, level, pinned, { seed: plan.terrace.soft.seed ?? 7, forceSoft: corridor });
    world.slopeMask = r.sharp; world.softTops = true; softStats = r.stats;
  }
  for (const cell of cells) if (level[cell.id] > 0) { world.fill(cell, level[cell.id], { rock: true }); filled++; }
  c.voxelWorld = world;   // 融合建造（citadelFusion.js）读岩层：房子盖在真实的山体体素上
  // ③ 层级平滑 + 笼形变形 + B 样条轮廓边（shape.js DEFAULTS 已是调定值）
  const shape = shapeTerrain(world, shapeOpts);
  // ④ 逐层三角化（级差墙 / 台顶 / 裙边 / 亮边 / 沉积线，全部走 shape.at 弯曲线）
  const w = new MeshWriter();
  buildTerrain(w, world, { L, shape });
  const geo = w.toGeometry();
  // ⑤a 真实顶面采样器：笼形变形 / softTops 之后的朝上三角按格分桶（场地米制），植被 / 栈道 / 玩家地面都读它
  const meshGround = soft ? surfaceSampler(geo.getAttribute('position'), { n, step, off }) : null;
  // ⑤ 格单位 → 米 → 球面
  const pos = geo.getAttribute('position'), P = new THREE.Vector3();
  for (let k = 0; k < pos.count; k++) {
    chart.toWorld(pos.getX(k) * step, pos.getY(k), pos.getZ(k) * step, P);
    pos.setXYZ(k, P.x, P.y, P.z);
  }
  pos.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere();
  const softG = soft ? makeSoftGround(world, { n, step, half, L }) : null;
  const ground = soft ? Object.assign((x, z) => meshGround(x, z) ?? softG(x, z), { stats: { ...softG.stats, surfaceTris: meshGround.tris } }) : null;
  return { geometry: geo, ground, stats: { L, soft, cells: filled, capped, verts: pos.count, tris: pos.count / 3, shapeMs: shape.ms ?? null, ...(softStats || {}), ...(ground?.stats || {}) } };
}

/** 候选网格：与 buildMesh 同名同标记（preview / commit / autoDeploy 共用一条换装路径）。 */
export function buildVoxelMesh(c, plan, opts) {
  const r = buildVoxelMountain(c, plan, opts);
  if (!r) return null;
  const mesh = new THREE.Mesh(r.geometry, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0 }));
  mesh.name = `mountain-candidate-${c.id}`; mesh.userData.mountainCandidate = true; mesh.receiveShadow = true; mesh.castShadow = true;
  // 圣城编辑器的可拾取地面：体素山替换旧 contour-step 拾取面后，搭建面板的落块/捏地形都靠它接住射线
  mesh.userData.isCitadelGround = true;
  mesh.userData.voxel = r.stats;
  c.voxelGround = r.ground;
  return mesh;
}

/** 朝上三角（法向 y>0.2）按格分桶；查询 (x,z)（场地米制）= 覆盖该点的最高朝上三角高度，没有返回 null。 */
function surfaceSampler(pos, { n, step, off }) {
  const bins = Array.from({ length: n * n }, () => []), T = [];
  const bin = (u, v) => { const i = Math.floor(u + off), j = Math.floor(v + off); return i >= 0 && j >= 0 && i < n && j < n ? j * n + i : -1; };
  for (let k = 0; k + 2 < pos.count; k += 3) {
    const ax = pos.getX(k), ay = pos.getY(k), az = pos.getZ(k), bx = pos.getX(k + 1), by = pos.getY(k + 1), bz = pos.getZ(k + 1), cx = pos.getX(k + 2), cy = pos.getY(k + 2), cz = pos.getZ(k + 2);
    // 法向 y 分量（格单位 xz × 米 y，按 step 折回同一量纲）
    const ux = (bx - ax) * step, uy = by - ay, uz = (bz - az) * step, vx = (cx - ax) * step, vy = cy - ay, vz = (cz - az) * step;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, len = Math.hypot(nx, ny, nz);
    if (!(len > 1e-9) || Math.abs(ny) / len < 0.2) continue;
    const t = T.length; T.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    const i0 = Math.floor(Math.min(ax, bx, cx) + off), i1 = Math.floor(Math.max(ax, bx, cx) + off), j0 = Math.floor(Math.min(az, bz, cz) + off), j1 = Math.floor(Math.max(az, bz, cz) + off);
    for (let j = Math.max(0, j0); j <= Math.min(n - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(n - 1, i1); i++) bins[j * n + i].push(t);
  }
  const fn = (x, z) => {
    const u = x / step, v = z / step, b = bin(u, v); if (b < 0) return null;
    let best = null;
    for (const t of bins[b]) {
      const ax = T[t], ay = T[t + 1], az = T[t + 2], bx = T[t + 3], by = T[t + 4], bz = T[t + 5], cx = T[t + 6], cy = T[t + 7], cz = T[t + 8];
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-12) continue;
      const l1 = ((bz - cz) * (u - cx) + (cx - bx) * (v - cz)) / d, l2 = ((cz - az) * (u - cx) + (ax - cx) * (v - cz)) / d, l3 = 1 - l1 - l2;
      if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
      const y = l1 * ay + l2 * by + l3 * cy; if (best == null || y > best) best = y;
    }
    return best;
  };
  fn.tris = T.length / 9;
  return fn;
}
