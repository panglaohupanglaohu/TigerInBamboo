/**
 * sphere-wrap.js — 把**已经建好的平面 WorldMesh 几何**整体贴到球面（1768627849529893109 运行时接线）。
 *
 * 与 world-sphere.js 的分工：那边是纯映射（mapPoint / localFrame / modulePose / 球面岸线），
 * 不含渲染；这边是把它套到真实 BufferGeometry 上的薄层 —— 位置按 mapPoint 贴球，
 * 法线按「平面基 (e1, up, e2) → 该点球面基 (right, up', forward)」换基。
 * 这样跑的是游戏自己那条渲染链路（view.js 的 MeshStandardMaterial + 全部 onBeforeCompile
 * 注入：层理、斑块、灌木、AO 顶点色…），不是另写一套 shader 的实验室球。
 *
 * 坐标约定：patch center = (0,-R,0)、up = +Y ⇒ 平面原点 (0,0) 落在球面北极 (0,0,0)，
 * y=0 的点严格落在半径 R 的球面上，y 是「离球面的高度」（径向）。
 *
 * 已知边界（不粉饰）：**r285 起 vUp 已改成径向口径**（见 radialUp / upClassDiff）——
 * 球面侧壁的「朝不朝上」是离球心方向，不是世界 +Y；平面档仍逐字节走旧的 objectNormal.y。
 * 仍未做：植被/装饰/鸟/船/灯塔这些**平面摆位的附属层**没有贴球（它们按世界 xz 落点，不走 WorldMesh 顶点）；
 * 海面噪声仍按世界 xz 取（极点附近 uTime 漂移被压平，形制上不构成缺口）。
 */
import { makeSpherePatch, mapPoint, localFrame } from './world-sphere.js';

/** 默认贴片：球心在 (0,-R,0)，平面原点是北极点。 */
export function makeWrapPatch({ R, center = [0, -R, 0], up = [0, 1, 0] } = {}) {
  if (!Number.isFinite(R) || R <= 0) throw new RangeError('sphere wrap needs a positive radius');
  return makeSpherePatch({ R, center, up });
}

/**
 * 位置数组贴球：src 为 [x,y,z] 平铺（y 是高度）。返回新 Float32Array。
 * 邻接格共享同一 (x,z) 角点 ⇒ 贴球后逐位相同，接缝按构造闭合。
 */
export function bendPositions(src, patch, { mode = 'sphere' } = {}) {
  if (!src || src.length % 3) throw new RangeError('positions must be a multiple of 3');
  if (mode !== 'sphere' && mode !== 'bend') throw new RangeError('Invalid map mode');
  const out = new Float32Array(src.length);
  for (let i = 0; i < src.length; i += 3) {
    const p = mapPoint(patch, src[i], src[i + 2], { mode, y: src[i + 1] });
    if (!p.every(Number.isFinite)) throw new RangeError('non-finite bend result');
    out[i] = p[0]; out[i + 1] = p[1]; out[i + 2] = p[2];
  }
  return out;
}

/**
 * 法线换基：平面法线在 (e1, up, e2) 基下的分量 → 该点 (right, up', forward) 基下同一组分量。
 * 用**未贴球**的 (x,z) 取局部标架（与位置同一处），所以法线与位置一一对应。
 */
export function bendNormals(srcPos, srcNrm, patch, { mode = 'sphere' } = {}) {
  if (!srcPos || srcPos.length !== srcNrm.length || srcPos.length % 3) throw new RangeError('position/normal length mismatch');
  const out = new Float32Array(srcNrm.length);
  for (let i = 0; i < srcPos.length; i += 3) {
    const x = srcPos[i], y = srcPos[i + 1], z = srcPos[i + 2];
    const f = localFrame(patch, x, z, { mode, y });
    const nx = srcNrm[i], ny = srcNrm[i + 1], nz = srcNrm[i + 2];
    const b = [0, 1, 2].map((k) => nx * f.right[k] + ny * f.up[k] + nz * f.forward[k]);
    const l = Math.hypot(b[0], b[1], b[2]) || 1;
    out[i] = b[0] / l; out[i + 1] = b[1] / l; out[i + 2] = b[2] / l;
  }
  return out;
}

/** 贴球后的量具：径向残差、接缝一致性（同原始坐标 ⇒ 同贴球坐标）、法线单位长。 */
export function wrapStats(srcPos, srcNrm, bentPos, bentNrm, patch) {
  const { R, center } = patch;
  let maxRadialError = 0, maxNormalError = 0;
  for (let i = 0; i < srcPos.length; i += 3) {
    const dx = bentPos[i] - center[0], dy = bentPos[i + 1] - center[1], dz = bentPos[i + 2] - center[2];
    maxRadialError = Math.max(maxRadialError, Math.abs(Math.hypot(dx, dy, dz) - (R + srcPos[i + 1])));
    maxNormalError = Math.max(maxNormalError, Math.abs(Math.hypot(bentNrm[i], bentNrm[i + 1], bentNrm[i + 2]) - 1));
  }
  // 接缝：同一原始 (x,y,z) 的顶点必须贴到同一点。
  // key 用 1e-6 量化 = Float32 的逐位身份：真重复顶点（同一 JS 数过 float32）必同 key，
  // 相邻但不同的顶点（间距 ≥1e-5）不会被并进同一桶 —— 1e-4 会并桶，产生假接缝（r284 实测 3 条假报）。
  const key = (a, i) => `${Math.round(a[i] * 1e6)},${Math.round(a[i + 1] * 1e6)},${Math.round(a[i + 2] * 1e6)}`;
  const first = new Map(); let seamMismatch = 0, sharedVertices = 0;
  for (let i = 0; i < srcPos.length; i += 3) {
    const k = key(srcPos, i), seen = first.get(k);
    if (seen === undefined) { first.set(k, i); continue; }
    sharedVertices++;
    if (Math.abs(bentPos[seen] - bentPos[i]) > 1e-6 || Math.abs(bentPos[seen + 1] - bentPos[i + 1]) > 1e-6 || Math.abs(bentPos[seen + 2] - bentPos[i + 2]) > 1e-6) seamMismatch++;
  }
  return { vertices: srcPos.length / 3, maxRadialError, maxNormalError, sharedVertices, seamMismatch, radius: R };
}

/**
 * 贴球后的「朝不朝上」：径向分量 = 法线在「离球心方向」上的投影（= 片内那颗球的 up）。
 * 平面档的旧口径是法线世界 +Y 分量；两者在北极附近等价，越往侧壁差越大。
 * 雪 / 灌木 / 斑块 / 表面阴影这些遮罩都用同一个阈值 0.8，故统一在这里判。
 */
export function radialUp(normal, pos, R, center = [0, -R, 0]) {
  const dx = pos[0] - center[0], dy = pos[1] - center[1], dz = pos[2] - center[2];
  const l = Math.hypot(dx, dy, dz) || 1;
  return (normal[0] * dx + normal[1] * dy + normal[2] * dz) / l;
}

/**
 * 逐顶点把两种口径在阈值 thr 上的分类差异数出来（贴球真正的 shader 只吃径向口径，
 * 这份账用来回答「换了判据到底动了多少面」）。pos/nrm 为平铺数组。
 */
export function upClassDiff(pos, nrm, { R, thr = 0.8, center = [0, -R, 0] } = {}) {
  if (!pos || !nrm || pos.length !== nrm.length || pos.length % 3) throw new RangeError('pos/nrm length mismatch');
  let radialAbove = 0, worldAbove = 0, flipAbove = 0, flipBelow = 0, sumRadial = 0;
  for (let i = 0; i < pos.length; i += 3) {
    const up = radialUp([nrm[i], nrm[i + 1], nrm[i + 2]], [pos[i], pos[i + 1], pos[i + 2]], R, center);
    sumRadial += up;
    const r = up > thr, w = nrm[i + 1] > thr;
    if (r) radialAbove++;
    if (w) worldAbove++;
    if (r !== w) { if (r) flipAbove++; else flipBelow++; }
  }
  const n = pos.length / 3;
  return { vertices: n, thr, radialAbove, worldAbove, flipAbove, flipBelow, meanRadialUp: n ? sumRadial / n : 0 };
}

/**
 * 对一个 BufferGeometry 求贴球后的两个数组（不改原几何）。
 * 缺 normal 属性时返回 normal=null（调用方自己算或跳过）。
 */
export function wrapGeometry(geometry, { patch, mode = 'sphere' } = {}) {
  const pos = geometry?.getAttribute?.('position');
  if (!pos) throw new RangeError('geometry has no position attribute');
  const src = pos.array;
  const bent = bendPositions(src, patch, { mode });
  const nrm = geometry.getAttribute('normal');
  const bentN = nrm ? bendNormals(src, nrm.array, patch, { mode }) : null;
  const stats = nrm ? wrapStats(src, nrm.array, bent, bentN, patch)
    : wrapStats(src, new Float32Array(src.length), bent, bent, patch);
  stats.triangles = geometry.index ? geometry.index.count / 3 : src.length / 9;
  return { position: bent, normal: bentN, stats };
}
