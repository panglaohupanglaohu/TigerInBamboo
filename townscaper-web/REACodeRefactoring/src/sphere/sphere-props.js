/**
 * sphere-props.js — 把**按平面 (x,z) 摆位的附属层**（植被 / 装饰 / 灯塔 / 停着的海鸥）贴到球面。
 *
 * 1768627849529893109 队列残差（r285 记的「上一件事做完、下一件事」）：
 *   「植被/装饰/鸟/船/灯塔这些按平面 xz 落点的附属层没有贴球 —— 贴球后它们仍停在平面上（悬空）」。
 *
 * 与 sphere-wrap.js 的分工：那边贴的是**一条几何**（WorldMesh / 岸带 / 海面壳，顶点是世界坐标）；
 * 这边贴的是**实例摆位**（InstancedMesh 的 instanceMatrix：平移 + 旋转 + 缩放）。
 * 前者按顶点换基，后者按「实例矩阵」换基：
 *   平移  → mapPoint(patch, x, z, { y })：y 仍是离球面的高度（径向），与地形顶点同口径；
 *   旋转  → 平面基 (X, Y, Z) → 该点球面基 (right, up, forward) 的换基，乘在实例自身旋转**外侧**
 *           （v_world = B · A · v_local，A = 实例矩阵线性块、B = 换基）。缩放不动。
 * 实例几何的法线在局部空间里，不用改（换基已含在 B 里）；shadow 用的 customDepthMaterial
 * 吃的是同一份 instanceMatrix，所以影子自动跟着弯。
 *
 * 可逆：第一次包某个对象时把它当前的（平面）矩阵快照进 `userData.__sphereFlat`，
 * 之后每次都是从快照里弯一份写进 live 数组 —— 所以反复包不会累积误差（这一点由测试钉住）。
 * 还原 = 把快照抄回 live。
 *
 * 已知边界（不粉饰）：
 *   ① 只处理 `isInstancedMesh` 与「自身无平移/旋转的合并几何」（后者几何本来就是世界坐标）；
 *      带自身 transform 的普通 Mesh 记成 skipped，不硬弯（弯了会错到别处去）；
 *   ② 逐帧改矩阵的层（飞鸟 / 船 / 蝴蝶 / 烟 / 粒子）不在这里贴 —— 见 view.js 的隐藏名单；
 *   ③ vendor 旧快照 / 原片美术 = 卡点 B，与本文件无关。
 */
import { mapPoint, localFrame } from './world-sphere.js';

const FLAT = '__sphereFlat';

/** 一组平面实例矩阵（列主序，16 个一组）→ 贴球后的矩阵 + 量具。纯函数。 */
export function bendInstanceMatrices(src, patch, { mode = 'sphere', count = null } = {}) {
  if (!src || src.length % 16) throw new RangeError('instance matrices must be 16 floats per instance');
  const n = count === null ? src.length / 16 : count;
  if (!Number.isInteger(n) || n < 0 || n * 16 > src.length) throw new RangeError('bad instance count');
  const out = new Float32Array(n * 16);
  const { R, center } = patch;
  let maxRadialError = 0, maxUpDotError = 0, radialMin = Infinity, radialMax = -Infinity, moved = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 16, x = src[o + 12], y = src[o + 13], z = src[o + 14];
    const f = localFrame(patch, x, z, { mode, y });
    const p = f.pos;
    // 线性块换基：列 j（实例局部轴在平面空间的分量）映到 (right, up, forward)
    for (let j = 0; j < 3; j++) {
      const a0 = src[o + j * 4], a1 = src[o + j * 4 + 1], a2 = src[o + j * 4 + 2];
      out[o + j * 4] = f.right[0] * a0 + f.up[0] * a1 + f.forward[0] * a2;
      out[o + j * 4 + 1] = f.right[1] * a0 + f.up[1] * a1 + f.forward[1] * a2;
      out[o + j * 4 + 2] = f.right[2] * a0 + f.up[2] * a1 + f.forward[2] * a2;
      out[o + j * 4 + 3] = 0;
    }
    out[o + 12] = p[0]; out[o + 13] = p[1]; out[o + 14] = p[2]; out[o + 15] = 1;
    const r = Math.hypot(p[0] - center[0], p[1] - center[1], p[2] - center[2]);
    const err = Math.abs(r - (R + y));
    if (err > maxRadialError) maxRadialError = err;
    radialMin = Math.min(radialMin, r - R); radialMax = Math.max(radialMax, r - R);
    // 实例「上」轴（线性块第 2 列）贴球后应与该点径向方向一致：dot ≈ 1（纯旋转 + 缩放时）
    const ux = out[o + 4] / (Math.hypot(out[o + 4], out[o + 5], out[o + 6]) || 1);
    const uy = out[o + 5] / (Math.hypot(out[o + 4], out[o + 5], out[o + 6]) || 1);
    const uz = out[o + 6] / (Math.hypot(out[o + 4], out[o + 5], out[o + 6]) || 1);
    const rx = (p[0] - center[0]) / (r || 1), ry = (p[1] - center[1]) / (r || 1), rz = (p[2] - center[2]) / (r || 1);
    const d = Math.abs(ux * rx + uy * ry + uz * rz);
    if (d < 1) maxUpDotError = Math.max(maxUpDotError, 1 - d);
    if (Math.abs(x) > 1e-9 || Math.abs(z) > 1e-9) moved++;
  }
  return { matrices: out, instances: n, maxRadialError, maxUpDotError, radialMin, radialMax, moved };
}

/** 合并几何（顶点已是世界坐标）贴球：位置换基、法线换基。纯函数，不改入参。 */
export function bendVertexGeometry(positions, normals, patch, { mode = 'sphere' } = {}) {
  if (!positions || positions.length % 3) throw new RangeError('positions must be a multiple of 3');
  if (normals && normals.length !== positions.length) throw new RangeError('normal length mismatch');
  const out = new Float32Array(positions.length);
  const outN = normals ? new Float32Array(normals.length) : null;
  const { R, center } = patch;
  let maxRadialError = 0;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    const f = localFrame(patch, x, z, { mode, y });
    out[i] = f.pos[0]; out[i + 1] = f.pos[1]; out[i + 2] = f.pos[2];
    if (outN) {
      const nx = normals[i], ny = normals[i + 1], nz = normals[i + 2];
      let bx = f.right[0] * nx + f.up[0] * ny + f.forward[0] * nz;
      let by = f.right[1] * nx + f.up[1] * ny + f.forward[1] * nz;
      let bz = f.right[2] * nx + f.up[2] * ny + f.forward[2] * nz;
      const l = Math.hypot(bx, by, bz) || 1;
      outN[i] = bx / l; outN[i + 1] = by / l; outN[i + 2] = bz / l;
    }
    const r = Math.hypot(f.pos[0] - center[0], f.pos[1] - center[1], f.pos[2] - center[2]);
    maxRadialError = Math.max(maxRadialError, Math.abs(r - (R + y)));
  }
  return { position: out, normal: outN, vertices: positions.length / 3, maxRadialError };
}

/** 对象自身是不是「世界坐标系里画」（无平移无旋转）——只有这种才敢直接弯几何。 */
function isWorldSpaceObject(obj) {
  const p = obj.position, q = obj.quaternion, s = obj.scale;
  return (!p || (Math.abs(p.x) + Math.abs(p.y) + Math.abs(p.z)) < 1e-9)
    && (!q || (Math.abs(q.x) + Math.abs(q.y) + Math.abs(q.z) + Math.abs(1 - Math.abs(q.w)) < 1e-6))
    && (!s || (Math.abs(s.x - 1) + Math.abs(s.y - 1) + Math.abs(s.z - 1)) < 1e-6);
}

function collect(root, out, seenMat, seenGeo) {
  if (!root) return out;
  const visit = (o) => {
    if (!o) return;
    if (o.isInstancedMesh && o.instanceMatrix) {
      if (seenMat.has(o.instanceMatrix)) { out.dupes++; }   // sit/sitOutline 共享同一份矩阵：只弯一次
      else { seenMat.add(o.instanceMatrix); out.instanced.push(o); }
    } else if (o.geometry?.attributes?.position && !o.isInstancedMesh) {
      const g = o.geometry;
      if (seenGeo.has(g)) out.dupes++;
      else { seenGeo.add(g); (isWorldSpaceObject(o) ? out.merged : out.skipped).push(o); }
    }
    for (const c of o.children || []) visit(c);
  };
  visit(root);
  return out;
}

/**
 * 把 root 下的实例 / 合并几何贴球（原地改 live 数组）。
 * @param {object} root  THREE.Object3D（Group / Mesh / InstancedMesh 都行）
 * @param {object} patch makeWrapPatch 的产物
 * @param {{mode?:string, resnapshot?:boolean}} opt resnapshot=true 表示 live 里现在是**新的平面数据**
 *        （层刚 refresh 过），要重新拍快照；false 表示从旧快照弯（反复调用不会累积漂移）
 */
export function wrapProps(root, patch, { mode = 'sphere', resnapshot = false } = {}) {
  const list = collect(root, { instanced: [], merged: [], skipped: [], dupes: 0 }, new Set(), new Set());
  let instances = 0, vertices = 0, maxRadialError = 0, maxUpDotError = 0, radialMin = Infinity, radialMax = -Infinity, moved = 0;
  for (const m of list.instanced) {
    const arr = m.instanceMatrix.array;
    m.userData[FLAT] = m.userData[FLAT] || {};
    if (resnapshot || !m.userData[FLAT].matrices) m.userData[FLAT].matrices = Float32Array.from(arr);
    const src = m.userData[FLAT].matrices;
    const r = bendInstanceMatrices(src, patch, { mode, count: Math.min(m.count ?? arr.length / 16, arr.length / 16) });
    arr.set(r.matrices.subarray(0, arr.length));
    m.instanceMatrix.needsUpdate = true;
    instances += r.instances;
    maxRadialError = Math.max(maxRadialError, r.maxRadialError);
    maxUpDotError = Math.max(maxUpDotError, r.maxUpDotError);
    radialMin = Math.min(radialMin, r.radialMin); radialMax = Math.max(radialMax, r.radialMax);
    moved += r.moved;
  }
  for (const o of list.merged) {
    const g = o.geometry, pa = g.attributes.position, na = g.attributes.normal;
    o.userData[FLAT] = o.userData[FLAT] || {};
    if (resnapshot || !o.userData[FLAT].position) {
      o.userData[FLAT].position = Float32Array.from(pa.array);
      o.userData[FLAT].normal = na ? Float32Array.from(na.array) : null;
    }
    const flat = o.userData[FLAT];
    const r = bendVertexGeometry(flat.position, flat.normal, patch, { mode });
    pa.array.set(r.position); pa.needsUpdate = true;
    if (r.normal && na) { na.array.set(r.normal); na.needsUpdate = true; }
    g.computeBoundingSphere();
    vertices += r.vertices;
    maxRadialError = Math.max(maxRadialError, r.maxRadialError);
  }
  return {
    instancedMeshes: list.instanced.length, instances, mergedMeshes: list.merged.length, vertices,
    skipped: list.skipped.map((o) => o.name || o.type), dupes: list.dupes,
    maxRadialError, maxUpDotError, radialMin: Number.isFinite(radialMin) ? radialMin : 0,
    radialMax: Number.isFinite(radialMax) ? radialMax : 0, moved,
  };
}

/** 3×3 基（列 = right/up/forward）→ 单位四元数 [x,y,z,w]。纯数组。 */
function basisQuat(right, up, forward) {
  // 列主序 3×3: m[c*3+r]
  const m00 = right[0], m10 = right[1], m20 = right[2];
  const m01 = up[0], m11 = up[1], m21 = up[2];
  const m02 = forward[0], m12 = forward[1], m22 = forward[2];
  const tr = m00 + m11 + m22;
  let x, y, z, w;
  if (tr > 0) {
    const s = Math.sqrt(tr + 1) * 2;
    w = s / 4; x = (m21 - m12) / s; y = (m02 - m20) / s; z = (m10 - m01) / s;
  } else if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2;
    w = (m21 - m12) / s; x = s / 4; y = (m01 + m10) / s; z = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2;
    w = (m02 - m20) / s; x = (m01 + m10) / s; y = s / 4; z = (m12 + m21) / s;
  } else {
    const s = Math.sqrt(1 + m22 - m00 - m11) * 2;
    w = (m10 - m01) / s; x = (m02 + m20) / s; y = (m12 + m21) / s; z = s / 4;
  }
  const l = Math.hypot(x, y, z, w) || 1;
  return [x / l, y / l, z / l, w / l];
}

/** 四元数乘法 q = a·b（先 b 后 a）。 */
function quatMul(a, b) {
  const [ax, ay, az, aw] = a, [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

/**
 * 「锚点式」附属层：group 的**直接子节点各自带自己的平移/旋转**（灯塔 = 每个塔一棵子树，
 * 子树内的 deck/rim/lantern 都是相对坐标）。对这类层只能到处在锚点上弯：平移走 mapPoint，
 * 姿态乘上该点的换基四元数。子树内部不动（它是刚体，跟着锚点走）。
 */
export function wrapAnchored(group, patch, { mode = 'sphere', resnapshot = false } = {}) {
  if (!group?.children) return { anchored: 0, maxRadialError: 0, radialMin: 0, radialMax: 0 };
  const { R, center } = patch;
  let anchored = 0, maxRh = 0, maxRadialError = 0, radialMin = Infinity, radialMax = -Infinity;
  for (const c of group.children) {
    if (c.isInstancedMesh || !c.position) continue;
    c.userData[FLAT] = c.userData[FLAT] || {};
    if (resnapshot || !c.userData[FLAT].anchor) {
      c.userData[FLAT].anchor = { p: [c.position.x, c.position.y, c.position.z], q: [c.quaternion.x, c.quaternion.y, c.quaternion.z, c.quaternion.w] };
    }
    const a = c.userData[FLAT].anchor;
    const f = localFrame(patch, a.p[0], a.p[2], { mode, y: a.p[1] });
    c.position.set(f.pos[0], f.pos[1], f.pos[2]);
    const q = quatMul(basisQuat(f.right, f.up, f.forward), a.q);
    c.quaternion.set(q[0], q[1], q[2], q[3]);
    c.updateMatrix();
    const r = Math.hypot(f.pos[0] - center[0], f.pos[1] - center[1], f.pos[2] - center[2]);
    maxRadialError = Math.max(maxRadialError, Math.abs(r - (R + a.p[1])));
    radialMin = Math.min(radialMin, r - R); radialMax = Math.max(radialMax, r - R);
    anchored++;
  }
  return { anchored, maxRadialError, radialMin: Number.isFinite(radialMin) ? radialMin : 0, radialMax: Number.isFinite(radialMax) ? radialMax : 0, maxRh };
}

/** 还原锚点式附属层。 */
export function restoreAnchored(group) {
  if (!group?.children) return { restored: 0 };
  let restored = 0;
  for (const c of group.children) {
    const a = c.userData[FLAT]?.anchor;
    if (!a) continue;
    c.position.set(a.p[0], a.p[1], a.p[2]);
    c.quaternion.set(a.q[0], a.q[1], a.q[2], a.q[3]);
    c.updateMatrix();
    restored++;
  }
  return { restored };
}

/** 还原成平面（把快照抄回 live）。 */
export function restoreProps(root) {
  const list = collect(root, { instanced: [], merged: [], skipped: [], dupes: 0 }, new Set(), new Set());
  let restored = 0;
  for (const m of list.instanced) {
    const flat = m.userData[FLAT]?.matrices;
    if (!flat) continue;
    m.instanceMatrix.array.set(flat.subarray(0, m.instanceMatrix.array.length));
    m.instanceMatrix.needsUpdate = true;
    restored++;
  }
  for (const o of list.merged) {
    const flat = o.userData[FLAT];
    if (!flat?.position) continue;
    o.geometry.attributes.position.array.set(flat.position);
    o.geometry.attributes.position.needsUpdate = true;
    if (flat.normal && o.geometry.attributes.normal) {
      o.geometry.attributes.normal.array.set(flat.normal);
      o.geometry.attributes.normal.needsUpdate = true;
    }
    o.geometry.computeBoundingSphere();
    restored++;
  }
  return { restored };
}
