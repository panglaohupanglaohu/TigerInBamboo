// 环境：金笺纸天光、雾气、雪原、溪涧（参考雪舟《四季花鸟图》屏风的水口）、太湖石与落雪
import * as THREE from "../assets/vendor/three/three.module.js";
import * as BufferGeometryUtils from "../assets/vendor/three/jsm/utils/BufferGeometryUtils.js";

// ---------- 确定性随机 ----------
export function makeRandom(seed = 20260718) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ---------- 地形起伏 ----------
function baseHeight(x, z) {
  return (
    0.45 * Math.sin(x * 0.10) * Math.cos(z * 0.085) +
    0.22 * Math.sin(x * 0.27 + 1.7) * Math.sin(z * 0.23 + 0.6) +
    0.08 * Math.sin(x * 0.9 + z * 0.7)
  );
}

// 确定性值噪声（与水面 shader 的 vnoise 同构）：供岸带浸润土/苔绿斑驳用
function _vhash(ix, iy) {
  const h = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453;
  return h - Math.floor(h);
}
function vnoise2(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = _vhash(ix, iy), b = _vhash(ix + 1, iy);
  const c = _vhash(ix, iy + 1), d = _vhash(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

// ── 3D 值噪声（与 vnoise2 同构）：供太湖石 V4 SDF 皱褶/元胞侵蚀用 ──
function _vhash3(ix, iy, iz) {
  const h = Math.sin(ix * 127.1 + iy * 311.7 + iz * 74.7) * 43758.5453;
  return h - Math.floor(h);
}
function vnoise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);
  const n000 = _vhash3(ix, iy, iz),         n100 = _vhash3(ix + 1, iy, iz);
  const n010 = _vhash3(ix, iy + 1, iz),     n110 = _vhash3(ix + 1, iy + 1, iz);
  const n001 = _vhash3(ix, iy, iz + 1),     n101 = _vhash3(ix + 1, iy, iz + 1);
  const n011 = _vhash3(ix, iy + 1, iz + 1), n111 = _vhash3(ix + 1, iy + 1, iz + 1);
  const a = n000 + (n100 - n000) * ux;
  const b = n010 + (n110 - n010) * ux;
  const c = n001 + (n101 - n001) * ux;
  const d = n011 + (n111 - n011) * ux;
  const e = a + (b - a) * uy;
  const f = c + (d - c) * uy;
  return e + (f - e) * uz;
}

// ── SDF 平滑并/差（多项式 smooth min/max，k 为融合半径）──
function sminF(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
function smaxF(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
}

// ── 网格射线自检（监工：SDF 数值全过却看不见孔 → 对渲染网格本身做三角形命中，而非 SDF 采样）──
// Möller–Trumbore 射线-三角形相交：返回 true 表示射线命中该三角形。
function _rayTriHit(ox, oy, oz, dx, dy, dz, ax, ay, az, bx, by, bz, cx, cy, cz) {
  const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
  const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
  const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
  const det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-9) return false;
  const inv = 1 / det;
  const tx = ox - ax, ty = oy - ay, tz = oz - az;
  const u = (tx * px + ty * py + tz * pz) * inv;
  if (u < 0 || u > 1) return false;
  const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
  const v = (dx * qx + dy * qy + dz * qz) * inv;
  if (v < 0 || u + v > 1) return false;
  const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
  return t > 1e-4;
}
// 对几何体（局部空间）沿给定方向发射射线，统计三角形命中数。
// 沿孔轴过孔心：0 = 真透空（孔内见背景）；2 = 孔口被 SurfaceNets 封口；>2 = 部分封堵/被遮挡。
function meshRayHits(geo, ox, oy, oz, dx, dy, dz) {
  const pos = geo.attributes.position;
  const idx = geo.index;
  if (!pos || !idx) return 0;
  let hits = 0;
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2);
    if (_rayTriHit(ox, oy, oz, dx, dy, dz,
        pos.getX(a), pos.getY(a), pos.getZ(a),
        pos.getX(b), pos.getY(b), pos.getZ(b),
        pos.getX(c), pos.getY(c), pos.getZ(c))) hits++;
  }
  return hits;
}
// 射线-三角形最近命中参数 t（Möller–Trumbore）：命中返回 t>0，未命中返回 -1。
function _rayTriNearest(ox, oy, oz, dx, dy, dz, ax, ay, az, bx, by, bz, cx, cy, cz) {
  const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
  const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
  const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
  const det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-9) return -1;
  const inv = 1 / det;
  const tx = ox - ax, ty = oy - ay, tz = oz - az;
  const u = (tx * px + ty * py + tz * pz) * inv;
  if (u < 0 || u > 1) return -1;
  const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
  const v = (dx * qx + dy * qy + dz * qz) * inv;
  if (v < 0 || u + v > 1) return -1;
  const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
  return t > 1e-4 ? t : -1;
}
// 射线-网格最近命中距离（局部空间）：返回最近命中 t，无命中返回 Infinity。
// 供真透空净半径测量：过孔心垂直孔轴发扇形射线，最近命中最小值 = 瓶颈净半径。
function meshRayNearest(geo, ox, oy, oz, dx, dy, dz) {
  const pos = geo.attributes.position;
  const idx = geo.index;
  if (!pos || !idx) return Infinity;
  let best = Infinity;
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2);
    const t = _rayTriNearest(ox, oy, oz, dx, dy, dz,
      pos.getX(a), pos.getY(a), pos.getZ(a),
      pos.getX(b), pos.getY(b), pos.getZ(b),
      pos.getX(c), pos.getY(c), pos.getZ(c));
    if (t >= 0 && t < best) best = t;
  }
  return best;
}

// 溪涧走向：自北向南蜿蜒（取景自雪舟屏风的 S 形水口）
// y = 涧床高程：北高南低，地势随水流逐级跌落
export const STREAM_POINTS = [
  new THREE.Vector3(-7, 1.5, -46),
  new THREE.Vector3(4, 1.0, -30),
  new THREE.Vector3(-4, 0.55, -14),
  new THREE.Vector3(5, 0.1, 1),
  new THREE.Vector3(-3, -0.45, 15),
  new THREE.Vector3(4, -1.0, 31),
  new THREE.Vector3(-5, -1.55, 46),
];
// 各控制点的水面半宽：宽窄相间（窄处流急、宽处流缓）
const STREAM_HALF = [0.9, 1.6, 1.0, 2.0, 0.85, 1.7, 2.3];

export const streamCurve = new THREE.CatmullRomCurve3(STREAM_POINTS, false, "catmullrom", 0.5);

// 预采样用于距离/高程/宽度查询
const STREAM_SAMPLES = streamCurve.getPoints(240);
const STREAM_N = STREAM_SAMPLES.length; // 241

// ── 预计算：累计弧长 cumLen[]（弧长感知兜底用）与 z 范围（局部窗口搜索初始提示）──
const STREAM_CUMLEN = new Float32Array(STREAM_N);
for (let i = 1; i < STREAM_N; i++) {
  const a = STREAM_SAMPLES[i - 1], b = STREAM_SAMPLES[i];
  const sx = b.x - a.x, sz = b.z - a.z;
  STREAM_CUMLEN[i] = STREAM_CUMLEN[i - 1] + Math.sqrt(sx * sx + sz * sz);
}
let _streamZMin = Infinity, _streamZMax = -Infinity;
for (let i = 0; i < STREAM_N; i++) {
  const pz = STREAM_SAMPLES[i].z;
  if (pz < _streamZMin) _streamZMin = pz;
  if (pz > _streamZMax) _streamZMax = pz;
}
// 上次命中的采样索引（局部窗口搜索提示；-1 = 未初始化，改用 z 估计起点）
let _streamHint = -1;

// ── 回滚开关 ──
// true  = 优化版 streamQuery：局部窗口搜索 + Catmull-Rom 亚采样平滑（力场连续可微、构建提速）
// false = 原始行为：全量 O(N) 扫描 + 离散采样值（一键回滚，原实现保留在下方分支）
const STREAM_OPTIMIZE = true;

function halfWidthAt(t) {
  const f = THREE.MathUtils.clamp(t, 0, 1) * (STREAM_HALF.length - 1);
  const i = Math.min(Math.floor(f), STREAM_HALF.length - 2);
  return THREE.MathUtils.lerp(STREAM_HALF[i], STREAM_HALF[i + 1], f - i);
}

/** 最近涧心信息：距离 d、高程 elev、该处半宽 halfW、参数 t */
export function streamQuery(x, z) {
  if (!STREAM_OPTIMIZE) {
    // ── 原始实现（回滚保留）：全量扫描 + 离散采样 ──
    let min = Infinity, best = 0;
    for (let i = 0; i < STREAM_SAMPLES.length; i++) {
      const p = STREAM_SAMPLES[i];
      const dx = p.x - x, dz = p.z - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < min) { min = d2; best = i; }
    }
    const t = best / (STREAM_SAMPLES.length - 1);
    const s = STREAM_SAMPLES[best];
    return { d: Math.sqrt(min), elev: s.y, halfW: halfWidthAt(t), t, cx: s.x, cz: s.z };
  }

  const N = STREAM_N;
  let min = Infinity, best = 0;

  // ① 局部窗口搜索：以上次索引为中心 ±8；未初始化时用 z 估计起点（溪涧沿 z 大致单调）
  let hint = _streamHint;
  if (hint < 0) {
    const zSpan = _streamZMax - _streamZMin;
    const fz = zSpan > 1e-9 ? (z - _streamZMin) / zSpan : 0.5;
    hint = Math.round(THREE.MathUtils.clamp(fz, 0, 1) * (N - 1));
  }
  const W = 8;
  const lo = Math.max(0, hint - W);
  const hi = Math.min(N - 1, hint + W);
  for (let i = lo; i <= hi; i++) {
    const p = STREAM_SAMPLES[i];
    const dx = p.x - x, dz = p.z - z;
    const d2 = dx * dx + dz * dz;
    if (d2 < min) { min = d2; best = i; }
  }
  // 命中窗口边缘 → 真最近点可能在窗外（传送/快速横跳），全量兜底
  if ((best === lo && lo > 0) || (best === hi && hi < N - 1)) {
    min = Infinity; best = 0;
    for (let i = 0; i < N; i++) {
      const p = STREAM_SAMPLES[i];
      const dx = p.x - x, dz = p.z - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < min) { min = d2; best = i; }
    }
  }
  _streamHint = best;

  // ② Catmull-Rom 亚采样平滑：用 best±1 邻域插值出连续 cx/cz/elev，消除沿溪台阶
  const p0 = STREAM_SAMPLES[Math.max(0, best - 1)];
  const p1 = STREAM_SAMPLES[best];
  const p2 = STREAM_SAMPLES[Math.min(N - 1, best + 1)];
  const p3 = STREAM_SAMPLES[Math.min(N - 1, best + 2)];

  // 切向（XZ 中心差分 ×0.5 = 单位索引步长切向）估计亚采样偏移 u：u=0 在 best，u=1 在 best+1
  const tx = (p2.x - p0.x) * 0.5, tz = (p2.z - p0.z) * 0.5;
  const tl2 = tx * tx + tz * tz;
  let u = tl2 > 1e-12 ? ((x - p1.x) * tx + (z - p1.z) * tz) / tl2 : 0;
  if (best === 0) u = Math.max(0, u);
  if (best === N - 1) u = Math.min(0, u);
  u = THREE.MathUtils.clamp(u, -1, 1);

  // 依 u 符号选段（best-1→best 或 best→best+1），两段在 best 处 C1 连续
  let s0, s1, s2, s3, uu;
  if (u >= 0) { s1 = best; s2 = best + 1; s0 = best - 1; s3 = best + 2; uu = u; }
  else { s1 = best - 1; s2 = best; s0 = best - 2; s3 = best + 1; uu = u + 1; }
  const c0 = s0 < 0 ? 0 : s0 > N - 1 ? N - 1 : s0;
  const c1 = s1 < 0 ? 0 : s1 > N - 1 ? N - 1 : s1;
  const c2 = s2 < 0 ? 0 : s2 > N - 1 ? N - 1 : s2;
  const c3 = s3 < 0 ? 0 : s3 > N - 1 ? N - 1 : s3;
  const q0 = STREAM_SAMPLES[c0], q1 = STREAM_SAMPLES[c1], q2 = STREAM_SAMPLES[c2], q3 = STREAM_SAMPLES[c3];
  const u2 = uu * uu, u3 = u2 * uu;
  const crX = 0.5 * (2 * q1.x + (-q0.x + q2.x) * uu + (2 * q0.x - 5 * q1.x + 4 * q2.x - q3.x) * u2 + (-q0.x + 3 * q1.x - 3 * q2.x + q3.x) * u3);
  const crZ = 0.5 * (2 * q1.z + (-q0.z + q2.z) * uu + (2 * q0.z - 5 * q1.z + 4 * q2.z - q3.z) * u2 + (-q0.z + 3 * q1.z - 3 * q2.z + q3.z) * u3);
  const crY = 0.5 * (2 * q1.y + (-q0.y + q2.y) * uu + (2 * q0.y - 5 * q1.y + 4 * q2.y - q3.y) * u2 + (-q0.y + 3 * q1.y - 3 * q2.y + q3.y) * u3);

  const tParam = THREE.MathUtils.clamp((best + u) / (N - 1), 0, 1);
  const ddx = crX - x, ddz = crZ - z;
  return {
    d: Math.sqrt(ddx * ddx + ddz * ddz),
    elev: crY,
    halfW: halfWidthAt(tParam),
    t: tParam,
    cx: crX,
    cz: crZ,
  };
}

export function distToStream(x, z) {
  return streamQuery(x, z).d;
}

// 由已求得的 streamQuery 结果计算地面高程（供 groundHeight 与烘焙缓存复用，避免重复求询）
function _groundFromQuery(x, z, q) {
  let h = baseHeight(x, z);
  // 河谷缓坡：地势随涧床高程起伏（宽范围、弱牵引）
  const vr = q.halfW + 7;
  if (q.d < vr) {
    const t = 1 - q.d / vr;
    h = THREE.MathUtils.lerp(h, q.elev + 0.35, t * t * 0.55);
  }
  // 河床下切：水线内拉向涧底（强牵引，随水宽变化）
  const edge = q.halfW * 0.9;
  const range = edge + 2.2;
  if (q.d < range) {
    const t = THREE.MathUtils.clamp(1 - (q.d - edge) / 2.2, 0, 1);
    const k = t * t * (3 - 2 * t);
    h = h * (1 - k) + (q.elev - 0.55) * k;
  }
  return h;
}

export function groundHeight(x, z) {
  return _groundFromQuery(x, z, streamQuery(x, z));
}

export function waterLevelAt(x, z) {
  return streamQuery(x, z).elev - 0.12;
}

// ── 岩石可站立面（虎/幼虎爬上岩石）：向下射线取该点最高的石面，没有石面则回到地面 ──
// 回滚：把 ROCK_CLIMB = false，supportHeight 即退回 groundHeight。
export const ROCK_CLIMB = true;
let _supportStones = [];
const _supportRay = new THREE.Raycaster();
const _supportDown = new THREE.Vector3(0, -1, 0);
const _supportOrigin = new THREE.Vector3();
export function setSupportStones(stones) {
  _supportStones = Array.isArray(stones) ? stones : [];
}
export function supportHeight(x, z) {
  const ground = groundHeight(x, z);
  if (!ROCK_CLIMB || !_supportStones.length || !Number.isFinite(ground)) return ground;
  _supportOrigin.set(x, ground + 60, z);
  _supportRay.set(_supportOrigin, _supportDown);
  _supportRay.far = 90;
  _supportRay.near = 0;
  let best = ground;
  const hits = _supportRay.intersectObjects(_supportStones, true);
  for (const h of hits) {
    if (h.object && h.object.visible === false) continue;
    if (Number.isFinite(h.point.y) && h.point.y > best) best = h.point.y;
  }
  return best;
}

// ── 回滚开关：淡墨圆厚山石 + 淡墨溪流（监工最高优先级，覆盖太湖石方向）──
// INK_WASH_ROCKS = true  → 溪石改圆厚山石：低频圆润、无孔洞、无瘦皱，石脚贴水线；
// INK_WASH_ROCKS = false → 回到 V4 太湖石（一键回滚）。
// INK_WASH_STREAM = true → 水色改浅纸色淡墨；false → 回原浅滩/深槽水色。
const INK_WASH_ROCKS = true;
const INK_WASH_STREAM = true;
// ── 回滚开关：硬折面斧劈石（监工最高优先级）──
// INK_WASH_FACET_ROCKS = true  → 斜切平面+硬阶梯+flatShading，沿溪14组、大山石组9/7块层叠。
// INK_WASH_FACET_ROCKS = false → 回滚平滑 rockMat、原 detail 3、沿溪7组、大山石组3/2块。
const INK_WASH_FACET_ROCKS = true;
// ── 回滚开关：兔子核心区清场（监工最高优先级）──
// RABBIT_CORE_CLEAR = true  → INK_WASH_FACET 下跳过 _calibrateMainStoneG25 搬石、候选过滤<18m、
//                              沿溪组中心<8.5m 只留 s<=0.45 小石；groups[1] 外移 z>=18。
// RABBIT_CORE_CLEAR = false → 完全回滚本轮清场（恢复搬石与大/中石）。
const RABBIT_CORE_CLEAR = true;
const RABBIT_HOME_X = -1;
const RABBIT_HOME_Z = 4;
const RABBIT_CORE_R = 8.5;
const RABBIT_CAM_AIM_MIN_DIST = 18;

// ── 回滚开关：溪石湿度分色（environment-6）──
// ROCK_WATER_RECOLOR = true  → 石头摆放（平移/旋转/缩放）落定后，按"顶点相对水面/地面的高度"重算顶点色：
//                              水线湿黑+苔 → 过渡干灰 → 干白偏冷，朝上顶面再压一层雪色（与雪壳衔接）。
// ROCK_WATER_RECOLOR = false → 完全不调用 recolorByWater，石头保持 taihuGeometry 的基础灰阶顶点色。
const ROCK_WATER_RECOLOR = true;
const ROCK_WET_TOP = 0.25;   // 基准面以上 0.25m 以内：常年浸湿带（湿黑 + 苔）
const ROCK_DRY_TOP = 1.2;    // 基准面以上 1.2m 以外：干燥带（白偏冷，与雪壳衔接）
const ROCK_SNOW_CAP = 0.6;   // 雪色项上限：顶点色与雪壳双重白，防过曝（监工：微降，弱化石顶白帽横切感）
// 石面积雪残量（0~1，模块级共享 uniform）：1 = 满雪，0 = 雪尽见石。
// 由 Interactive Engine 的 Atmosphere 按气温/降水逐帧推进 → Environment.setRockSnow(k) 写入；
// 主石台/石包着色器（brushTerrace）与普通石顶点雪色（recolorByWater 的 snowTint）都读它。
const ROCK_SNOW_U = { value: 1 };
// 顶点雪色写入时的末次残量：融雪只重刷发生变化的顶点雪色，避免每帧全量重算
let _rockSnowTintK = 1;
const ROCK_FAR_SINK = 0.1;   // 远离溪涧时基准面 = 当地地面下 0.10m（石脚入土的一圈暗色）
// ── 回滚开关：水边石青绿配色（监工：水边石青绿、山水青蓝切面墨边）──
// ROCK_AQUA_PALETTE = true  → 湿带青绿（青黑发润）、过渡青灰、干白偏冷；窝洞压暗加深成切面墨边。
// ROCK_AQUA_PALETTE = false → 原湿黑色系（environment-6 初版），一键回滚。
const ROCK_AQUA_PALETTE = true;
// 监工修订（g13 后）：湿/过渡两带向青绿-青蓝推纯，干白与雪色不动；
// 原 0x27443c/0x77837f 偏灰，被深色贴图一乘就显不出，配合贴图减乘色让青蓝明确。
const C_ROCK_WET = INK_WASH_ROCKS ? new THREE.Color(0x5f6a5c) : (ROCK_AQUA_PALETTE ? new THREE.Color(0x4a8a78) : new THREE.Color(0x3a3226));
const C_ROCK_MOSS = INK_WASH_ROCKS ? new THREE.Color(0x46503f) : (ROCK_AQUA_PALETTE ? new THREE.Color(0x5c7d4e) : new THREE.Color(0x55603c));
const C_ROCK_MID = INK_WASH_ROCKS ? new THREE.Color(0x9aa38f) : (ROCK_AQUA_PALETTE ? new THREE.Color(0x6fa3b0) : new THREE.Color(0x8a8378));
const C_ROCK_DRY = INK_WASH_ROCKS ? new THREE.Color(0xd8d0bd) : new THREE.Color(0xd9d3c8);
const C_ROCK_SNOW = INK_WASH_ROCKS ? new THREE.Color(0xf2efe6) : new THREE.Color(0xf2f5f6);
// ── 回滚开关：上部青蓝灰渐变（监工②去分段）──
// ROCK_UPPER_GRADIENT = true  → 湿带之上不再横切成干白，改 青绿→青蓝→青蓝灰 连续渐变；
// ROCK_UPPER_GRADIENT = false → 原三段横切色带（一键回滚）。
const ROCK_UPPER_GRADIENT = true;
const C_ROCK_UP = INK_WASH_ROCKS ? new THREE.Color(0xbdb49e) : new THREE.Color(0x8fa6b2);

// ── 回滚开关：贴图乘色减弱（监工：深色 rocks_taihu 把顶点色整体压黑，青绿/青蓝显不出）──
// ROCK_TEX_LIGHTEN = true  → 贴图加载后 canvas 逐像素"去褐偏 + 抬暗部"：笔触保留、底色变浅，
//                            顶点色（青绿三段）不再被乘成近黑，日光下明确显色。
// ROCK_TEX_LIGHTEN = false → 原深色贴图直接乘色（回滚：石头深褐近黑）。
const ROCK_TEX_LIGHTEN = true;
const ROCK_TEX_LIFT = 0.75;     // 抬升强度 out = in + (255-in)*lift，越大越亮、笔触越淡（g14 后提亮：深色贴图不再把青绿顶点色乘成近黑）
const ROCK_TEX_HUE_KEEP = 0.30; // 去褐偏：仅保留 30% 原色相，避免深褐底色污染青绿

// ── 回滚开关：太湖石 V4 真透空孔加宽（监工：主石≥3孔、配石≥2孔，中上部横向贯穿、近景可透景）──
// TAIHU_V4_THROUGH = true  → 加大孔径、孔位移至石体中上部、贯穿跨度加长并加密球链、有孔石网格加密，
//                            保证 Subtract 球链在元球融合之后执行不被填回、孔口落在石体内横向贯穿。
// TAIHU_V4_THROUGH = false → 回退原 V4 孔径/孔位/网格（回滚）。
const TAIHU_V4_THROUGH = true;

/** 溪石湿度分色（environment-6）。
 *  必须在摆放变换（position/rotation/scale）落定之后调用，否则世界高度算错、色带整体错位。
 *  geo    —— taihuGeometry 产物：底面已 translate 到 y=0，带基础灰阶 color / userData.mottle / userData.height
 *  matrix —— 该石 Mesh 的世界矩阵（rock.matrixWorld）；法线走 normalMatrix，兼容非均匀缩放与倾侧
 *  逐顶点：hRel = worldY - 基准面高程。基准面在近水处取涧水面（做出水线感），
 *  在远离溪涧处取当地地面（避免山梁上的干石被刷出一圈"泡在水里"的黑带）。 */
function recolorByWater(geo, matrix) {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const col = geo.attributes.color;
  if (!pos || !nor || !col) return;
  const mottle = geo.userData.mottle;
  const H = geo.userData.height || 1;
  const hasCrust = geo.userData.snowFrac != null; // 有雪壳 → 顶点雪色按雪壳起始高度对齐
  const snowFrac = hasCrust ? geo.userData.snowFrac : 0;
  const v = new THREE.Vector3();
  const nv = new THREE.Vector3();
  const nm = new THREE.Matrix3().getNormalMatrix(matrix);
  const c = new THREE.Color();
  // 融雪记账：仅记下「被雪色 lerp 过的顶点」的未覆雪底色与雪权重，运行期按残量重刷（见 applyRockSnowTint）
  const snowIdx = [], snowW = [], snowBase = [];
  const snowK = ROCK_SNOW_U.value;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(matrix);          // 顶点世界坐标
    nv.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); // 世界法线（兼容非均匀缩放）
    const q = streamQuery(v.x, v.z);
    const wl = q.elev - 0.12;                    // 该处涧水面高程
    const gh = _groundFromQuery(v.x, v.z, q);    // 该处地面高程（复用同一次求询，零额外开销）
    const nearW = 1 - THREE.MathUtils.smoothstep(q.d, q.halfW + 0.6, q.halfW + 6.0);
    const refY = THREE.MathUtils.lerp(gh - ROCK_FAR_SINK, wl, nearW);
    const hRel = v.y - refY;
    // 三段色带：湿黑 → 过渡灰 → 干白，smoothstep 连续插值，无硬边
    // 监工②：加宽湿/干过渡带 + 上部改青蓝灰渐变，取消"上灰下深青"的横向切色分段
    const wMid = THREE.MathUtils.smoothstep(hRel, ROCK_WET_TOP - 0.1, ROCK_WET_TOP + (ROCK_UPPER_GRADIENT ? 1.05 : 0.45));
    const wDry = THREE.MathUtils.smoothstep(hRel, ROCK_DRY_TOP - (ROCK_UPPER_GRADIENT ? 1.55 : 0.55), ROCK_DRY_TOP + (ROCK_UPPER_GRADIENT ? 1.35 : 0.1));
    c.copy(C_ROCK_WET).lerp(C_ROCK_MID, wMid).lerp(ROCK_UPPER_GRADIENT ? C_ROCK_UP : C_ROCK_DRY, wDry);
    // 水边石：整石向青绿矿物色推（nearW=1 通体青绿青蓝切面；远石保留湿/干/雪三段）
    if (nearW > 0.01) c.lerp(C_ROCK_WET, nearW * 0.65);
    // 苔绿：只在湿带内按噪声斑驳；近水石苔多，远水石仅零星地衣
    const wetMask = 1 - wMid;
    if (wetMask > 0.02) {
      const n = vnoise2(v.x * 3.3 + 11.3, v.z * 3.3 - 7.7) * 0.62
              + vnoise2(v.y * 4.1 - 3.9, (v.x - v.z) * 2.3) * 0.38;
      const mossW = THREE.MathUtils.clamp((n - 0.44) * 2.4, 0, 1) * wetMask * (0.18 + 0.54 * nearW);
      c.lerp(C_ROCK_MOSS, mossW);
    }
    if (INK_WASH_ROCKS) {
      // 成簇深墨点：石顶朝上与侧面转折缝隙成簇出现，不均匀撒满
      const cn = vnoise2(v.x * 4.7 + 23.1, v.z * 4.7 - 9.4) * 0.65
               + vnoise2(v.y * 5.3, (v.x - v.z) * 3.1) * 0.35;
      const topGate = THREE.MathUtils.smoothstep(nv.y, 0.25, 0.65);
      const cluster = THREE.MathUtils.smoothstep(cn, 0.68, 0.84) * (topGate * 0.85 + 0.25);
      if (cluster > 0.01) c.lerp(C_ROCK_MOSS, cluster * 0.6);
    }
    if (mottle) c.multiplyScalar(mottle[i]); // 保留皱褶明暗底子，不让色带变成平涂
    // 顶面积雪：朝上法线 × 高度门（与 snowCrust 的 y0 对齐）→ 压向雪色，上限 ROCK_SNOW_CAP
    const nGate = THREE.MathUtils.smoothstep(nv.y, 0.42, 0.78);
    if (nGate > 0.01) {
      const hGate = hasCrust
        ? THREE.MathUtils.smoothstep(pos.getY(i) / H, snowFrac - 0.12, snowFrac + 0.05)
        : 1; // 无雪壳（卧石/未覆雪）：只按朝上法线压白
      const snowWt = Math.min(ROCK_SNOW_CAP, nGate * hGate);
      if (snowWt > 0.002) {
        snowIdx.push(i); snowW.push(snowWt); snowBase.push(c.r, c.g, c.b);
        c.lerp(C_ROCK_SNOW, snowWt * snowK);
      }
    }
    col.setXYZ(i, c.r, c.g, c.b);
  }
  col.needsUpdate = true;
  // 几何随后还会被整形（主石台/石包）时顶点数会变，届时按 count 不一致视为过期丢弃
  geo.userData.snowTint = snowIdx.length
    ? { idx: new Uint32Array(snowIdx), w: new Float32Array(snowW), base: new Float32Array(snowBase), count: pos.count }
    : null;
}

/** 按积雪残量 k（0~1）重刷一块石头的顶点雪色：底色 ↔ 雪色 线性插值，权重来自 recolorByWater 记账。 */
function applyRockSnowTint(geo, k) {
  const t = geo.userData.snowTint, col = geo.attributes.color;
  if (!t || !col || t.count !== col.count) return;
  const sr = C_ROCK_SNOW.r, sg = C_ROCK_SNOW.g, sb = C_ROCK_SNOW.b;
  for (let j = 0; j < t.idx.length; j++) {
    const i = t.idx[j], w = t.w[j] * k, b3 = j * 3;
    const r = t.base[b3], g = t.base[b3 + 1], b = t.base[b3 + 2];
    col.setXYZ(i, r + (sr - r) * w, g + (sg - g) * w, b + (sb - b) * w);
  }
  col.needsUpdate = true;
}

// ── 回滚开关：太湖石 V2（监工最高优先级：瘦、皱、漏、透）──
// TAIHU_V2 = true  → 提高细分（detail 4）+ 多频平滑噪声位移（皱）+ 孔洞凹陷（漏/透，暗部）+
//                    平滑法线圆润风化；雪壳只落朝上缓坡与凹处、边缘噪声破碎；小石改平滑着色。
// TAIHU_V2 = false → 原几何（detail 3 + 正弦皱）+ 原雪壳（整块白顶）+ 小石 flatShading，一键回滚。
const TAIHU_V2 = true;

/** 太湖石 V2：瘦（竖向拉伸+不规则凸瓣）、皱（脊状噪声沟壑）、漏/透（孔洞凹陷+暗部）。
 *  表面圆润风化：平滑噪声 + 平滑法线，无尖锐棱角；轮廓不规则但转折圆钝。 */
function taihuGeometryV2(seed, { stretch, flareK, flareFrom, waist, topSoft, flatK }) {
  // 提高细分：detail 4（2562 顶点）承载皱褶沟壑与孔洞凹陷；平滑法线做圆润风化
  let geo = BufferGeometryUtils.mergeVertices(new THREE.IcosahedronGeometry(1, 4));
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();

  // ── 孔洞中心（漏/透）：球面确定性随机分布 3~5 处 ──
  const rnd = makeRandom((Math.floor(seed * 997) + 7) >>> 0);
  const holes = [];
  const holeCount = 3 + Math.floor(rnd() * 3);
  for (let i = 0; i < holeCount; i++) {
    const u = rnd() * 2 - 1;
    const th = rnd() * Math.PI * 2;
    const sr = Math.sqrt(Math.max(0, 1 - u * u));
    holes.push({
      x: sr * Math.cos(th), y: u, z: sr * Math.sin(th),
      r: 0.34 + rnd() * 0.38,      // 角半径
      depth: 0.30 + rnd() * 0.28,  // 凹陷深度（漏/透用凹陷+暗部表现）
    });
  }

  const cav = new Float32Array(pos.count); // 孔洞凹陷量 0..~0.58（供压暗 + 凹处积雪）
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    n.copy(v).normalize();
    // ── 皱：脊状噪声沟壑（平滑连续，无尖锐棱角）──
    const g1 = vnoise2(n.x * 2.3 + seed, n.z * 2.3 - seed * 0.7);
    const g2 = vnoise2(n.y * 3.1 - seed * 1.3, (n.x + n.z) * 2.7 + seed * 0.5);
    const g3 = vnoise2((n.x - n.z) * 4.3 + seed * 2.1, n.y * 4.1 - seed);
    const ridge = 1 - Math.abs(g1 * 0.5 + g2 * 0.35 + g3 * 0.15 - 0.5) * 2; // 1 = 沟壑中心
    // ── 瘦：大尺度不规则凸瓣（低频圆润，打破"俊俏挺拔"的轮廓）──
    const lobe = vnoise2(n.x * 1.1 + seed * 0.3, n.z * 1.1 + seed * 0.9) * 0.6
              + vnoise2(n.y * 1.3 - seed * 0.4, n.x * 0.9) * 0.4;
    let r = 1 + (lobe - 0.5) * 0.5 + (ridge - 0.5) * 0.24;
    // ── 漏/透：孔洞凹陷（smoothstep 衰减，转折圆钝）──
    let cavAmt = 0;
    for (let hi = 0; hi < holes.length; hi++) {
      const h = holes[hi];
      const dx = n.x - h.x, dy = n.y - h.y, dz = n.z - h.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < h.r) {
        const t = 1 - d / h.r;
        const k = t * t * (3 - 2 * t);
        cavAmt = Math.max(cavAmt, k * h.depth);
      }
    }
    r = Math.max(r - cavAmt, 0.3); // 防负半径翻转表面
    cav[i] = cavAmt;
    // ── 形体：瘦长拉伸、束腰、顶软封顶、底部外展 ──
    let y = n.y * r * stretch;
    if (y > topSoft) y = topSoft + (y - topSoft) * flatK;
    const waistF = 1 - waist * Math.exp(-((n.y / 0.45) ** 2));
    const topPinch = n.y > 0.55 ? 1 - (n.y - 0.55) * 0.5 : 1;
    const baseFlare = n.y < -flareFrom ? 1 + (-n.y - flareFrom) * flareK : 1;
    const xz = r * waistF * topPinch * baseFlare;
    pos.setXYZ(i, n.x * xz, y, n.z * xz);
  }
  geo.computeVertexNormals();

  // ── 基础灰阶顶点色 + 皱褶明暗底子 + 孔洞压暗（漏/透暗部）──
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const colors = new Float32Array(pos.count * 3);
  const mottle = new Float32Array(pos.count);
  const base = new THREE.Color(0x9d968a);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    const nz = vnoise2(px * 2.9 + seed, pz * 2.9) * 0.55
            + vnoise2(py * 3.7 - seed, (px + pz) * 1.9) * 0.45;
    const k = THREE.MathUtils.clamp(0.84 + nz * 0.3, 0.8, 1.14);
    mottle[i] = k * (1 - cav[i] * 0.65); // 孔洞压暗：凹陷背光潮湿更黑（recolorByWater 乘 mottle 后仍保留）
    c.copy(base).multiplyScalar(mottle[i]);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.userData.mottle = mottle;
  geo.userData.cavity = cav; // 供 snowCrust：凹处积雪
  geo.translate(0, -bb.min.y, 0);
  geo.userData.height = bb.max.y - bb.min.y;
  return geo;
}

// ── 回滚开关：太湖石 V3（监工最高优先级：真孔洞·透空孔眼，瘦皱漏透）──
// TAIHU_V3 = true  → 大石由 2~3 个环面（torus）竖向叠合构成真贯穿孔眼（透光透景，非贴图暗斑）；
//                    加大中频脊状噪声皱褶幅度与沟壑深度 + 多处深凹陷窝洞；小石为实体但皱褶更深。
//                    保留平滑法线（无硬棱面）；雪壳仍只落朝上缓坡与凹处、陡面露石。
// TAIHU_V3 = false → 完全回到 V2（g8）行为，一键回滚。
const TAIHU_V3 = true;

/** 太湖石 V3：环面叠合出真孔洞 + 强皱褶 + 深窝洞。
 *  holes>0：holes 个环面竖向叠合（孔轴水平、朝向互异、竖向错动），构成 2~3 个透空孔眼；
 *  holes=0：实体小石（icosahedron），皱褶更深、窝洞更多。
 *  产出带 color / userData.mottle / userData.cavity / userData.height / userData.taihuV3，
 *  与 recolorByWater、snowCrust 完全兼容。 */
function taihuGeometryV3(seed, { stretch = 1.75, flareK = 0.35, flareFrom = 0.6, waist = 0.32, topSoft = 1.25, flatK = 0.35, holes = 0 } = {}) {
  const rnd = makeRandom((Math.floor(seed * 997) + 13) >>> 0);
  const TAU = Math.PI * 2;
  const v = new THREE.Vector3();
  const nrm = new THREE.Vector3();
  const mergeGeos = BufferGeometryUtils.mergeGeometries || BufferGeometryUtils.mergeBufferGeometries;

  // ── 皱褶噪声（皱）：低频凸瓣 + 中频脊状沟壑（幅度加大）+ 高频细纹 ──
  const wrinkleAt = (x, y, z) => {
    const lo = vnoise2(x * 1.25 + seed * 0.7, z * 1.25 - seed * 0.3) * 0.6
             + vnoise2(y * 1.05 - seed * 0.5, (x + z) * 0.55 + seed * 0.2) * 0.4;
    const g1 = vnoise2(x * 2.7 + seed, z * 2.7 - seed * 0.7);
    const g2 = vnoise2(y * 3.3 - seed * 1.3, (x + z) * 2.9 + seed * 0.5);
    const g3 = vnoise2((x - z) * 4.5 + seed * 2.1, y * 4.3 - seed);
    const ridge = 1 - Math.abs(g1 * 0.5 + g2 * 0.35 + g3 * 0.15 - 0.5) * 2; // 1 = 沟脊中心
    const hi = vnoise2(x * 7.1 - seed * 0.9, z * 7.1 + seed * 1.7) * 0.6
             + vnoise2(y * 8.3 + seed * 0.4, (x - z) * 6.9) * 0.4;
    return { lo: lo - 0.5, ridge: ridge - 0.5, hi: hi - 0.5 };
  };

  // ── 深凹陷窝洞（漏）：方向 + 角半径 + 深度，多处 ──
  const pocketCount = holes > 0 ? 5 + Math.floor(rnd() * 4) : 6 + Math.floor(rnd() * 5);
  const pockets = [];
  for (let i = 0; i < pocketCount; i++) {
    const u = rnd() * 2 - 1;
    const th = rnd() * TAU;
    const sr = Math.sqrt(Math.max(0, 1 - u * u));
    pockets.push({
      x: sr * Math.cos(th), y: u, z: sr * Math.sin(th),
      r: 0.36 + rnd() * 0.34,
      depth: 0.20 + rnd() * 0.22,
    });
  }

  // ── 基础几何 ──
  let geo;
  const holeSpecs = [];
  if (holes > 0) {
    // 大石：holes 个环面竖向叠合。环面默认环在 XY 平面、孔轴沿 Z（水平）；
    // rotateY 让孔轴在水平面内转向随机朝向；竖向错动叠合、孔轴互异 → 多方向透空孔眼。
    const baseR = 0.55 + rnd() * 0.08;
    const ringDefs = [];
    for (let i = 0; i < holes; i++) {
      const scale = 1 - i * 0.18;
      const R = baseR * scale;
      const r = R * (0.46 + rnd() * 0.08);
      ringDefs.push({ R, r });
    }
    const parts = [];
    let cy = ringDefs[0].R + ringDefs[0].r; // 第一环底部贴地
    for (let i = 0; i < holes; i++) {
      const { R, r } = ringDefs[i];
      const tg = new THREE.TorusGeometry(R, r, 24, 48);
      const ang = rnd() * TAU;
      tg.rotateY(ang);
      tg.translate(0, cy, 0);
      holeSpecs.push({
        cy,
        ax: Math.sin(ang), ay: 0, az: Math.cos(ang),
        clearR: R - r,
        reach: R + 0.5,
      });
      parts.push(tg);
      if (i + 1 < holes) {
        const nx = ringDefs[i + 1];
        // 上一环孔口之上、又与上一环顶部叠合成整体：cy' = cy + C_i + O_{i+1} + margin
        cy = cy + (R - r) + (nx.R + nx.r) + 0.05;
      }
    }
    geo = mergeGeos(parts, false);
  } else {
    // 小石：实体 icosahedron（皱褶更深由下方噪声保证）
    geo = BufferGeometryUtils.mergeVertices(new THREE.IcosahedronGeometry(1, 4));
  }

  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;

  // ── 皱褶位移（沿法线）：中频脊状幅度加大；环面石收紧防孔壁翻折 ──
  const dispScale = holes > 0 ? 0.5 : 1.0;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    nrm.fromBufferAttribute(nor, i).normalize();
    const w = wrinkleAt(v.x, v.y, v.z);
    const disp = (w.lo * 0.32 + w.ridge * 0.40 + w.hi * 0.13) * dispScale;
    v.addScaledVector(nrm, disp);
    pos.setXYZ(i, v.x, v.y, v.z);
  }

  // ── 深凹陷窝洞：沿"指向质心"方向内压，并记录凹陷量供雪壳/压暗 ──
  geo.computeBoundingBox();
  let bb = geo.boundingBox;
  const ccx = (bb.min.x + bb.max.x) / 2;
  const ccy = (bb.min.y + bb.max.y) / 2;
  const ccz = (bb.min.z + bb.max.z) / 2;
  const cav = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const dx = v.x - ccx, dy = v.y - ccy, dz = v.z - ccz;
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    const nx = dx / len, ny = dy / len, nz = dz / len;
    let amt = 0;
    for (let pi = 0; pi < pockets.length; pi++) {
      const p = pockets[pi];
      const d = nx * p.x + ny * p.y + nz * p.z;
      if (d > 0) {
        const ang = Math.acos(Math.min(1, d));
        if (ang < p.r) {
          const t = 1 - ang / p.r;
          const k = t * t * (3 - 2 * t);
          amt = Math.max(amt, k * p.depth);
        }
      }
    }
    cav[i] = amt;
    if (amt > 0.001) pos.setXYZ(i, v.x - nx * amt, v.y - ny * amt, v.z - nz * amt);
  }

  // ── 孔洞保通：把侵入孔口的顶点推回孔壁外，确保透空孔眼真实可见 ──
  for (let hi = 0; hi < holeSpecs.length; hi++) {
    const h = holeSpecs[hi];
    const minR = h.clearR * 0.7;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const rx = v.x, ry = v.y - h.cy, rz = v.z; // 孔心在 (0, cy, 0)
      if (rx * rx + ry * ry + rz * rz > h.reach * h.reach) continue;
      const along = rx * h.ax + ry * h.ay + rz * h.az;
      const px = rx - h.ax * along, py = ry - h.ay * along, pz = rz - h.az * along;
      const dPerp = Math.sqrt(px * px + py * py + pz * pz);
      if (dPerp < minR && dPerp > 1e-6) {
        const push = (minR - dPerp) / dPerp;
        pos.setXYZ(i, v.x + px * push, v.y + py * push, v.z + pz * push);
      }
    }
  }

  // ── 全局塑形：竖向拉伸（瘦）→ 平移落地 → 束腰 + 底部外展（生根）──
  const sv = 1 + (stretch - 1) * 0.5;
  for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) * sv);
  geo.computeBoundingBox();
  bb = geo.boundingBox;
  const H = bb.max.y - bb.min.y;
  geo.translate(0, -bb.min.y, 0);
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getY(i) / H;
    let f = 1 - waist * 0.5 * Math.exp(-(((t - 0.45) / 0.30) ** 2));
    if (t < flareFrom) f *= 1 + (flareFrom - t) * flareK * 0.7;
    pos.setX(i, pos.getX(i) * f);
    pos.setZ(i, pos.getZ(i) * f);
  }

  geo.computeVertexNormals();

  // ── 基础灰阶顶点色 + 皱褶明暗底子 + 窝洞压暗（与 recolorByWater 衔接）──
  const colors = new Float32Array(pos.count * 3);
  const mottle = new Float32Array(pos.count);
  const base = new THREE.Color(0x9d968a);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    const nz = vnoise2(px * 2.9 + seed, pz * 2.9) * 0.55
            + vnoise2(py * 3.7 - seed, (px + pz) * 1.9) * 0.45;
    const k = THREE.MathUtils.clamp(0.84 + nz * 0.3, 0.8, 1.14);
    mottle[i] = k * (1 - cav[i] * 0.65);
    c.copy(base).multiplyScalar(mottle[i]);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.userData.mottle = mottle;
  geo.userData.cavity = cav;
  geo.userData.height = H;
  geo.userData.taihuV3 = true;
  return geo;
}

// ── 回滚开关：太湖石 V4（监工最高优先级：隐式场 SDF 元球融合 + 元胞侵蚀 + 等值面提取，真贯穿孔）──
// TAIHU_V4 = true  → SDF 隐式场：元球多项式平滑融合成瘦长石形（瘦）；水平球链 Subtract 出真实拓扑
//                    贯穿孔洞（漏/透，多视角可见透空，非环面拼凑、非贴图暗斑）；阈值化高频噪声做
//                    元胞侵蚀出窝洞沟壑（皱/漏）；Surface Nets（marching cubes 同族对偶等值面法）
//                    提取网格，绕向由有向体积自检校正。
// TAIHU_V4 = false → 回到 V3（环面叠合）/ V2 / V1，一键回滚。
const TAIHU_V4 = true;

// ── 回滚开关：太湖石 V4 加宽 + UV + 大孔（监工：石体加宽到 1.7~2.0、逐顶点补 uv 让斧劈皴贴图显笔触、加大贯穿孔）──
// TAIHU_V4_FIX = true  → 塑形后把 x/z 展幅归一到 TAIHU_V4_WIDTH；贯穿孔半径/跨度加大保证多视角透空；逐顶点补 box 投影 uv。
// TAIHU_V4_FIX = false → V4 回到原窄体（x/z≈0.8）且不带 uv（map 采样成黑，仅紧急回滚）。
const TAIHU_V4_FIX = true;
// ── 回滚开关：太湖石 V4 单体化（修"叠盘"根因）──
// TAIHU_V4_MONO = true  → 元球 smin 融合半径 0.16→0.42（消除竖向叠球轮廓）、球数 7~9、间距收紧、
//                         半径抖动收窄、x/z 展幅 1.85→1.30（瘦长单体）、孔径适配窄体；
//                         石体成为单一连续瘦形，贯穿孔落在实体上真正透空。
// TAIHU_V4_MONO = false → 完整回滚 g15 参数（弱融合 + 宽体 + 大孔），一键还原叠盘前行为。
const TAIHU_V4_MONO = true;
const TAIHU_V4_WIDTH = TAIHU_V4_MONO ? 1.05 : 1.85; // MONO：瘦长单体 1.05（监工g17：世界高>宽，明显瘦高）；回滚：g15 宽体 1.85
// ── 回滚开关：太湖石 V4 孔洞后置（监工g17：修"孔被噪声填回"根因）──
// TAIHU_V4_HOLE_LAST = true  → SDF 顺序：元球融合→窝洞→噪声→贯穿孔（孔最后减，孔壁干净真透空）
// TAIHU_V4_HOLE_LAST = false → 原顺序：元球融合→贯穿孔→窝洞→噪声（元胞侵蚀把孔壁填回，一键回滚）
const TAIHU_V4_HOLE_LAST = true;
// ── 回滚开关：太湖石 V4 孔轴定向 + 去桩化（监工最高优先级：修"隧道SDF全空但画面不见透景"）──
// TAIHU_V4_AXIS_FIX = true  → ①孔轴局部收拢为朝+X扇形(3孔±34°/2孔±17°)，placeStone 把+X转向溪心，孔轴朝溪面/观者；
//                            ②孔位上限0.72→0.62避雪帽；③有孔石网格48³→56³防吞孔口；
//                            ④轴线游走加大侧倾、皱褶加深、窝洞墨边加重（去桩化）；⑤主石组移至溪畔、主石保持直立。
// TAIHU_V4_AXIS_FIX = false → 完全回到 g17 行为（孔轴随机、原孔位/网格/石形、组石原位、横卧随机），一键回滚。
const TAIHU_V4_AXIS_FIX = true;
// ── 回滚开关：太湖石 V4 有孔石直立 + 孔轴夹角 summary（监工：夹角166.6°→<30°、近景真透景）──
// TAIHU_V4_HOLE_STAND = true  → 有孔石一律不横卧：横卧 rotation.z=π/2 会把局部孔轴(+X)翻成竖直(+Y)，
//                               孔口朝天地、近景只能看到暗斑；且横卧石不参与孔轴定向，诊断读到随机角。
//                               改为配石只斜倚不横卧，孔轴保持水平并朝溪心；placeStone 逐块收集夹角，
//                               _buildRocks 末尾输出 summary（逐块数值 + 最大/平均）。
// TAIHU_V4_HOLE_STAND = false → 回滚 g18：配石可横卧、无 summary（一键还原）。
const TAIHU_V4_HOLE_STAND = true;
// ── 回滚开关：太湖石 V4 孔轴薄片化 + 孔口抬高（监工：轴向厚度≤0.6×石宽、孔口世界Y=石高55%~75%、孔径≥0.3×石高）──
// TAIHU_V4_THIN = true  → 有孔石沿孔轴(局部+X)薄片化：X 展幅压到 Z 展幅的 THIN_K 倍（≤0.6），孔道短而透光；
//                         孔位按元球 Y 范围上移到石高 HOLE_Y0~HOLE_Y1（目标区间 0.55~0.75），孔口抬离土线/芦苇。
// TAIHU_V4_THIN = false → 回滚 g21：等宽石体、原孔位公式。
const TAIHU_V4_THIN = true;
const TAIHU_V4_THIN_K = 0.55;    // 轴向厚度/石宽 目标比（≤0.6）
const TAIHU_V4_HOLE_Y0 = 0.57;   // 孔位下限（占石高比）
const TAIHU_V4_HOLE_Y1 = 0.68;   // 孔位上限
// ── 回滚开关：g27 孔缘墨边强度（监工：加强使孔截图可辨）──
// TAIHU_RIM_INK = 0.78 → 孔口环带压暗加强；回滚改 0.62（g26 原值）。
const TAIHU_RIM_INK = 0.78;
const _holeAxisAngles = []; // 每块有孔石孔轴-溪心夹角（度），供 summary 汇总
const _holeMouthInfo = [];  // 监工：孔口世界坐标/朝向（字符串拼接，供 summary 汇总）
const _meshRayInfo = [];    // 监工：网格射线自检（渲染网格孔命中数 + 石世界尺寸/距溪距离）
// ── 回滚开关：网格射线自检（监工：SDF 数值全过却看不见孔 → 对渲染网格本身自检）──
// TAIHU_MESH_RAY = true  → 沿孔轴对渲染网格三角形发射射线，统计命中数并入 summary。
// TAIHU_MESH_RAY = false → 跳过网格自检（回滚：仅 SDF 数值，无网格级验证）。
const TAIHU_MESH_RAY = true;
// ── 回滚开关：主石相机取景（监工最高优先级：孔在网格里透空但不在相机画面内/孔轴不对相机视线）──
// TAIHU_CAM_AIM = true  → 建场后从场景只读发现相机（traverse isCamera，不碰相机文件），把主石搬到
//                         "所有相机共同视锥内、贴溪岸"的前景点，主孔轴对准最近相机视线；运行时把孔口
//                         投影到屏幕 NDC 报出，证明主孔在画面内。
// TAIHU_CAM_AIM = false → 回滚 g23：主石留原组石位置，孔轴只朝溪心（一键还原）。
const TAIHU_CAM_AIM = true;
const CAM_AIM_NDC_MARGIN = 0.85; // NDC 判定"稳在画面内"的阈值（|x|,|y| 均小于该值才算在框内）
// ── 回滚开关：g26 主石落岸偏移（监工：offset>=hw+石半宽+0.5，石体完整落岸不压溪不半沉）──
// CAM_AIM_BANK_FIX = true  → 候选点横向偏移 = hw + 主石世界半宽 + 0.5，主石完整落在溪岸前景。
// CAM_AIM_BANK_FIX = false → 回滚 g25：固定偏移 hw + 2.2（石体可能压溪半沉）。
const CAM_AIM_BANK_FIX = true;
// ── 回滚开关：g40 主石双视角等角取景（监工：孔轴双夹角<25°）──
// TAIHU_CAM_AIM_BISECT = true  → 候选点按"与两相机视线夹角最大值"排序，选双夹角最小的溪畔前景点；
// TAIHU_CAM_AIM_BISECT = false → 回滚 g39：按距两相机连线垂直距离排序（一键还原）。
const TAIHU_CAM_AIM_BISECT = true;
// ── 回滚开关：g27 主石纵向落座（监工最高优先级：修"石体下半沉入地下"）──
// CAM_AIM_SEAT_FIX = true  → 搬石后 Box3 量 bbox，调 position.y 使 bboxMin.y = groundHeight - 0.15（只埋 0.15 防悬空）。
// CAM_AIM_SEAT_FIX = false → 回滚 g26：下沉 targetH/3（石体半沉地下，溪涧视角见悬空/半沉石）。
const CAM_AIM_SEAT_FIX = true;
const CAM_AIM_SEAT_BURY = 0.15; // 目标埋深（米）：bboxMin.y = groundHeight - 该值
// ── 回滚开关：石身落座（监工：targetH/3 下沉后，溪涧视角见石身悬空或半沉）──
// ROCK_BODY_SEAT = true  → 用石体低位顶点（去掉细长尖刺）贴到地面下 0.12m，悬空的放下、埋深的抬起。
// ROCK_BODY_SEAT = false → 回滚：立石下沉 targetH/3，卧石下沉 s*0.3。
const ROCK_BODY_SEAT = true;
const ROCK_BODY_BURY = 0.12;
// ── 回滚开关：g28 证伪射线 + 落座审计（监工：对照射线证伪 raycast、消除悬空石）──
// TAIHU_G28 = true  → 对照射线（实心处必命中）+ 孔射线（孔心由 userData.holeG28 实际几何导出）+ 全石落座审计。
// TAIHU_G28 = false → 回滚 g27：孔心仍用 holeYFrac×stoneH、不打对照射线、不审计落座。
const TAIHU_G28 = true;
// ── 回滚开关：g29 孔口导出尺度修正（监工：真透空直径不得大于石高，修 maxPerp 虚高 8.20>6.18）──
// TAIHU_G29_HOLE_FIX = true  → 真透空净半径 = 过孔心垂直孔轴扇形射线最近命中最小值（瓶颈净半径，局部）。
// TAIHU_G29_HOLE_FIX = false → 回滚 g28：maxPerp（孔口环带顶点最大三维垂距，会把环带外石面/竖向偏移计入而虚高）。
const TAIHU_G29_HOLE_FIX = true;
const ROCK_UV_SCALE = 0.55;  // 世界单位 → UV：斧劈皴笔触按 ~1.8m 一循环平铺，笔画清晰不拉伸

/** Surface Nets 等值面提取（marching cubes 同族对偶法，无需查表）：
 *  grid —— (N+1)³ 标量场，索引 x + y*S + z*S*S（S=N+1），负值在形内
 *  N    —— 每维胞数
 *  返回 { positions: Float32Array（格点坐标）, indices: number[]（已校正绕向）} */
function surfaceNetsExtract(grid, N) {
  const S = N + 1, SS = S * S;
  const positions = [];
  const indices = [];
  const vmap = new Int32Array(N * N * N).fill(-1);
  const gidx = (x, y, z) => x + y * S + z * SS;
  // 胞内 12 条棱的端点角标（角标 i 的坐标 = (i&1, (i>>1)&1, (i>>2)&1)）
  const E = [
    0, 1, 2, 3, 4, 5, 6, 7,
    0, 2, 4, 6, 1, 3, 5, 7,
    0, 4, 1, 5, 2, 6, 3, 7,
  ];

  // ① 逐胞顶点：有符号变化 → 12 棱交点均值
  const corner = new Float32Array(8);
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let neg = false, pos = false;
    for (let dz = 0; dz < 2; dz++) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      const val = grid[gidx(x + dx, y + dy, z + dz)];
      corner[dx + dy * 2 + dz * 4] = val;
      if (val < 0) neg = true; else pos = true;
    }
    if (!neg || !pos) continue;
    let px = 0, py = 0, pz = 0, cnt = 0;
    for (let e = 0; e < 12; e++) {
      const a = E[e * 2], b = E[e * 2 + 1];
      const ax = a & 1, ay = (a >> 1) & 1, az = (a >> 2) & 1;
      const bx = b & 1, by = (b >> 1) & 1, bz = (b >> 2) & 1;
      const v0 = corner[a], v1 = corner[b];
      if ((v0 < 0) === (v1 < 0)) continue;
      const t = v0 / (v0 - v1);
      px += ax + t * (bx - ax);
      py += ay + t * (by - ay);
      pz += az + t * (bz - az);
      cnt++;
    }
    if (!cnt) continue;
    vmap[x + y * N + z * N * N] = positions.length / 3;
    positions.push(x + px / cnt, y + py / cnt, z + pz / cnt);
  }

  // ② 逐格棱建 quad：符号变化棱 → 4 邻胞顶点；绕向随"内→外"方向校正
  const cellV = (cx, cy, cz) =>
    (cx < 0 || cy < 0 || cz < 0 || cx >= N || cy >= N || cz >= N)
      ? -1 : vmap[cx + cy * N + cz * N * N];
  const addQuad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) indices.push(a, c, b, a, d, c);
    else indices.push(a, b, c, a, c, d);
  };

  for (let z = 0; z <= N; z++) for (let y = 0; y <= N; y++) for (let x = 0; x < N; x++) {
    const v0 = grid[gidx(x, y, z)], v1 = grid[gidx(x + 1, y, z)];
    if ((v0 < 0) !== (v1 < 0)) {
      addQuad(cellV(x, y - 1, z - 1), cellV(x, y, z - 1), cellV(x, y, z), cellV(x, y - 1, z), v1 < 0);
    }
  }
  for (let z = 0; z <= N; z++) for (let x = 0; x <= N; x++) for (let y = 0; y < N; y++) {
    const v0 = grid[gidx(x, y, z)], v1 = grid[gidx(x, y + 1, z)];
    if ((v0 < 0) !== (v1 < 0)) {
      addQuad(cellV(x - 1, y, z - 1), cellV(x - 1, y, z), cellV(x, y, z), cellV(x, y, z - 1), v1 < 0);
    }
  }
  for (let y = 0; y <= N; y++) for (let x = 0; x <= N; x++) for (let z = 0; z < N; z++) {
    const v0 = grid[gidx(x, y, z)], v1 = grid[gidx(x, y, z + 1)];
    if ((v0 < 0) !== (v1 < 0)) {
      addQuad(cellV(x, y - 1, z), cellV(x, y, z), cellV(x - 1, y, z), cellV(x - 1, y - 1, z), v1 < 0);
    }
  }

  // ③ 绕向自检：闭合网格有向体积为正（外法线朝外）；为负整体翻转
  let vol = 0;
  const P = positions;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
    vol += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1])
         - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c])
         + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]);
  }
  if (vol < 0) {
    for (let i = 0; i < indices.length; i += 3) {
      const t = indices[i + 1]; indices[i + 1] = indices[i + 2]; indices[i + 2] = t;
    }
  }

  return { positions: new Float32Array(positions), indices };
}

function _keepLargestComponent(indices, label) {
  if (!indices || indices.length < 6) return indices;
  const parent = new Map();
  function find(x) { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; }
  function union(a, b) { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); }
  for (let i = 0; i < indices.length; i++) { if (!parent.has(indices[i])) parent.set(indices[i], indices[i]); }
  for (let i = 0; i < indices.length; i += 3) { union(indices[i], indices[i + 1]); union(indices[i + 1], indices[i + 2]); }
  const compCount = new Map();
  for (const v of parent.keys()) { const r = find(v); compCount.set(r, (compCount.get(r) || 0) + 1); }
  let maxComp = -1, maxVerts = 0;
  for (const [r, cnt] of compCount) { if (cnt > maxVerts) { maxVerts = cnt; maxComp = r; } }
  const totalTris = indices.length / 3;
  const kept = [];
  let removedTris = 0;
  for (let i = 0; i < indices.length; i += 3) {
    if (find(indices[i]) === maxComp) { kept.push(indices[i], indices[i + 1], indices[i + 2]); }
    else { removedTris += 1; }
  }
  const keptTris = kept.length / 3;
  console.log("[keepLargestComp] " + label + " 分量数=" + compCount.size + " 删除三角形=" + removedTris + "/" + totalTris + " 最大分量占比=" + (keptTris / Math.max(totalTris, 1) * 100).toFixed(1) + "%");
  return kept;
}

/** 太湖石 V4：SDF 元球融合 + 元胞侵蚀 + Surface Nets 等值面提取。
 *  瘦：竖向元球链平滑融合；皱：多频脊状噪声；漏/透：球链 Subtract 真贯穿孔；
 *  窝洞：表面小球 Subtract + 阈值化噪声元胞侵蚀。产出与 recolorByWater / snowCrust 全兼容。
 *  topSoft/flatK 在 V4 由元球链半径递变自然实现，参数保留以兼容调用签名。 */
function taihuGeometryV4(seed, { stretch = 1.75, flareK = 0.35, flareFrom = 0.6, waist = 0.32, topSoft = 1.25, flatK = 0.35, holes = 0 } = {}) {
  const rnd = makeRandom((Math.floor(seed * 997) + 29) >>> 0);

  // ── 元球链（瘦）：竖向叠合，半径递变、轴线微弯 ──
  // TAIHU_V4_MONO：球数增多 + 间距收紧 + 半径抖动收窄 → 强融合后为单一连续瘦长柱体，杜绝"叠球/叠盘"轮廓
  const balls = [];
  const ballCount = TAIHU_V4_MONO ? 7 + Math.floor(rnd() * 3) : 5 + Math.floor(rnd() * 3);
  let by = 0.14;
  const baseR = TAIHU_V4_FIX ? 0.50 + rnd() * 0.14 : 0.40 + rnd() * 0.10;
  let ax = 0, az = 0;
  for (let i = 0; i < ballCount; i++) {
    const t = ballCount > 1 ? i / (ballCount - 1) : 0;
    // 去桩化（AXIS_FIX）：轴线游走加大 → 石身侧倾带斜势，不再笔直如桩；收顶由半径递变自然形成
    const wander = TAIHU_V4_AXIS_FIX ? 0.10 : 0.06;
    const r = baseR * (1 - t * 0.30) * (TAIHU_V4_MONO ? 0.88 + rnd() * 0.24 : 0.82 + rnd() * 0.36);
    ax += (rnd() - 0.5) * wander;
    az += (rnd() - 0.5) * wander;
    balls.push({ x: ax, y: by, z: az, r });
    by += r * (TAIHU_V4_MONO ? 0.72 + rnd() * 0.28 : 0.95 + rnd() * 0.45);
  }
  const stoneTop = by;
  // ── 监工：元球 Y 范围（孔位按石高占比定位，孔口世界Y=石高55%~75%）──
  let bMinY = Infinity, bMaxY = -Infinity;
  for (const b of balls) { bMinY = Math.min(bMinY, b.y - b.r); bMaxY = Math.max(bMaxY, b.y + b.r); }

  // ── 真贯穿孔（漏/透）：水平/斜向球链，Subtract 出真实拓扑孔洞 ──
  // 监工修订（TAIHU_V4_THROUGH）自查：Subtract 在元球融合之后执行，孔不会被填回；原孔偏小
  // （半径0.13~0.31）且孔位偏低（20%~65%），近景看不透。现加大孔径、孔位移中上部、跨度加长到
  // 3.0（远超石体半径，孔口必落在石体内横向贯穿）、球链加密到 8 段保证连续成管。
  const tunnels = [];
  let holeRadiusSum = 0;
  for (let i = 0; i < holes; i++) {
    // 孔位上限 0.72→0.62（AXIS_FIX）：避开雪帽（雪线~0.62H），孔口不被雪遮；下限 0.40 保孔在土线之上
    // 监工①：孔位上移（0.40~0.62 → 0.50~0.68），避开入土段与底部外展，孔口朝溪面完整露出
    let hy;
    if (TAIHU_V4_THIN) {
      // 监工：孔位按石高占比定位（元球 Y 范围），孔口世界Y落在石高 57%~68%（目标区间 55%~75%）
      const _ballCentroidY = balls.reduce((a, b) => a + b.y, 0) / balls.length;
      hy = THREE.MathUtils.clamp(_ballCentroidY + (rnd() - 0.5) * (bMaxY - bMinY) * 0.12, bMinY + (TAIHU_V4_HOLE_Y0 - 0.08) * (bMaxY - bMinY), bMinY + (TAIHU_V4_HOLE_Y1 + 0.08) * (bMaxY - bMinY));
    } else {
      hy = stoneTop * (TAIHU_V4_AXIS_FIX ? 0.50 + rnd() * 0.18
           : (TAIHU_V4_THROUGH ? 0.40 + rnd() * 0.32 : 0.20 + rnd() * 0.45));
    }
    // 孔轴定向（AXIS_FIX）：局部空间收拢为朝 +X 的扇形（3孔±34°、2孔±17°），
    // placeStone 再把 +X 转向溪心 → 孔轴朝向溪面/观者一侧，近景多视角可透景；否则随机朝向（多背对相机）
    let ang;
    if (TAIHU_V4_AXIS_FIX) {
      ang = (i - (holes - 1) / 2) * 0.6; // 0.6rad≈34°/孔间距
    } else {
      ang = rnd() * Math.PI * 2;
    }
    const dx = Math.cos(ang), dz = Math.sin(ang);
    // 监工①：孔径加大（MONO 0.24~0.36 → 0.28~0.42），近景孔口更大更可读
    let tr = TAIHU_V4_THROUGH ? (TAIHU_V4_MONO ? 0.20 + rnd() * 0.06 : 0.20 + rnd() * 0.06)
             : (TAIHU_V4_FIX ? 0.16 + rnd() * 0.10 : 0.115 + rnd() * 0.075);
    if (holes > 1 || i > 0) tr *= 0.72;
    holeRadiusSum += tr;
    const spheres = [];
    const steps = TAIHU_V4_THROUGH ? 12 : 6; // 监工①：加密球链，喇叭扩口在孔口处解析更足
    const span = TAIHU_V4_THROUGH ? 3.0 : (TAIHU_V4_FIX ? 2.6 : 1.6);
    for (let j = 0; j <= steps; j++) {
      const t = j / steps;
      let _cx = 0, _cz = 0;
      {
        const _bs = balls.slice().sort((a, b) => a.y - b.y);
        if (_bs.length >= 2) {
          let _lo = _bs[0], _hi = _bs[_bs.length - 1];
          for (const _b of _bs) { if (_b.y <= hy) _lo = _b; if (_b.y >= hy) { _hi = _b; break; } }
          const _t = Math.abs(_hi.y - _lo.y) > 1e-6 ? (hy - _lo.y) / (_hi.y - _lo.y) : 0;
          _cx = _lo.x + (_hi.x - _lo.x) * _t;
          _cz = _lo.z + (_hi.z - _lo.z) * _t;
        }
      }
      spheres.push({
        x: dx * (t - 0.5) * span + (rnd() - 0.5) * 0.05 + _cx,
        y: hy + (rnd() - 0.5) * 0.05 + Math.sin(t * Math.PI) * (rnd() - 0.5) * 0.14,
        z: dz * (t - 0.5) * span + (rnd() - 0.5) * 0.05 + _cz,
        // 监工①：喇叭扩口——沿轴距离越大（越近孔口）半径越大，孔口外张成喇叭状
        r: tr * (0.82 + rnd() * 0.36) * (1 + 0.2 * THREE.MathUtils.smoothstep(Math.abs((t - 0.5) * span), 0.28, 0.6)),
      });
    }
    tunnels.push({ spheres, k: 0.08, hy });
  }
  const holeRadiusAvg = holes > 0 ? holeRadiusSum / holes : 0;

  // ── 窝洞（漏）：贴元球表面小球 Subtract ──
  const pockets = [];
  const pocketCount = 7 + Math.floor(rnd() * 6);
  for (let i = 0; i < pocketCount; i++) {
    const b = balls[Math.floor(rnd() * balls.length)];
    const u = rnd() * 2 - 1;
    const th = rnd() * Math.PI * 2;
    const sr = Math.sqrt(Math.max(0, 1 - u * u));
    pockets.push({
      x: b.x + sr * Math.cos(th) * b.r * 0.92,
      y: b.y + u * b.r * 0.92,
      z: b.z + sr * Math.sin(th) * b.r * 0.92,
      r: TAIHU_V4_AXIS_FIX ? 0.14 + rnd() * 0.19 // 窝洞加深加大（漏/墨边底子/去团块）
         : (TAIHU_V4_FIX ? 0.09 + rnd() * 0.13 : 0.07 + rnd() * 0.10),
    });
  }

  // ── 包围盒（SDF 早退 + 网格范围）──
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const b of balls) {
    minX = Math.min(minX, b.x - b.r); maxX = Math.max(maxX, b.x + b.r);
    minY = Math.min(minY, b.y - b.r); maxY = Math.max(maxY, b.y + b.r);
    minZ = Math.min(minZ, b.z - b.r); maxZ = Math.max(maxZ, b.z + b.r);
  }
  const pad = 0.30; // 噪声外扩 + 网格留白，保证等值面不触网格边
  minX -= pad; maxX += pad; minY -= pad; maxY += pad; minZ -= pad; maxZ += pad;

  // ── SDF 求值 ──
  const sdf = (x, y, z) => {
    const ex = Math.max(minX - x, 0, x - maxX);
    const ey = Math.max(minY - y, 0, y - maxY);
    const ez = Math.max(minZ - z, 0, z - maxZ);
    const eD = Math.sqrt(ex * ex + ey * ey + ez * ez);
    if (eD > 0.24) return eD; // 远离场：平滑融合不受影响

    // 元球平滑融合（瘦）：MONO 加大融合半径 k，使相邻球完全融为连续体表，消除水平凸棱（叠盘根因）
    let d = 1e9;
    const fuseK = TAIHU_V4_MONO ? 0.42 : 0.16;
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      const dx = x - b.x, dy = y - b.y, dz = z - b.z;
      d = sminF(d, Math.sqrt(dx * dx + dy * dy + dz * dz) - b.r, fuseK);
    }

    if (TAIHU_V4_HOLE_LAST) {
      // g17 顺序：窝洞 → 噪声 → 贯穿孔。孔最后减，孔壁不被元胞侵蚀(+)填回，真透空。
      for (let i = 0; i < pockets.length; i++) {
        const p = pockets[i];
        const dx = x - p.x, dy = y - p.y, dz = z - p.z;
        d = smaxF(d, -(Math.sqrt(dx * dx + dy * dy + dz * dz) - p.r), 0.07);
      }
      // 深皱沟壑（AXIS_FIX）：皱褶幅度加大，石面沟壑更深（去桩化）
      // 监工③：皱褶加深去元球团块感（瘦皱）；频率受网格步长限制不再加，只加大幅度
      const wrA = TAIHU_V4_AXIS_FIX ? 0.16 : 0.075;
      const wrB = TAIHU_V4_AXIS_FIX ? 0.07 : 0.032;
      d += (vnoise3(x * 3.1 + seed, y * 3.1, z * 3.1 - seed * 0.7) - 0.5) * wrA;
      d += (vnoise3(x * 7.3 - seed * 1.3, y * 7.3 + seed * 0.5, z * 7.3) - 0.5) * wrB;
      const cn = vnoise3(x * 5.7 + seed * 1.9, y * 5.7 - seed, z * 5.7 + seed * 0.6);
      if (cn > 0.56) d += (cn - 0.56) * 0.30;
      for (let i = 0; i < tunnels.length; i++) {
        const tn = tunnels[i];
        let dh = 1e9;
        for (let j = 0; j < tn.spheres.length; j++) {
          const s = tn.spheres[j];
          const dx = x - s.x, dy = y - s.y, dz = z - s.z;
          dh = sminF(dh, Math.sqrt(dx * dx + dy * dy + dz * dz) - s.r, tn.k);
        }
        d = smaxF(d, -dh, 0.10);
      }
    } else {
      // 原顺序（回滚保留）：贯穿孔 → 窝洞 → 噪声
      for (let i = 0; i < tunnels.length; i++) {
        const tn = tunnels[i];
        let dh = 1e9;
        for (let j = 0; j < tn.spheres.length; j++) {
          const s = tn.spheres[j];
          const dx = x - s.x, dy = y - s.y, dz = z - s.z;
          dh = sminF(dh, Math.sqrt(dx * dx + dy * dy + dz * dz) - s.r, tn.k);
        }
        d = smaxF(d, -dh, 0.10);
      }
      for (let i = 0; i < pockets.length; i++) {
        const p = pockets[i];
        const dx = x - p.x, dy = y - p.y, dz = z - p.z;
        d = smaxF(d, -(Math.sqrt(dx * dx + dy * dy + dz * dz) - p.r), 0.07);
      }
      d += (vnoise3(x * 3.1 + seed, y * 3.1, z * 3.1 - seed * 0.7) - 0.5) * 0.075;
      d += (vnoise3(x * 7.3 - seed * 1.3, y * 7.3 + seed * 0.5, z * 7.3) - 0.5) * 0.032;
      const cn = vnoise3(x * 5.7 + seed * 1.9, y * 5.7 - seed, z * 5.7 + seed * 0.6);
      if (cn > 0.56) d += (cn - 0.56) * 0.30;
    }
    return d;
  };

  // ── 网格求值：大石（有孔）加密以承载真透空孔，小石 28³ ──
  // TAIHU_V4_THROUGH：有孔石 40³→48³，孔径在格点上采样更足，Surface Nets 不被离散化糊死。
  const N = holes > 0 ? (TAIHU_V4_AXIS_FIX ? 56 : (TAIHU_V4_THROUGH ? 48 : 40)) : 28;
  const S = N + 1;
  const spanX = maxX - minX, spanY = maxY - minY, spanZ = maxZ - minZ;
  const maxSpan = Math.max(spanX, spanY, spanZ);
  const step = maxSpan / N;
  const ox = minX - (maxSpan - spanX) / 2;
  const oy = minY - (maxSpan - spanY) / 2;
  const oz = minZ - (maxSpan - spanZ) / 2;
  const grid = new Float32Array(S * S * S);
  for (let z = 0; z < S; z++) {
    const wz = oz + z * step;
    for (let y = 0; y < S; y++) {
      const wy = oy + y * step;
      const row = y * S + z * S * S;
      for (let x = 0; x < S; x++) grid[row + x] = sdf(ox + x * step, wy, wz);
    }
  }

  // ── 等值面提取 ──
  const { positions: gridPos, indices } = surfaceNetsExtract(grid, N);
  if (!gridPos.length || !indices.length) {
    return taihuGeometryV2(seed, { stretch, flareK, flareFrom, waist, topSoft, flatK }); // 退化兜底
  }

  const cleanIndices = _keepLargestComponent(indices, "taihuV4_seed" + seed.toFixed(1));
  if (!cleanIndices.length) {
    return taihuGeometryV2(seed, { stretch, flareK, flareFrom, waist, topSoft, flatK });
  }

  // ── 格点坐标 → 世界坐标 + 窝洞凹陷量 ──
  const vCount = gridPos.length / 3;
  const posAttr = new Float32Array(gridPos.length);
  const cav = new Float32Array(vCount);
  const rim = new Float32Array(vCount); // 监工①：孔口环带墨边量（SDF 空间判定，索引与塑形后顶点一致）
  const rimTun = new Int8Array(vCount); // g28：逐顶点记录所属隧道序号（-1=非孔壁），供孔口/孔心导出
  for (let i = 0; i < vCount; i++) {
    const wx = ox + gridPos[i * 3] * step;
    const wy = oy + gridPos[i * 3 + 1] * step;
    const wz = oz + gridPos[i * 3 + 2] * step;
    posAttr[i * 3] = wx; posAttr[i * 3 + 1] = wy; posAttr[i * 3 + 2] = wz;
    let cavAmt = 0;
    for (let pi = 0; pi < pockets.length; pi++) {
      const p = pockets[pi];
      const dx = wx - p.x, dy = wy - p.y, dz = wz - p.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < p.r * 2.4) cavAmt = Math.max(cavAmt, 1 - d / (p.r * 2.4));
    }
    cav[i] = cavAmt;
    // 监工①：墨边描口——孔壁环带（到球链距离≈球半径处）压暗，孔口描一圈墨边
    let rimAmt = 0;
    let rimTunIdx = -1;
    for (let ti = 0; ti < tunnels.length; ti++) {
      const tsp = tunnels[ti].spheres;
      for (let sj = 0; sj < tsp.length; sj++) {
        const ts = tsp[sj];
        const rdx = wx - ts.x, rdy = wy - ts.y, rdz = wz - ts.z;
        const rd = Math.sqrt(rdx * rdx + rdy * rdy + rdz * rdz);
        const band = Math.abs(rd - ts.r * 1.02);
        if (band < 0.17) {
          const amt = 1 - band / 0.17;
          if (amt > rimAmt) { rimAmt = amt; rimTunIdx = ti; }
        }
      }
    }
    rim[i] = rimAmt;
    rimTun[i] = rimTunIdx;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(posAttr, 3));
  geo.setIndex(cleanIndices);

  // ── 全局塑形：竖向拉伸（瘦）→ 落地 → 束腰 + 底部外展（生根）──
  const pos = geo.attributes.position;
  const sv = 1 + (stretch - 1) * 0.5;
  for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) * sv);
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const H = bb.max.y - bb.min.y;
  const bbMinY = bb.min.y; // 监工：记录落地前底面 Y，供孔心局部 Y 折算（网格射线自检）
  let wk = 0, wcx = 0, wcz = 0, tk = 0, tcx = 0; // g28：塑形参数外提，供孔轴/孔口映射到最终局部空间
  geo.translate(0, -bb.min.y, 0);
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getY(i) / H;
    let f = 1 - waist * 0.5 * Math.exp(-(((t - 0.45) / 0.30) ** 2));
    if (t < flareFrom) f *= 1 + (flareFrom - t) * flareK * 0.7;
    pos.setX(i, pos.getX(i) * f);
    pos.setZ(i, pos.getZ(i) * f);
  }
  // ── 加宽石体（监工：x/z 展幅归一到 1.7~2.0，瘦而不作细柱）──
  if (TAIHU_V4_FIX) {
    geo.computeBoundingBox();
    const wb = geo.boundingBox;
    const extMax = Math.max(wb.max.x - wb.min.x, wb.max.z - wb.min.z);
    if (extMax > 1e-6) {
      wk = TAIHU_V4_WIDTH / extMax;
      wcx = (wb.min.x + wb.max.x) / 2;
      wcz = (wb.min.z + wb.max.z) / 2;
      for (let i = 0; i < pos.count; i++) {
        pos.setX(i, wcx + (pos.getX(i) - wcx) * wk);
        pos.setZ(i, wcz + (pos.getZ(i) - wcz) * wk);
      }
      geo.userData.widthNorm = wk; // 供 placeStone 诊断折算孔世界直径
    }
  }
  // ── 孔轴薄片化（监工：轴向厚度≤0.6×石宽，孔道短而透光）──
  // 有孔石沿孔轴(局部+X)压缩 X 展幅到 Z 展幅的 THIN_K 倍；孔道变短，近景可透景。
  // 回滚：TAIHU_V4_THIN = false → 不进入，保持等宽石体。
  if (TAIHU_V4_THIN && holes > 0) {
    geo.computeBoundingBox();
    const tb = geo.boundingBox;
    const xExt = tb.max.x - tb.min.x;
    const zExt = tb.max.z - tb.min.z;
    if (xExt > 1e-6 && zExt > 1e-6) {
      tk = Math.min(1, (TAIHU_V4_THIN_K * zExt) / xExt);
      tcx = (tb.min.x + tb.max.x) / 2;
      for (let i = 0; i < pos.count; i++) {
        pos.setX(i, tcx + (pos.getX(i) - tcx) * tk);
      }
      geo.userData.thinK = tk;
    }
  }
  geo.computeVertexNormals();

  // ── g28 孔轴/孔口导出（监工：孔心须由实际隧道轴线/孔口顶点世界坐标导出，禁 holeYFrac×stoneH）──
  // 把 SDF 空间隧道轴线两端经"同一套塑形变换"映射到最终局部空间，再用孔壁顶点(rimTun/rim)投影到轴线，
  // 求轴向范围 → 孔口中心/孔心/真透空半径。产出 userData.holeG28 供 placeStone 与相机射线诊断使用。
  if (holes > 0) {
    const mapLocal = (x, y, z) => {
      const yy = y * sv - bbMinY;
      const t = yy / H;
      let f = 1 - waist * 0.5 * Math.exp(-(((t - 0.45) / 0.30) ** 2));
      if (t < flareFrom) f *= 1 + (flareFrom - t) * flareK * 0.7;
      let xx = x * f, zz = z * f;
      if (TAIHU_V4_FIX && wk > 0) { xx = wcx + (xx - wcx) * wk; zz = wcz + (zz - wcz) * wk; }
      if (TAIHU_V4_THIN && tk > 0) { xx = tcx + (xx - tcx) * tk; }
      return { x: xx, y: yy, z: zz };
    };
    const posH = geo.attributes.position;
    const holeG28 = [];
    for (let ti = 0; ti < tunnels.length; ti++) {
      const tn = tunnels[ti];
      const s0 = tn.spheres[0], sN = tn.spheres[tn.spheres.length - 1];
      const a0 = mapLocal(s0.x, s0.y, s0.z);
      const a1 = mapLocal(sN.x, sN.y, sN.z);
      let adx = a1.x - a0.x, ady = a1.y - a0.y, adz = a1.z - a0.z;
      const al = Math.sqrt(adx * adx + ady * ady + adz * adz) || 1;
      adx /= al; ady /= al; adz /= al;
      let pMin = Infinity, pMax = -Infinity, maxPerp = 0;
      for (let i = 0; i < posH.count; i++) {
        if (rimTun[i] !== ti || rim[i] < 0.2) continue;
        const vx = posH.getX(i) - a0.x, vy = posH.getY(i) - a0.y, vz = posH.getZ(i) - a0.z;
        const proj = vx * adx + vy * ady + vz * adz;
        const px = vx - adx * proj, py = vy - ady * proj, pz = vz - adz * proj;
        const perp = Math.sqrt(px * px + py * py + pz * pz);
        if (proj < pMin) pMin = proj;
        if (proj > pMax) pMax = proj;
        if (perp > maxPerp) maxPerp = perp;
      }
      if (pMin === Infinity) continue;
      const mouthA = { x: a0.x + adx * pMin, y: a0.y + ady * pMin, z: a0.z + adz * pMin };
      const mouthB = { x: a0.x + adx * pMax, y: a0.y + ady * pMax, z: a0.z + adz * pMax };
      const ctr = { x: (mouthA.x + mouthB.x) / 2, y: (mouthA.y + mouthB.y) / 2, z: (mouthA.z + mouthB.z) / 2 };
      // ── 监工g29：真透空净半径（TAIHU_G29_HOLE_FIX 开关，回滚=false 还原 maxPerp）──
      // 根因：maxPerp 取孔口环带顶点的最大三维垂距，把环带外石面顶点与竖向偏移计入 → 直径虚高。
      // 现过孔心 ctr、在垂直孔轴平面发 16 向扇形射线，取最近命中距离最小值 = 瓶颈净半径（局部，未乘缩放）。
      let openR;
      if (TAIHU_G29_HOLE_FIX) {
        let p1x = -adz, p1y = 0, p1z = adx; // 孔轴 × up(0,1,0)：水平净空方向
        let p1l = Math.sqrt(p1x * p1x + p1y * p1y + p1z * p1z);
        if (p1l < 1e-6) { p1x = 1; p1y = 0; p1z = 0; p1l = 1; }
        p1x /= p1l; p1y /= p1l; p1z /= p1l;
        let p2x = p1y * adz - p1z * ady, p2y = p1z * adx - p1x * adz, p2z = p1x * ady - p1y * adx;
        const p2l = Math.sqrt(p2x * p2x + p2y * p2y + p2z * p2z) || 1;
        p2x /= p2l; p2y /= p2l; p2z /= p2l;
        openR = Infinity;
        for (let fi = 0; fi < 16; fi++) {
          const th = (fi / 16) * Math.PI * 2;
          const ct = Math.cos(th), st = Math.sin(th);
          const t = meshRayNearest(geo, ctr.x, ctr.y, ctr.z,
            p1x * ct + p2x * st, p1y * ct + p2y * st, p1z * ct + p2z * st);
          if (t < openR) openR = t;
        }
        if (!isFinite(openR)) openR = 0;
      } else {
        openR = maxPerp;
      }
      holeG28.push({
        center: ctr,
        dir: { x: adx, y: ady, z: adz },
        mouthA, mouthB, openR: openR,
      });
    }
    geo.userData.holeG28 = holeG28;
    // ── g41 enclosed 校验（监工：孔心须在石体内，perp射线全有限且openR<=0.30*局部石宽）──
    {
      const mapLocalE = (x, y, z) => {
        const yy = y * sv - bbMinY;
        const t = yy / H;
        let f = 1 - waist * 0.5 * Math.exp(-(((t - 0.45) / 0.30) ** 2));
        if (t < flareFrom) f *= 1 + (flareFrom - t) * flareK * 0.7;
        let xx = x * f, zz = z * f;
        if (TAIHU_V4_FIX && wk > 0) { xx = wcx + (xx - wcx) * wk; zz = wcz + (zz - wcz) * wk; }
        if (TAIHU_V4_THIN && tk > 0) { xx = tcx + (xx - tcx) * tk; }
        return { x: xx, y: yy, z: zz };
      };
      geo.computeBoundingBox();
      const ebb = geo.boundingBox;
      const localW = Math.max(ebb.max.x - ebb.min.x, ebb.max.z - ebb.min.z);
      for (const h of holeG28) {
        const tnE = tunnels[holeG28.indexOf(h)];
        const midBall = tnE.spheres[Math.floor(tnE.spheres.length / 2)];
        let ballsD = 1e9;
        for (let bi = 0; bi < balls.length; bi++) {
          const b = balls[bi];
          const bx = midBall.x - b.x, byy = midBall.y - b.y, bz = midBall.z - b.z;
          ballsD = sminF(ballsD, Math.sqrt(bx * bx + byy * byy + bz * bz) - b.r, TAIHU_V4_MONO ? 0.42 : 0.16);
        }
        const trE = tnE.spheres.reduce((a, s) => a + s.r, 0) / tnE.spheres.length;
        const sdfVal = ballsD;
        let p1x = -h.dir.z, p1y = 0, p1z = h.dir.x;
        let p1l = Math.sqrt(p1x * p1x + p1y * p1y + p1z * p1z);
        if (p1l < 1e-6) { p1x = 1; p1y = 0; p1z = 0; p1l = 1; }
        p1x /= p1l; p1y /= p1l; p1z /= p1l;
        let p2x = p1y * h.dir.z - p1z * h.dir.y, p2y = p1z * h.dir.x - p1x * h.dir.z, p2z = p1x * h.dir.y - p1y * h.dir.x;
        const p2l = Math.sqrt(p2x * p2x + p2y * p2y + p2z * p2z) || 1;
        p2x /= p2l; p2y /= p2l; p2z /= p2l;
        let allFinite = true, minOpenR = Infinity, failN = 0, firstFailDeg = -1;
        for (let fi = 0; fi < 16; fi++) {
          const th = (fi / 16) * Math.PI * 2;
          const ct = Math.cos(th), st = Math.sin(th);
          const t = meshRayNearest(geo, h.center.x, h.center.y, h.center.z, p1x * ct + p2x * st, p1y * ct + p2y * st, p1z * ct + p2z * st);
          if (!isFinite(t)) { failN++; if (firstFailDeg < 0) firstFailDeg = fi * 22.5; allFinite = false; }
          else if (t < minOpenR) minOpenR = t;
        }
        const maxOpenR = 0.30 * localW;
        h.enclosed = ballsD < -(trE * 0.8) && allFinite && minOpenR <= maxOpenR;
        h.wallThick = Math.max(0, -ballsD - trE);
        console.log("[enclosedG42] seed=" + seed.toFixed(1) + " hole#" + holeG28.indexOf(h) + " ballsSDF=" + ballsD.toFixed(3) + " trE=" + trE.toFixed(3) + " 阈值=" + (-(trE * 0.8)).toFixed(3) + " allFinite=" + allFinite + " failN=" + failN + " firstFailDeg=" + firstFailDeg.toFixed(1) + " minOpenR=" + minOpenR.toFixed(3) + " maxOpenR=" + maxOpenR.toFixed(3) + " enclosed=" + (h.enclosed ? "是" : "否"));
      }
    }
  }

  // ── UV：box 投影（按主导法线轴选投影面）+ 世界尺度平铺 ──
  // V4 由 Surface Nets 生成，原本只有 position/color/normal、缺 uv → rockMat 的 map 采样成黑。
  // 逐顶点补 uv：取主导法线轴对应投影面，坐标乘 ROCK_UV_SCALE，配合贴图 RepeatWrapping 平铺出斧劈皴笔触。
  {
    const norA = geo.attributes.normal;
    const uvArr = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const nx = norA.getX(i), ny = norA.getY(i), nz = norA.getZ(i);
      const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
      const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
      let u, v;
      if (ax >= ay && ax >= az) { u = pz; v = py; }  // ±X 面投 ZY
      else if (ay >= az)        { u = px; v = pz; }  // ±Y 面投 XZ
      else                      { u = px; v = py; }  // ±Z 面投 XY
      uvArr[i * 2] = u * ROCK_UV_SCALE;
      uvArr[i * 2 + 1] = v * ROCK_UV_SCALE;
    }
    geo.setAttribute("uv", new THREE.BufferAttribute(uvArr, 2));
  }

  // ── 基础灰阶顶点色 + 皱褶明暗 + 窝洞压暗（切面墨边底子）──
  const colors = new Float32Array(pos.count * 3);
  const mottle = new Float32Array(pos.count);
  const base = new THREE.Color(0x9d968a);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    const nz = vnoise2(px * 2.9 + seed, pz * 2.9) * 0.55
            + vnoise2(py * 3.7 - seed, (px + pz) * 1.9) * 0.45;
    const k = THREE.MathUtils.clamp(0.84 + nz * 0.3, 0.8, 1.14);
    mottle[i] = k * (1 - cav[i] * 0.72) * (1 - rim[i] * TAIHU_RIM_INK); // 窝洞+孔口环带压暗 → 切面墨边/墨描孔口（g27 墨边加强）
    c.copy(base).multiplyScalar(mottle[i]);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.userData.mottle = mottle;
  geo.userData.cavity = cav;
  geo.userData.height = H;
  geo.userData.taihuV4 = true;
  // 孔轴定向数据（AXIS_FIX）：扇形中心朝局部 +X；placeStone 据此把孔轴转向溪心
  if (TAIHU_V4_AXIS_FIX && holes > 0) {
    geo.userData.holeAxisLocal = { x: 1, z: 0 };
    geo.userData.holeRadiusAvg = holeRadiusAvg;
    geo.userData.holeSpread = holes > 1 ? 0.6 * (holes - 1) : 0;
    // 监工：各孔中心占石高比（供 placeStone 折算孔口世界Y）
    geo.userData.holeYFracs = tunnels.map((tn) => (tn.hy - bMinY) / Math.max(bMaxY - bMinY, 1e-6));
  }

  // ── 网格射线自检（监工：SDF 数值全过却看不见孔 → 对渲染网格本身自检，非 SDF 采样）──
  // 沿各孔隧道轴过孔心发射射线，统计渲染网格三角形命中数：
  // 0 = 真透空（孔内见孔后背景）；2 = 孔口被 SurfaceNets 封口；>2 = 部分封堵/被遮挡。
  if (TAIHU_MESH_RAY && holes > 0) {
    const meshHits = [];
    for (let ti = 0; ti < tunnels.length; ti++) {
      const tn = tunnels[ti];
      const hyLocal = tn.hy * sv - bbMinY;
      const s0 = tn.spheres[0], sN = tn.spheres[tn.spheres.length - 1];
      let ndx = sN.x - s0.x, ndz = sN.z - s0.z;
      const nl = Math.sqrt(ndx * ndx + ndz * ndz) || 1;
      ndx /= nl; ndz /= nl;
      meshHits.push(meshRayHits(geo, -ndx * 6, hyLocal, -ndz * 6, ndx, 0, ndz));
    }
    geo.userData.meshHoleHits = meshHits;
  }

  // ── 数值自检（监工g17）：包围盒高宽比 + 隧道轴线 SDF 空采样比例 ──
  {
    geo.computeBoundingBox();
    const dbb = geo.boundingBox;
    const dW = Math.max(dbb.max.x - dbb.min.x, dbb.max.z - dbb.min.z);
    const dH = dbb.max.y - dbb.min.y;
    const tDiag = [];
    for (let ti = 0; ti < tunnels.length; ti++) {
      const tn = tunnels[ti];
      const s0 = tn.spheres[0], sN = tn.spheres[tn.spheres.length - 1];
      let empty = 0, tot = 0;
      const NS = 48;
      for (let j = 0; j <= NS; j++) {
        const t = j / NS;
        const px = s0.x + (sN.x - s0.x) * t;
        const py = s0.y + (sN.y - s0.y) * t;
        const pz = s0.z + (sN.z - s0.z) * t;
        if (px * px + pz * pz > 0.5625) continue; // 只统计石体水平半径 0.75 内的轴线段
        tot++;
        if (sdf(px, py, pz) > 0) empty++;
      }
      tDiag.push(tot > 0 ? empty / tot : 1);
    }
    // ── 监工：沿孔轴射线穿石命中数（SDF 符号变化次数，0=真透空）+ 轴向厚度（X 展幅）──
    const tCross = [];
    for (let ti = 0; ti < tunnels.length; ti++) {
      const tn = tunnels[ti];
      const s0 = tn.spheres[0], sN = tn.spheres[tn.spheres.length - 1];
      let cross = 0, prev = 0;
      const NR = 96;
      for (let j = 0; j <= NR; j++) {
        const t = j / NR;
        const px = s0.x + (sN.x - s0.x) * t;
        const py = s0.y + (sN.y - s0.y) * t;
        const pz = s0.z + (sN.z - s0.z) * t;
        if (px * px + pz * pz > 0.5625) continue;
        const sg = sdf(px, py, pz) < 0 ? -1 : 1;
        if (prev !== 0 && sg !== prev) cross++;
        prev = sg;
      }
      tCross.push(cross);
    }
    const axThick = dbb.max.x - dbb.min.x;
    const axRatio = axThick / Math.max(dbb.max.z - dbb.min.z, 1e-6);
    geo.userData.diag = { bboxH: dH, bboxW: dW, aspect: dH / Math.max(dW, 1e-6), tunnelEmpty: tDiag, tunnelCross: tCross, axialThick: axThick, axialRatio: axRatio };
    if (holes > 0) {
      console.log("[taihuThin] 轴向厚度=" + axThick.toFixed(2) + " 厚/宽=" + axRatio.toFixed(2) + " 穿石命中=[" + tCross.join(",") + "] 孔位Y占比=[" + tunnels.map((tn) => ((tn.hy - bMinY) / Math.max(bMaxY - bMinY, 1e-6)).toFixed(2)).join(",") + "]");
    }
    if (holes > 0) {
      console.log(`[taihuV4] seed=${seed.toFixed(1)} holes=${holes} bbox H=${dH.toFixed(2)} W=${dW.toFixed(2)} H/W=${(dH / Math.max(dW, 1e-6)).toFixed(2)} 隧道空采样=[${tDiag.map((e) => (e * 100).toFixed(0) + "%").join(",")}]`);
    }
  }

  // ── 回滚开关：主孔直径后处理放大（监工：主孔直径>=0.35石高，现有孔径不足）──
  // TAIHU_V4_HOLE_ENLARGE = true  → 遍历holeG28，openR<目标时等比放大隧道球链半径并重建SDF网格；
  // TAIHU_V4_HOLE_ENLARGE = false → 回滚g38：保持原孔径（一键还原）。
  const TAIHU_V4_HOLE_ENLARGE = true;
  if (TAIHU_V4_HOLE_ENLARGE && holes > 0) {
    const hg28 = geo.userData.holeG28;
    if (hg28 && hg28.length > 0) {
      let mainHole = null;
      for (const h of hg28) { if (!h.enclosed) continue; if (!mainHole || h.openR > mainHole.openR) mainHole = h; }
      if (!mainHole) { console.log("[taihuEnclosedG41] seed=" + seed.toFixed(1) + " holes=" + holes + " 无enclosed主孔,跳过enlarge"); return geo; }
      const targetOpenR = H * 0.175; // 直径=0.35*H（监工：目标直径改0.35*H）
      if (mainHole.openR < targetOpenR && mainHole.openR > 1e-6) {
        let scaleF = Math.min(holes > 1 ? 1.15 : 1.25, targetOpenR / mainHole.openR);
        {
          const _mtn = tunnels[hg28.indexOf(mainHole)];
          const _mb = _mtn.spheres[Math.floor(_mtn.spheres.length / 2)];
          let _bd = 1e9;
          for (let _bi = 0; _bi < balls.length; _bi++) {
            const _b = balls[_bi];
            const _bx = _mb.x - _b.x, _by = _mb.y - _b.y, _bz = _mb.z - _b.z;
            _bd = sminF(_bd, Math.sqrt(_bx*_bx + _by*_by + _bz*_bz) - _b.r, TAIHU_V4_MONO ? 0.42 : 0.16);
          }
          const _trA = _mtn.spheres.reduce((a, s) => a + s.r, 0) / _mtn.spheres.length;
          for (let _sf = Math.floor(scaleF * 20) / 20; _sf >= 1.0; _sf -= 0.05) {
            if (_bd + _trA * _sf <= -0.06) { scaleF = _sf; break; }
          }
        }
        for (const tn of tunnels) {
          for (const s of tn.spheres) s.r *= scaleF;
        }
        // 重建SDF网格（复用原seed/参数，确定性）
        const N2 = holes > 0 ? (TAIHU_V4_AXIS_FIX ? 56 : (TAIHU_V4_THROUGH ? 48 : 40)) : 28;
        const S2 = N2 + 1;
        const grid2 = new Float32Array(S2 * S2 * S2);
        for (let z = 0; z < S2; z++) {
          const wz = oz + z * step;
          for (let y = 0; y < S2; y++) {
            const wy = oy + y * step;
            const row = y * S2 + z * S2 * S2;
            for (let x = 0; x < S2; x++) grid2[row + x] = sdf(ox + x * step, wy, wz);
          }
        }
        const { positions: gp2, indices: idx2 } = surfaceNetsExtract(grid2, N2);
        if (gp2.length && idx2.length) {
          const ci2 = _keepLargestComponent(idx2, "taihuV4_enlarged_seed" + seed.toFixed(1));
          if (ci2.length) {
            const vc2 = gp2.length / 3;
            const pa2 = new Float32Array(gp2.length);
            const cav2 = new Float32Array(vc2);
            const rim2 = new Float32Array(vc2);
            const rt2 = new Int8Array(vc2);
            for (let i = 0; i < vc2; i++) {
              const wx = ox + gp2[i * 3] * step;
              const wy = oy + gp2[i * 3 + 1] * step;
              const wz = oz + gp2[i * 3 + 2] * step;
              pa2[i * 3] = wx; pa2[i * 3 + 1] = wy; pa2[i * 3 + 2] = wz;
              let ca = 0;
              for (let pi = 0; pi < pockets.length; pi++) {
                const p = pockets[pi];
                const dx = wx - p.x, dy = wy - p.y, dz = wz - p.z;
                const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
                if (d < p.r * 2.4) ca = Math.max(ca, 1 - d / (p.r * 2.4));
              }
              cav2[i] = ca;
              let ra = 0, rti = -1;
              for (let ti = 0; ti < tunnels.length; ti++) {
                const tsp = tunnels[ti].spheres;
                for (let sj = 0; sj < tsp.length; sj++) {
                  const ts = tsp[sj];
                  const rdx = wx - ts.x, rdy = wy - ts.y, rdz = wz - ts.z;
                  const rd = Math.sqrt(rdx * rdx + rdy * rdy + rdz * rdz);
                  const band = Math.abs(rd - ts.r * 1.02);
                  if (band < 0.17) { const amt = 1 - band / 0.17; if (amt > ra) { ra = amt; rti = ti; } }
                }
              }
              rim2[i] = ra; rt2[i] = rti;
            }
            const geo2 = new THREE.BufferGeometry();
            geo2.setAttribute("position", new THREE.BufferAttribute(pa2, 3));
            geo2.setIndex(ci2);
            const pos2 = geo2.attributes.position;
            for (let i = 0; i < pos2.count; i++) pos2.setY(i, pos2.getY(i) * sv);
            geo2.computeBoundingBox();
            const bb2 = geo2.boundingBox;
            const H2 = bb2.max.y - bb2.min.y;
            geo2.translate(0, -bb2.min.y, 0);
            for (let i = 0; i < pos2.count; i++) {
              const t = pos2.getY(i) / H2;
              let f = 1 - waist * 0.5 * Math.exp(-(((t - 0.45) / 0.30) ** 2));
              if (t < flareFrom) f *= 1 + (flareFrom - t) * flareK * 0.7;
              pos2.setX(i, pos2.getX(i) * f);
              pos2.setZ(i, pos2.getZ(i) * f);
            }
            if (TAIHU_V4_FIX) {
              geo2.computeBoundingBox();
              const wb2 = geo2.boundingBox;
              const extMax = Math.max(wb2.max.x - wb2.min.x, wb2.max.z - wb2.min.z);
              if (extMax > 1e-6) {
                wk = TAIHU_V4_WIDTH / extMax;
                wcx = (wb2.min.x + wb2.max.x) / 2;
                wcz = (wb2.min.z + wb2.max.z) / 2;
                for (let i = 0; i < pos2.count; i++) {
                  pos2.setX(i, wcx + (pos2.getX(i) - wcx) * wk);
                  pos2.setZ(i, wcz + (pos2.getZ(i) - wcz) * wk);
                }
              }
            }
            if (TAIHU_V4_THIN && holes > 0) {
              geo2.computeBoundingBox();
              const tb2 = geo2.boundingBox;
              const xExt = tb2.max.x - tb2.min.x;
              const zExt = tb2.max.z - tb2.min.z;
              if (xExt > 1e-6 && zExt > 1e-6) {
                tk = Math.min(1, (TAIHU_V4_THIN_K * zExt) / xExt);
                tcx = (tb2.min.x + tb2.max.x) / 2;
                for (let i = 0; i < pos2.count; i++) {
                  pos2.setX(i, tcx + (pos2.getX(i) - tcx) * tk);
                }
              }
            }
            geo2.computeVertexNormals();
            // holeG28重导出
            if (holes > 0) {
              const mapLocal = (x, y, z) => {
                const yy = y * sv - bbMinY;
                const t = yy / H;
                let f = 1 - waist * 0.5 * Math.exp(-(((t - 0.45) / 0.30) ** 2));
                if (t < flareFrom) f *= 1 + (flareFrom - t) * flareK * 0.7;
                let xx = x * f, zz = z * f;
                if (TAIHU_V4_FIX && wk > 0) { xx = wcx + (xx - wcx) * wk; zz = wcz + (zz - wcz) * wk; }
                if (TAIHU_V4_THIN && tk > 0) { xx = tcx + (xx - tcx) * tk; }
                return { x: xx, y: yy, z: zz };
              };
              const posH2 = geo2.attributes.position;
              const holeG28b = [];
              for (let ti = 0; ti < tunnels.length; ti++) {
                const tn = tunnels[ti];
                const s0 = tn.spheres[0], sN = tn.spheres[tn.spheres.length - 1];
                const a0 = mapLocal(s0.x, s0.y, s0.z);
                const a1 = mapLocal(sN.x, sN.y, sN.z);
                let adx = a1.x - a0.x, ady = a1.y - a0.y, adz = a1.z - a0.z;
                const al = Math.sqrt(adx * adx + ady * ady + adz * adz) || 1;
                adx /= al; ady /= al; adz /= al;
                let pMin = Infinity, pMax = -Infinity, maxPerp = 0;
                for (let i = 0; i < posH2.count; i++) {
                  if (rt2[i] !== ti || rim2[i] < 0.2) continue;
                  const vx = posH2.getX(i) - a0.x, vy = posH2.getY(i) - a0.y, vz = posH2.getZ(i) - a0.z;
                  const proj = vx * adx + vy * ady + vz * adz;
                  const px = vx - adx * proj, py = vy - ady * proj, pz = vz - adz * proj;
                  const perp = Math.sqrt(px * px + py * py + pz * pz);
                  if (proj < pMin) pMin = proj;
                  if (proj > pMax) pMax = proj;
                  if (perp > maxPerp) maxPerp = perp;
                }
                if (pMin === Infinity) continue;
                const mouthA = { x: a0.x + adx * pMin, y: a0.y + ady * pMin, z: a0.z + adz * pMin };
                const mouthB = { x: a0.x + adx * pMax, y: a0.y + ady * pMax, z: a0.z + adz * pMax };
                const ctr = { x: (mouthA.x + mouthB.x) / 2, y: (mouthA.y + mouthB.y) / 2, z: (mouthA.z + mouthB.z) / 2 };
                let openR;
                if (TAIHU_G29_HOLE_FIX) {
                  let p1x = -adz, p1y = 0, p1z = adx;
                  let p1l = Math.sqrt(p1x * p1x + p1y * p1y + p1z * p1z);
                  if (p1l < 1e-6) { p1x = 1; p1y = 0; p1z = 0; p1l = 1; }
                  p1x /= p1l; p1y /= p1l; p1z /= p1l;
                  let p2x = p1y * adz - p1z * ady, p2y = p1z * adx - p1x * adz, p2z = p1x * ady - p1y * adx;
                  const p2l = Math.sqrt(p2x * p2x + p2y * p2y + p2z * p2z) || 1;
                  p2x /= p2l; p2y /= p2l; p2z /= p2l;
                  openR = Infinity;
                  for (let fi = 0; fi < 16; fi++) {
                    const th = (fi / 16) * Math.PI * 2;
                    const ct = Math.cos(th), st = Math.sin(th);
                    const t = meshRayNearest(geo2, ctr.x, ctr.y, ctr.z,
                      p1x * ct + p2x * st, p1y * ct + p2y * st, p1z * ct + p2z * st);
                    if (t < openR) openR = t;
                  }
                  if (!isFinite(openR)) openR = 0;
                } else { openR = maxPerp; }
                const origH = (geo.userData.holeG28 && geo.userData.holeG28[ti]) || null;
                holeG28b.push({ center: ctr, dir: { x: adx, y: ady, z: adz }, mouthA, mouthB, openR, enclosed: origH ? origH.enclosed : false, wallThick: origH ? origH.wallThick : 0 });
              }
              geo2.userData.holeG28 = holeG28b;
            }
            // UV
            {
              const norA2 = geo2.attributes.normal;
              const uvArr2 = new Float32Array(pos2.count * 2);
              for (let i = 0; i < pos2.count; i++) {
                const nx = norA2.getX(i), ny = norA2.getY(i), nz = norA2.getZ(i);
                const px = pos2.getX(i), py = pos2.getY(i), pz = pos2.getZ(i);
                const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
                let u, v;
                if (ax >= ay && ax >= az) { u = pz; v = py; }
                else if (ay >= az)        { u = px; v = pz; }
                else                      { u = px; v = py; }
                uvArr2[i * 2] = u * ROCK_UV_SCALE;
                uvArr2[i * 2 + 1] = v * ROCK_UV_SCALE;
              }
              geo2.setAttribute("uv", new THREE.BufferAttribute(uvArr2, 2));
            }
            // 顶点色
            const colors2 = new Float32Array(pos2.count * 3);
            const mottle2 = new Float32Array(pos2.count);
            const baseC = new THREE.Color(0x9d968a);
            const cTmp = new THREE.Color();
            for (let i = 0; i < pos2.count; i++) {
              const px = pos2.getX(i), py = pos2.getY(i), pz = pos2.getZ(i);
              const nz = vnoise2(px * 2.9 + seed, pz * 2.9) * 0.55
                      + vnoise2(py * 3.7 - seed, (px + pz) * 1.9) * 0.45;
              const k = THREE.MathUtils.clamp(0.84 + nz * 0.3, 0.8, 1.14);
              mottle2[i] = k * (1 - cav2[i] * 0.72) * (1 - rim2[i] * TAIHU_RIM_INK);
              cTmp.copy(baseC).multiplyScalar(mottle2[i]);
              colors2[i * 3] = cTmp.r; colors2[i * 3 + 1] = cTmp.g; colors2[i * 3 + 2] = cTmp.b;
            }
            geo2.setAttribute("color", new THREE.BufferAttribute(colors2, 3));
            geo2.userData.mottle = mottle2;
            geo2.userData.cavity = cav2;
            geo2.userData.height = H2;
            geo2.userData.taihuV4 = true;
            if (TAIHU_V4_AXIS_FIX && holes > 0) {
              geo2.userData.holeAxisLocal = { x: 1, z: 0 };
              geo2.userData.holeRadiusAvg = holeRadiusAvg * scaleF;
              geo2.userData.holeSpread = holes > 1 ? 0.6 * (holes - 1) : 0;
              geo2.userData.holeYFracs = tunnels.map((tn) => (tn.hy - bMinY) / Math.max(bMaxY - bMinY, 1e-6));
            }
            if (TAIHU_MESH_RAY && holes > 0) {
              const meshHits2 = [];
              for (let ti = 0; ti < tunnels.length; ti++) {
                const tn = tunnels[ti];
                const hyLocal = tn.hy * sv - bbMinY;
                const s0 = tn.spheres[0], sN = tn.spheres[tn.spheres.length - 1];
                let ndx = sN.x - s0.x, ndz = sN.z - s0.z;
                const nl = Math.sqrt(ndx * ndx + ndz * ndz) || 1;
                ndx /= nl; ndz /= nl;
                meshHits2.push(meshRayHits(geo2, -ndx * 6, hyLocal, -ndz * 6, ndx, 0, ndz));
              }
              geo2.userData.meshHoleHits = meshHits2;
            }
            geo2.computeBoundingBox();
            const dbb2 = geo2.boundingBox;
            const dW2 = Math.max(dbb2.max.x - dbb2.min.x, dbb2.max.z - dbb2.min.z);
            const dH2 = dbb2.max.y - dbb2.min.y;
            geo2.userData.diag = { bboxH: dH2, bboxW: dW2, aspect: dH2 / Math.max(dW2, 1e-6), tunnelEmpty: (geo.userData.diag && geo.userData.diag.tunnelEmpty) || [], tunnelCross: (geo.userData.diag && geo.userData.diag.tunnelCross) || [], axialThick: dbb2.max.x - dbb2.min.x, axialRatio: (dbb2.max.x - dbb2.min.x) / Math.max(dbb2.max.z - dbb2.min.z, 1e-6) }; // 监工链外修复g39: tDiag/tCross在裸块作用域内,块外引用ReferenceError致装裱失败
            if (geo2.userData.widthNorm === undefined) geo2.userData.widthNorm = wk;
            if (geo2.userData.thinK === undefined) geo2.userData.thinK = tk;
            {
              const hgE = geo2.userData.holeG28;
              if (hgE && hgE.length > 0) {
                let mH = null;
                for (const h of hgE) { if (!h.enclosed) continue; if (!mH || h.openR > mH.openR) mH = h; }
                const ti2 = mH ? hgE.indexOf(mH) : -1;
                const tn2 = ti2 >= 0 ? tunnels[ti2] : null;
                const trAvg = tn2 ? tn2.spheres.reduce((a, s) => a + s.r, 0) / tn2.spheres.length : 0;
                const hyFrac = tn2 ? (tn2.hy - bMinY) / Math.max(bMaxY - bMinY, 1e-6) : 0;
                geo2.computeBoundingBox();
                const ebb2 = geo2.boundingBox;
                const lW2 = Math.max(ebb2.max.x - ebb2.min.x, ebb2.max.z - ebb2.min.z);
                if (mH) {
                  const s0e2 = tn2.spheres[0];
                  const cSDF2 = (() => {
                    const yy = s0e2.y * sv - bbMinY;
                    const t = yy / H;
                    let f = 1 - waist * 0.5 * Math.exp(-(((t - 0.45) / 0.30) ** 2));
                    if (t < flareFrom) f *= 1 + (flareFrom - t) * flareK * 0.7;
                    let xx = s0e2.x * f, zz = s0e2.z * f;
                    if (TAIHU_V4_FIX && wk > 0) { xx = wcx + (xx - wcx) * wk; zz = wcz + (zz - wcz) * wk; }
                    if (TAIHU_V4_THIN && tk > 0) { xx = tcx + (xx - tcx) * tk; }
                    return { x: xx, y: yy, z: zz };
                  })();
                  const sdfV2 = sdf(cSDF2.x, cSDF2.y, cSDF2.z);
                  let p1x2 = -mH.dir.z, p1y2 = 0, p1z2 = mH.dir.x;
                  let p1l2 = Math.sqrt(p1x2 * p1x2 + p1y2 * p1y2 + p1z2 * p1z2);
                  if (p1l2 < 1e-6) { p1x2 = 1; p1y2 = 0; p1z2 = 0; p1l2 = 1; }
                  p1x2 /= p1l2; p1y2 /= p1l2; p1z2 /= p1l2;
                  let p2x2 = p1y2 * mH.dir.z - p1z2 * mH.dir.y, p2y2 = p1z2 * mH.dir.x - p1x2 * mH.dir.z, p2z2 = p1x2 * mH.dir.y - p1y2 * mH.dir.x;
                  const p2l2 = Math.sqrt(p2x2 * p2x2 + p2y2 * p2y2 + p2z2 * p2z2) || 1;
                  p2x2 /= p2l2; p2y2 /= p2l2; p2z2 /= p2l2;
                  let allF2 = true, minOR2 = Infinity;
                  for (let fi = 0; fi < 16; fi++) {
                    const th = (fi / 16) * Math.PI * 2;
                    const ct = Math.cos(th), st = Math.sin(th);
                    const t = meshRayNearest(geo2, mH.center.x, mH.center.y, mH.center.z, p1x2 * ct + p2x2 * st, p1y2 * ct + p2y2 * st, p1z2 * ct + p2z2 * st);
                    if (!isFinite(t)) { allF2 = false; break; }
                    if (t < minOR2) minOR2 = t;
                  }
                  const maxOR2 = 0.30 * lW2;
                  const midB2 = tn2.spheres[Math.floor(tn2.spheres.length / 2)];
                  let bD2 = 1e9;
                  for (let bi2 = 0; bi2 < balls.length; bi2++) {
                    const b2 = balls[bi2];
                    const bx2 = midB2.x - b2.x, by2 = midB2.y - b2.y, bz2 = midB2.z - b2.z;
                    bD2 = sminF(bD2, Math.sqrt(bx2 * bx2 + by2 * by2 + bz2 * bz2) - b2.r, TAIHU_V4_MONO ? 0.42 : 0.16);
                  }
                  const wallOK = bD2 + trAvg <= -0.05;
                  const openOK = minOR2 <= 0.45 * lW2;
                  mH.enclosed = allF2 && wallOK && openOK;
                  mH.wallThick = Math.max(0, -bD2 - trAvg);
                  const holeW = mH.openR * 2;
                  const bridgeWall = Math.max(0, H2 - (mH.center.y + mH.openR));
                  console.log("[taihuEnclosedG41] seed=" + seed.toFixed(1) + " holes=" + holes + " scaleF=" + scaleF.toFixed(2) + " tr=" + trAvg.toFixed(3) + " hy占比=" + hyFrac.toFixed(2) + " 孔心(" + mH.center.x.toFixed(2) + "," + mH.center.y.toFixed(2) + "," + mH.center.z.toFixed(2) + ") ballsD+trAvg=" + (bD2 + trAvg).toFixed(3) + "(<=-0.05) minOpenR=" + minOR2.toFixed(3) + "(<=" + (0.45 * lW2).toFixed(3) + ") allFinite=" + allF2 + " enclosed=" + (mH.enclosed ? "是" : "否") + " 孔宽/石宽=" + (holeW / Math.max(lW2, 1e-6)).toFixed(3) + " 桥壁/石高=" + (bridgeWall / Math.max(H2, 1e-6)).toFixed(3) + " 孔宽=" + holeW.toFixed(3) + " 石宽=" + lW2.toFixed(3) + " 桥壁=" + bridgeWall.toFixed(3) + " 石高=" + H2.toFixed(3));
                  if (!mH.enclosed) { console.log("[taihuEnclosedG41] 放大后enclosed复检不通过,回退原geo"); return geo; }
                } else {
                  console.log("[taihuEnclosedG41] seed=" + seed.toFixed(1) + " holes=" + holes + " 放大后无enclosed主孔");
                }
              }
            }
            console.log("[taihuV4_enlarge] seed=" + seed.toFixed(1) + " scaleF=" + scaleF.toFixed(2) + " openR_before=" + mainHole.openR.toFixed(3) + " targetOpenR=" + targetOpenR.toFixed(3));
            return geo2;
          }
        }
      }
    }
  }

  return geo;
}

// ── 地面材质：湿度分带 + 干雪晶光（回滚开关）──
// GROUND_WET_SHADER = true  → 顶点 attribute aWet 驱动 roughness/暗部，干雪区叠加视角相关晶光闪点
// GROUND_WET_SHADER = false → 完全回到原始行为：全场常量 roughness 0.95、二值湿土顶点色、无闪点、无注入
const GROUND_WET_SHADER = true;
const GROUND_ROUGH_DRY = 0.92;    // 干雪：冰晶集合体，仍是哑光粉墙级
const GROUND_ROUGH_WET = 0.38;    // 涧边湿土：含水，粗糙度掉到镜面级
const GROUND_WET_DARK = 0.66;     // 湿土反照率压暗（略偏冷）
const GROUND_SPARKLE_SCALE = 9.0;     // 晶粒划格密度（1/世界单位），格边长 ≈ 0.11
const GROUND_SPARKLE_POW = 48.0;      // 高光锐度（诊断卡建议 180；在 0.11 单位格距下 180 的立体角太窄，闪点会稀到不可见，故降到 48 并用阈值化保持"离散闪点"而非整片提亮）
const GROUND_SPARKLE_DENSITY = 0.52;  // 晶粒出现率（step 阈值，越大越稀）
const GROUND_SPARKLE_CAP = 0.5;       // 单像素附加辐射上限（控噪；雪面线性亮度已近 0.9，0.15 经 tonemap 后几乎不可见）
const GROUND_SPARKLE_FAR = 60.0;      // 闪点距离淡出终点（远处格子小于一个像素 → 淡出抗闪）

// ── 回滚开关：涧岸四段式色彩过渡（environment-5）──
// true  → 水线泡沫白 → 湿石深 → 浸润带斑驳（湿土+苔绿）→ 干雪 四段连续过渡；
//         地面网格加密至 300² 以承载 ~0.35m 级泡沫线；新增 aFoam 属性，地面 shader 在泡沫带跳过湿区压暗。
// false → 完全回到上一代行为：150² 网格 + 连续湿度 lerp 湿土色（GROUND_WET_SHADER 分支原状）。
const GROUND_SHORE_BANDS = true;
const GROUND_SEG = GROUND_SHORE_BANDS ? 300 : 150;

// ── 回滚开关：屏风式远山层叠（g1 合并进 g9；诊断 environment-1）──
// FAR_RIDGES = true  → 在地台（RADIUS 58）之外补 3 圈竖向山脊幕布（62 / 86 / 112m），
//                      由近及远色调由深到淡，撑起"近景水口—中景坡岸—远景淡山"的空气透视。
// FAR_RIDGES = false → 一圈都不构建，画面与 g9 逐像素一致；运行时亦可 this.farRidges.visible = false。
const FAR_RIDGES = true;
// 圈层参数：r 半径 / segs 环向分段 / base 山脊基准高 / amp 脊线起伏 / seed 噪声种子 / tone 圈层色调
// ── 回滚开关：远山 V2（监工：三层全部山峦起伏、不许平直顶边、层间错峰）──
// FAR_RIDGE_V2 = true  → 脊线改多频叠加（低/中/高/细脊）+ 加大峰谷幅度 + ring.phase 层间错峰；
// FAR_RIDGE_V2 = false → 原 g11 三层噪声脊线，一键回滚。
const FAR_RIDGE_V2 = true;
// ── 回滚开关：远山 V3（监工：远山起伏要好看）──
// FAR_RIDGE_V3 = true  → 脊线改「山势包络 × 峰体」：低频大势定主峰/丘陵之位，脊化倍频 + 素噪声合成山体，
//                       再做幂次拉伸 → 峰顶收尖、谷底圆钝、峰高参差，无等高平台、无 V 形缺口；
// FAR_RIDGE_V3 = false → 退回 V2（1-|2·prof-1| 三角齿脊线，峰顶一律等高）。
const FAR_RIDGE_V3 = true;
const FAR_RIDGE_RINGS = [
  { r: 62, segs: 168, base: 8.0, amp: 5.0, seed: 3.1, tone: 0x74868f, phase: 0.0 },
  { r: 86, segs: 184, base: 14.0, amp: 9.0, seed: 11.7, tone: 0x9aabb1, phase: 2.3 },
  { r: 112, segs: 200, base: 22.0, amp: 14.0, seed: 27.3, tone: 0xc2c9c6, phase: 5.1 },
];

/** 远山 V3 脊线高程（单位圆上一点 (nx, nz) ∈ S¹，环向周期、首尾无缝）。
 *  · 山体 raw：两阶脊化噪声（1-|2n-1|，1 为脊、0 为谷）给尖峰与垭口，素噪声给山肩「肉」，细频只做点睛；
 *  · 幂次拉伸 e = raw^k：拉开峰谷，谷底变圆钝而不是三角形的尖底；
 *  · 山势包络 env（极低频）：同一层里主峰与丘陵各有其位，峰高不再齐平；
 *  · ring.phase 层间错峰，三层主峰互不对位。 */
function farRidgeHeightV3(ring, nx, nz) {
  const s = ring.seed, p = ring.phase;
  const rid = (x, y) => 1 - Math.abs(vnoise2(x, y) * 2 - 1); // 0 谷 … 1 脊
  const r1 = rid(nx * 2.1 + s * 1.3 + p, nz * 2.1 - s * 0.7 + p * 0.4);
  const r2 = rid(nx * 4.6 - s * 0.9 + p * 1.7, nz * 4.6 + s * 1.1 - p * 0.6);
  const body = vnoise2(nx * 2.8 + s * 0.5 - p, nz * 2.8 + s * 0.9 + p * 0.5);
  const fine = vnoise2(nx * 11.0 + s * 2.1 - p * 0.8, nz * 11.0 - s * 0.5 + p);
  const raw = r1 * 0.30 + r2 * 0.20 + body * 0.42 + fine * 0.08;
  const e = Math.pow(raw, 1.55);
  const env = vnoise2(nx * 1.3 + s * 0.6 - p, nz * 1.3 + s * 0.4 + p * 0.3);
  const u = e * (0.45 + 0.80 * env) + env * 0.05;
  return ring.base * 0.26 + ring.amp * 1.45 * u;
}

// ── 涧水材质：方向性天光反射 + 涧底深度分层（回滚开关）──
// WATER_SKY_REFLECT = true  → uSkyTop/uSkyBottom 双色天穹，按 reflect(-V,N).y 插值，随昼夜/雪云联动
//                         false → 两色恒等于原始 uSkyRef，画面与改动前完全一致
// WATER_BED_DEPTH   = true  → 256² 涧底高程 DataTexture（与 groundHeight 同源），depth = 水面 - 涧底，
//                             浅滩透底见卵石、深槽滤红端泛青碧
//                         false → shader 内 uUseBed = 0 短路，退回原始 bank 横剖面近似
// WATER_SORT_ORDER  = true  → 水面 renderOrder 5、石上雪壳 6，规避透明排序穿帮；false → 原始 2 / 0
const WATER_SKY_REFLECT = true;
const WATER_BED_DEPTH = true;
const WATER_SORT_ORDER = true;
const BED_TEX_SIZE = 256;   // 涧底高程图边长
const BED_H_MIN = -4.0;     // 高程编码下限
const BED_H_SPAN = 8.0;     // 编码量程（覆盖 [-4,4]；16bit 定点 → 分辨率 1.2e-4）

// ── 回滚开关：水面顶点位移（environment-7）──
// WATER_WAVE_DISPLACE = true  → vertexShader 用 3 组方向正弦（Gerstner 简化）真实抬升水面，
//                               解析偏导求法线取代常量法线；fragment 追加岸线泡沫带与急流白帽；
//                               ribbon 横向加密为 M 列，uv.v 改为累计弧长 / WATER_UV_METERS。
// WATER_WAVE_DISPLACE = false → uWaveAmp = 0：位移、波形法线、白帽、岸带泡沫全部归零，
//                               画面与"平面水 + 仅 UV 滚动"的基线逐像素一致。
// 运行时回滚（无需改代码）：env.waterUniforms.uWaveAmp.value = 0;
const WATER_WAVE_DISPLACE = true;
const WATER_WAVE_GAIN = 0.7;    // 波幅总增益（窄处急浪 / 宽处近镜面的强度基准）
const WATER_FOAM_W = 0.55;      // 岸线泡沫带世界宽度（米）：窄处与宽处等宽，不随涧宽拉伸
const WATER_UV_METERS = 2.0;    // uv.v 每单位对应的弧长（米）

// ── 回滚开关：水面相位 mod 归一化（修水波纹随运行时间累积变细碎）──
// WATER_PHASE_WRAP = true  → 相位/噪声坐标做 mod 回绕：hash 输入、顶点波 sin 相位、flow 时间项
//                            均不再随 uTime 无界增长，float32 精度不退化，波长/主频恒定。
// WATER_PHASE_WRAP = false → 原始行为：uTime 无界增长进入 sin/hash（回滚，画面随时间退化）。
const WATER_PHASE_WRAP = true;
const WATER_PHASE_PERIOD = 6283.1853; // ≈1000×2π：sin 相位回绕周期（顶点波，回绕处无缝）
const WATER_NOISE_PERIOD = 256.0;     // hash/flow 回绕周期：sin 参数 ≤256×438.8≈1.1e5，精度安全
// 注：256 同时是 rip() 两档噪声（×5、×11）在 hash 空间的整周期倍数，flow 按 256 回绕主波纹无缝。

// 水面天穹配色（与 shader 内手调常量同处线性直出空间，不做 sRGB 转换）：夜 → 昼 → 昏 → 雪
const SKY_NIGHT_TOP = [0.085, 0.115, 0.185];
const SKY_NIGHT_BOT = [0.165, 0.195, 0.265];
const SKY_DAY_TOP = [0.640, 0.750, 0.850];
const SKY_DAY_BOT = [0.930, 0.880, 0.760];
const SKY_DUSK_TOP = [0.360, 0.330, 0.470];
const SKY_DUSK_BOT = [0.990, 0.590, 0.330];
const SKY_SNOW_TOP = [0.760, 0.840, 0.895];
const SKY_SNOW_BOT = [0.855, 0.895, 0.925];

// 湿度场：涧边主湿带（越近涧心越湿）× 低洼项（h 越低越湿）。0 = 干雪，1 = 饱和湿土
function _wetnessAt(q, h) {
  const band = 1 - THREE.MathUtils.smoothstep(q.d, q.halfW + 0.2, q.halfW + 3.0);
  if (band <= 0) return 0;
  const low = 1 - THREE.MathUtils.smoothstep(h, q.elev - 0.3, q.elev + 0.85);
  return THREE.MathUtils.clamp(band * (0.72 + 0.28 * low), 0, 1);
}

// 太湖石：瘦、皱、束腰 —— 多频皱褶位移 + 竖向拉伸；顶点色顶深（岩坚）底浅
// opts: stretch 竖向拉伸；flareK/flareFrom 底部外展强度与起点（小石底粗）；
//       waist 束腰内收量；topSoft/flatK 尖峰软封顶（大圆润顶，不刺天）
// 【environment-6 修订】上面注释里的"顶点色顶深底浅"已作废：那是把"岩石受风化"的逻辑套到溪石上，
//   溪涧石恰恰相反——近水段常年潮湿色深发黑附苔，顶部干燥覆雪更浅更冷。
//   本函数只出中性灰底子，湿度三段色改由 recolorByWater() 在摆放变换落定后按世界高度重算。
function taihuGeometry(seed, { stretch = 1.75, flareK = 0.35, flareFrom = 0.6, waist = 0.32, topSoft = 1.25, flatK = 0.35, holes = 0 } = {}) {
  if (INK_WASH_ROCKS) {
    // 宋画横卧磐石：宽大于高、八角折面、层状阶梯、顶面微倾、石脚外展接地
    let geo = BufferGeometryUtils.mergeVertices(new THREE.IcosahedronGeometry(1, INK_WASH_FACET_ROCKS ? 2 : 3));
    let pos = geo.attributes.position;
    const v = new THREE.Vector3();
    // 斧劈切面：5 组确定性斜切平面，法线越过阈值处向内削成陡直折面（非平滑噪声拉伸）
    const _prnd = makeRandom((Math.floor(seed * 997) + 41) >>> 0);
    const _planes = [];
    for (let pi = 0; pi < 5; pi++) {
      const pa = _prnd() * Math.PI * 2;
      const pt = (_prnd() - 0.5) * 1.1;
      _planes.push({ x: Math.cos(pa), y: pt, z: Math.sin(pa), th: 0.52 + _prnd() * 0.26, k: 0.55 + _prnd() * 0.45 });
    }
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const n = v.clone().normalize();
      const lo = vnoise2(n.x * 1.4 + seed, n.z * 1.4 - seed * 0.6) * 0.6
               + vnoise2(n.y * 1.2 - seed * 0.4, (n.x + n.z) * 0.9) * 0.4;
      const hi = vnoise2(n.x * 3.2 + seed * 1.7, n.z * 3.2 - seed) * 0.6
               + vnoise2(n.y * 3.4, (n.x - n.z) * 2.6) * 0.4;
      let r = 1 + (lo - 0.5) * 0.30 + (hi - 0.5) * 0.08;
      if (INK_WASH_FACET_ROCKS) {
        for (const pl of _planes) {
          const d = n.x * pl.x + n.y * pl.y + n.z * pl.z;
          if (d > pl.th) r *= Math.max(0.62, 1 - (d - pl.th) * pl.k * 2.4);
        }
        // 非对称斜脊：东上侧隆起成锐脊，西侧削低，杜绝对称馒头
        if (n.x > 0.45 && n.y > 0.05) r *= 1.07;
        if (n.x < -0.55) r *= 0.92;
      }
      let y = n.y * r * 0.62;
      const layer = Math.round(y / (INK_WASH_FACET_ROCKS ? 0.22 : 0.30)) * (INK_WASH_FACET_ROCKS ? 0.22 : 0.30);
      y = layer + (y - layer) * (INK_WASH_FACET_ROCKS ? 0.10 : 0.35); // 硬阶梯断台：层内几乎不插值
      if (INK_WASH_FACET_ROCKS && n.x > 0.4) y += 0.06; // 斜脊抬高一侧
      if (y > 0.42) y = 0.42 + (y - 0.42) * 0.35;
      if (y < -0.42) y = -0.42 + (y + 0.42) * 0.22;
      y += n.x * 0.07;
      const rad = Math.sqrt(n.x * n.x + n.z * n.z) || 1;
      const th = Math.atan2(n.z, n.x);
      const thSnap = Math.round(th / (Math.PI / 4)) * (Math.PI / 4);
      const thF = thSnap + (th - thSnap) * 0.35;
      const xz = r * 1.45 * (1 + (n.y < -0.3 ? 0.18 : 0));
      pos.setXYZ(i, Math.cos(thF) * rad * xz, y, Math.sin(thF) * rad * xz);
    }
    if (INK_WASH_FACET_ROCKS) { geo = geo.toNonIndexed(); pos = geo.attributes.position; } // 面法线：棱脊硬朗
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    const bb = geo.boundingBox;
    const colors = new Float32Array(pos.count * 3);
    const mottle = new Float32Array(pos.count);
    const base = new THREE.Color(0xbdb5a6);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
      const nz = vnoise2(px * 2.9 + seed, pz * 2.9) * 0.55
              + vnoise2(py * 3.7 - seed, (px + pz) * 1.9) * 0.45;
      const k = THREE.MathUtils.clamp(0.88 + nz * 0.22, 0.86, 1.08);
      const cn = vnoise2(px * 3.6 + seed * 2.3, pz * 3.6 - seed);
      const topGate = THREE.MathUtils.smoothstep((py - bb.min.y) / Math.max(bb.max.y - bb.min.y, 1e-6), 0.55, 0.85);
      const cluster = THREE.MathUtils.smoothstep(cn, 0.70, 0.84) * topGate;
      mottle[i] = k * (1 - cluster * 0.38);
      c.copy(base).multiplyScalar(mottle[i]);
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.userData.mottle = mottle;
    geo.userData.cavity = new Float32Array(pos.count);
    geo.translate(0, -bb.min.y, 0);
    geo.userData.height = bb.max.y - bb.min.y;
    return geo;
  }
  if (TAIHU_V4) return taihuGeometryV4(seed, { stretch, flareK, flareFrom, waist, topSoft, flatK, holes });
  if (TAIHU_V3) return taihuGeometryV3(seed, { stretch, flareK, flareFrom, waist, topSoft, flatK, holes });
  if (TAIHU_V2) return taihuGeometryV2(seed, { stretch, flareK, flareFrom, waist, topSoft, flatK });
  let geo = BufferGeometryUtils.mergeVertices(new THREE.IcosahedronGeometry(1, 3));
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = v.clone().normalize();
    // 皱：多频正弦叠出窝纹（太湖石的"皱"）
    const w =
      0.30 * Math.sin(n.x * 5.3 + seed) * Math.sin(n.y * 4.1 + seed * 1.7) * Math.sin(n.z * 4.7 + seed * 0.6) +
      0.18 * Math.sin(n.x * 11.1 + n.y * 8.3 + seed * 2.1) +
      0.10 * Math.sin(n.z * 17.3 + n.x * 13.7 + seed * 3.7);
    const r = 1 + w;
    // 瘦：竖向拉伸；束腰内收、顶略削、底部外展
    let y = n.y * r * stretch;
    if (y > topSoft) y = topSoft + (y - topSoft) * flatK; // 尖峰软封顶：锐尖压成圆顶
    const waistF = 1 - waist * Math.exp(-((n.y / 0.45) ** 2));
    const topPinch = n.y > 0.55 ? 1 - (n.y - 0.55) * 0.5 : 1;
    const baseFlare = n.y < -flareFrom ? 1 + (-n.y - flareFrom) * flareK : 1;
    const xz = r * waistF * topPinch * baseFlare;
    pos.setXYZ(i, n.x * xz, y, n.z * xz);
  }
  geo.computeVertexNormals();
  // ── 基础灰阶顶点色（与贴图相乘）──
  // environment-6：删掉原"顶深底浅"渐变（顶 0x4a3b2a / 近地 0xe8ddca 的 lerp）——
  // 它给每块石头刷了一层"倒过来的脏"，水线感全丢。这里只留中性石灰 + 噪声斑驳作明暗底子，
  // 湿/干/雪三段色由 recolorByWater() 在摆放后按世界高度重算。
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const colors = new Float32Array(pos.count * 3);
  const mottle = new Float32Array(pos.count);
  const base = new THREE.Color(0x9d968a); // 中性石灰：不偏暖不偏冷，定调交给 recolorByWater
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    const n = vnoise2(px * 2.9 + seed, pz * 2.9) * 0.55
            + vnoise2(py * 3.7 - seed, (px + pz) * 1.9) * 0.45;
    const k = THREE.MathUtils.clamp(0.84 + n * 0.3, 0.8, 1.14); // 皱褶明暗底子 0.80~1.14
    mottle[i] = k;
    c.copy(base).multiplyScalar(k);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.userData.mottle = mottle; // 供 recolorByWater 复用同一套明暗底子
  geo.translate(0, -bb.min.y, 0); // 底面落到 y=0，摆放同竹子
  geo.userData.height = bb.max.y - bb.min.y;
  return geo;
}

// 顺山石面的积雪壳：取顶部朝上的三角面，沿法线微微抬出；覆盖高度随机
function snowCrust(geo, rand) {
  const pos = geo.attributes.position, nor = geo.attributes.normal, idx = geo.index;
  const H = geo.userData.height;
  const cav = geo.userData.cavity; // V2/V3 孔洞凹陷量（V1 为 undefined）
  const hasHoles = !!(geo.userData.holeYFracs && geo.userData.holeYFracs.length); // 有孔石：防雪壳封孔口
  const smoothRock = TAIHU_V2 || geo.userData.taihuV3 || geo.userData.taihuV4; // V2/V3/V4：圆润平滑 + 缓坡/凹处积雪
  const y0 = smoothRock ? H * (0.70 + rand() * 0.14) : H * (0.55 + rand() * 0.2); // 监工：雪线再上移，只覆顶部 16~30% 朝上缓坡/凹处，去平顶白帽
  geo.userData.snowFrac = y0 / H;       // 记下雪壳起始高度占比：recolorByWater 据此对齐顶点雪色，避免双重白打架
  const ok = new Uint8Array(pos.count);
  const verts = pos.array.slice();
  const nors = nor.array;
  for (let i = 0; i < pos.count; i++) {
    const y = verts[i * 3 + 1], ny = nors[i * 3 + 1];
    let snow;
    if (smoothRock) {
      const px = verts[i * 3], pz = verts[i * 3 + 2];
      // 边缘噪声：打直雪线，雪边自然过渡，不整块白顶
      const edgeN = vnoise2(px * 2.1 + 5.0, pz * 2.1 - 3.0) * 0.55
                  + vnoise2(y * 3.3, px - pz) * 0.45;
      const yEff = y0 + (edgeN - 0.5) * H * 0.38;
      // 监工③：雪只落朝上缓坡与凹处，按噪声破碎成斑块，不成平顶白帽
      const patchN = vnoise2(px * 4.3 + 17.0, pz * 4.3 - 11.0) * 0.6 + vnoise2(y * 5.1, px + pz) * 0.4;
      const gentle = ny > 0.40 + patchN * 0.42 && y > yEff;
      const pocket = cav && cav[i] > 0.3 && ny > 0.22 && y > y0 * 0.62 && !hasHoles; // 凹处积雪（漏/透凹槽）；有孔石不落凹处雪，防雪壳封孔口
      snow = gentle || pocket;
    } else {
      snow = y > y0 && ny > 0.35;
    }
    if (snow) {
      ok[i] = 1;
      const lift = smoothRock ? 0.03 : 0.035;
      verts[i * 3] += nors[i * 3] * lift;
      verts[i * 3 + 1] += nors[i * 3 + 1] * lift;
      verts[i * 3 + 2] += nors[i * 3 + 2] * lift;
    }
  }
  const tris = [];
  for (let t = 0; t < idx.count; t += 3) {
    const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2);
    if (ok[a] && ok[b] && ok[c]) tris.push(a, b, c);
  }
  if (!tris.length) { geo.userData.snowFrac = null; return null; }
  const cleanTris = _keepLargestComponent(tris, "snowCrust");
  if (!cleanTris.length) { geo.userData.snowFrac = null; return null; }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.BufferAttribute(verts, 3));
  sg.setIndex(cleanTris);
  sg.computeVertexNormals();
  return sg;
}

// ---------- 场景环境 ----------
export class Environment {
  constructor(scene, config, physics = null) {
    this.scene = scene;
    this.config = config;
    this.physics = physics;
    this.time = 0;
    this._footRippleIdx = 0;
    this.rockSnow = 1;          // 石面积雪残量：开场雪天满雪，运行期由引擎 setRockSnow() 按气温/降水改写
    this._snowTints = [];       // 带顶点雪色的石头几何（有效者）
    ROCK_SNOW_U.value = this.rockSnow;
    _rockSnowTintK = this.rockSnow;
    this._buildSkyAndLight();
    this._buildFarRidges(); // 屏风式远山层叠（回滚开关 FAR_RIDGES；删本行即回 g9）
    this._bakeGroundGrid(); // 烘焙地面高程/湿土缓存：_buildGround 与落点查询走双线性采样
    this._buildGround();
    this._buildRocks();   // 先立石：溪涧波纹要绕石衍射
    this._buildStream();
    this._buildSnowfall();
    this._buildRain();
    this._initRockSnow();
  }

  /** 收集顶点雪色仍与几何对得上的石头（主石台/石包整形后顶点数变化 → 其 snowTint 过期，只靠着色器雪）。 */
  _initRockSnow() {
    this._snowTints = [];
    for (const rock of this._allStones || []) {
      const g = rock.geometry, t = g && g.userData && g.userData.snowTint;
      if (t && g.attributes.color && t.count === g.attributes.color.count) this._snowTints.push(g);
    }
  }

  /** 石面积雪残量（0~1）：1 = 满雪，0 = 雪尽见石。
   *  由 Interactive Engine 的 Atmosphere 按气温 / 降水逐帧调用：
   *   · 主石台与石包（TERRACE_SNOW_COVER 着色器）→ 共享 uniform ROCK_SNOW_U，融雪先从薄处与凸棱退，凹坑余雪最后化；
   *   · 普通石头的顶点雪色（recolorByWater 烘焙）→ 按记账的雪权重把顶点色从雪色插回底色。
   *  回滚：不调用本方法（保持 1）即维持原来的常年满雪画面。 */
  setRockSnow(k) {
    k = THREE.MathUtils.clamp(Number(k) || 0, 0, 1);
    if (Math.abs(k - this.rockSnow) < 0.002) return;
    this.rockSnow = k;
    ROCK_SNOW_U.value = k;
    // 顶点雪色按 1% 档位批量重刷：融一次雪约百次，视觉上仍是连续消退
    if (Math.abs(k - _rockSnowTintK) >= 0.01 || k === 0 || k === 1) {
      _rockSnowTintK = k;
      for (const g of this._snowTints) applyRockSnowTint(g, k);
    }
  }

  _buildSkyAndLight() {
    const { mist, goldBackground } = this.config.scene;
    // 金笺纸底色（屏风贴金箔的暖调）
    const paper = goldBackground ? new THREE.Color(0xe7d9b4) : new THREE.Color(0xdfe4e6);
    this.scene.background = paper;
    this.scene.fog = new THREE.FogExp2(paper, 0.008 + mist * 0.02);

    // 暖色主光（如晨光透过纸背）+ 冷色天光补
    const sun = new THREE.DirectionalLight(0xffe8c4, 1.9);
    sun.position.set(-24, 30, -14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -45; sun.shadow.camera.right = 45;
    sun.shadow.camera.top = 45; sun.shadow.camera.bottom = -45;
    sun.shadow.camera.far = 120;
    sun.shadow.bias = -0.0008;
    this.scene.add(sun);
    this.sun = sun;

    const skyFill = new THREE.HemisphereLight(0xdde6ea, 0xb9a98a, 0.85);
    this.scene.add(skyFill);
    this.skyFill = skyFill;

    const rim = new THREE.DirectionalLight(0xcfe0e8, 0.5); // 冷轮廓光，拉开雪竹层次
    rim.position.set(20, 12, 24);
    this.scene.add(rim);
    this.rim = rim;
  }

  /** 烘焙地面高程与湿土标记到 151×151 网格：_buildGround 与落点查询走双线性采样，避免逐顶点全量求询 */
  _bakeGroundGrid() {
    const RADIUS = 58, SEG = GROUND_SEG;
    const N = SEG + 1; // 151
    const heights = new Float32Array(N * N);
    const wet = new Uint8Array(N * N);
    const wetF = new Float32Array(N * N); // 连续湿度场 0..1（干雪 → 湿土）
    const step = (RADIUS * 2) / SEG;
    for (let ix = 0; ix < N; ix++) {
      _streamHint = -1; // 每列从 z 估计起点，避免跨列陈旧提示锁错分支
      const x = -RADIUS + ix * step;
      for (let iz = 0; iz < N; iz++) {
        const z = -RADIUS + iz * step;
        const q = streamQuery(x, z);
        const h = _groundFromQuery(x, z, q);
        heights[iz * N + ix] = h;
        wet[iz * N + ix] = q.d < q.halfW + 0.4 ? 1 : 0;
        wetF[iz * N + ix] = _wetnessAt(q, h); // 复用同一次 streamQuery，零额外求询
      }
    }
    this._groundGrid = { N, RADIUS, step, heights, wet, wetF };
    _streamHint = -1; // 烘焙完毕，令后续动态查询从 z 估计重新起步
  }

  /** 双线性采样烘焙高程（越界钳制；无缓存时退化为解析地形） */
  _sampleGroundGrid(x, z) {
    const g = this._groundGrid;
    if (!g) return groundHeight(x, z);
    const { N, RADIUS, step, heights } = g;
    const gx = THREE.MathUtils.clamp((x + RADIUS) / step, 0, N - 1);
    const gz = THREE.MathUtils.clamp((z + RADIUS) / step, 0, N - 1);
    const x0 = Math.floor(gx), z0 = Math.floor(gz);
    const x1 = Math.min(x0 + 1, N - 1), z1 = Math.min(z0 + 1, N - 1);
    const fx = gx - x0, fz = gz - z0;
    const h00 = heights[z0 * N + x0], h10 = heights[z0 * N + x1];
    const h01 = heights[z1 * N + x0], h11 = heights[z1 * N + x1];
    const hx0 = h00 + (h10 - h00) * fx;
    const hx1 = h01 + (h11 - h01) * fx;
    return hx0 + (hx1 - hx0) * fz;
  }

  /** 采样湿土标记（最近邻，避免二值插值出中间态） */
  _sampleGroundWet(x, z) {
    const g = this._groundGrid;
    if (!g) {
      const q = streamQuery(x, z);
      return q.d < q.halfW + 0.4;
    }
    const { N, RADIUS, step, wet } = g;
    const ix = Math.round(THREE.MathUtils.clamp((x + RADIUS) / step, 0, N - 1));
    const iz = Math.round(THREE.MathUtils.clamp((z + RADIUS) / step, 0, N - 1));
    return wet[iz * N + ix] === 1;
  }

  /** 双线性采样连续湿度场（0 = 干雪 … 1 = 饱和湿土）；无缓存时退化为解析计算 */
  _sampleGroundWetF(x, z) {
    const g = this._groundGrid;
    if (!g || !g.wetF) return _wetnessAt(streamQuery(x, z), groundHeight(x, z));
    const { N, RADIUS, step, wetF } = g;
    const gx = THREE.MathUtils.clamp((x + RADIUS) / step, 0, N - 1);
    const gz = THREE.MathUtils.clamp((z + RADIUS) / step, 0, N - 1);
    const x0 = Math.floor(gx), z0 = Math.floor(gz);
    const x1 = Math.min(x0 + 1, N - 1), z1 = Math.min(z0 + 1, N - 1);
    const fx = gx - x0, fz = gz - z0;
    const a = wetF[z0 * N + x0] + (wetF[z0 * N + x1] - wetF[z0 * N + x0]) * fx;
    const b = wetF[z1 * N + x0] + (wetF[z1 * N + x1] - wetF[z1 * N + x0]) * fx;
    return a + (b - a) * fz;
  }

  /** 屏风式远山层叠（g1 合并进 g9；诊断 environment-1）。
   *  3 圈竖向"山脊幕布"（不是平铺的 RingGeometry）：
   *  · 环向按单位圆 cos/sin 采样 vnoise2 → 环向周期、首尾无缝，杜绝接缝裂口；
   *  · 脊线高程见 farRidgeHeightV3（FAR_RIDGE_V3）：峰高参差、谷底圆钝，最低处 ≥ base*0.26 > 0，地平线上不留缝；
   *  · 底边压到 y=-8，被 58m 地台整体遮挡，只露出脊线以上的剪影；
   *  · 顶点色自雾脚（趋近纸色）到脊顶（圈层色调）垂直渐变，3 圈色调由深到淡 → 空气透视。
   *  材质 MeshBasicMaterial + fog:false —— FogExp2 的指数平方衰减在 60~110m 会把远山吃干净，
   *  空气透视改由圈层色调手工烘焙，任何 mist 取值下都肉眼可见。
   *  回滚：FAR_RIDGES = false（一行都不构建），或运行时 this.farRidges.visible = false。 */
  _buildFarRidges() {
    if (!FAR_RIDGES) return;
    const paper = this.scene.background && this.scene.background.isColor
      ? this.scene.background
      : new THREE.Color(0xe7d9b4);
    const group = new THREE.Group();
    group.name = "farRidges";
    const cHigh = new THREE.Color();
    const cLow = new THREE.Color();
    for (const ring of FAR_RIDGE_RINGS) {
      const S = ring.segs;
      const pos = new Float32Array((S + 1) * 2 * 3);
      const col = new Float32Array((S + 1) * 2 * 3);
      const idx = [];
      cHigh.set(ring.tone);
      cLow.copy(cHigh).lerp(paper, 0.7); // 雾脚：趋近纸色，山从雾里长出来
      for (let i = 0; i <= S; i++) {
        const a = (i / S) * Math.PI * 2;
        const nx = Math.cos(a), nz = Math.sin(a); // 单位圆采样 → 环向周期、首尾无缝
        let prof, ridge, h;
        if (FAR_RIDGE_V3) {
          h = farRidgeHeightV3(ring, nx, nz);
        } else if (FAR_RIDGE_V2) {
          // 三层噪声：低频定势 + 中频峰谷 + 高频细脊；ring.phase 层间错峰，峰脊互不对齐
          const n1 = vnoise2(nx * 3.3 + ring.seed * 1.3 + ring.phase, nz * 3.3 - ring.seed * 0.7 + ring.phase * 0.4);
          const n2 = vnoise2(nx * 7.4 - ring.seed * 0.9 + ring.phase * 1.7, nz * 7.4 + ring.seed * 1.1 - ring.phase * 0.6);
          const n3 = vnoise2(nx * 15.7 + ring.seed * 2.1 - ring.phase * 0.8, nz * 15.7 - ring.seed * 0.5 + ring.phase);
          prof = n1 * 0.44 + n2 * 0.34 + n3 * 0.22;
          ridge = 1 - Math.abs(prof * 2 - 1); // 1 = 峰脊，0 = 鞍部
          // 加大峰谷幅度：顶边明显波动，杜绝平直幕布
          h = ring.base * (0.48 + 0.52 * ridge) + ring.amp * (prof - 0.5) * 1.25;
        } else {
          const n1 = vnoise2(nx * 2.4 + ring.seed, nz * 2.4 - ring.seed * 0.6);
          const n2 = vnoise2(nx * 5.7 - ring.seed * 1.3, nz * 5.7 + ring.seed * 0.8);
          const n3 = vnoise2(nx * 12.9 + ring.seed * 0.4, nz * 12.9);
          prof = n1 * 0.62 + n2 * 0.27 + n3 * 0.11;
          ridge = 1 - Math.abs(prof * 2 - 1);
          h = ring.base * (0.62 + 0.38 * ridge) + ring.amp * (prof - 0.5);
        }
        const x = nx * ring.r, z = nz * ring.r;
        const o = i * 6;
        pos[o] = x; pos[o + 1] = -8; pos[o + 2] = z;     // 底：没入地台之下
        pos[o + 3] = x; pos[o + 4] = h; pos[o + 5] = z;  // 顶：山脊线
        col[o] = cLow.r; col[o + 1] = cLow.g; col[o + 2] = cLow.b;
        col[o + 3] = cHigh.r; col[o + 4] = cHigh.g; col[o + 5] = cHigh.b;
      }
      for (let i = 0; i < S; i++) {
        const b0 = i * 2, t0 = i * 2 + 1, b1 = i * 2 + 2, t1 = i * 2 + 3;
        idx.push(b0, t0, b1, t0, t1, b1);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
      geo.setIndex(idx);
      geo.computeBoundingSphere();
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = "farRidge_r" + ring.r;
      mesh.renderOrder = -1; // 背景层先画，深度测试仍由后续不透明物正常覆盖
      group.add(mesh);
    }
    this.scene.add(group);
    this.farRidges = group; // 供运行时开关 / 诊断读取
  }

  _buildGround() {
    const RADIUS = 58, SEG = GROUND_SEG;
    const geo = new THREE.PlaneGeometry(RADIUS * 2, RADIUS * 2, SEG, SEG);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const wetAttr = new Float32Array(pos.count); // 连续湿度：干雪 0 → 湿土 1
    const foamAttr = GROUND_SHORE_BANDS && GROUND_WET_SHADER ? new Float32Array(pos.count) : null; // 泡沫带强度
    const snow = new THREE.Color(0xf4f6f4);      // 雪面
    const snowShade = new THREE.Color(0xdfe6e8); // 雪阴处微蓝
    const wet = new THREE.Color(0x8d8878);       // 涧边湿土（上一代单色，回滚分支用）
    // ── 四段式岸带配色（environment-5）──
    const cSubmerged = new THREE.Color(0x5f5a4a); // 水下石
    const cFoam = new THREE.Color(0xe9eef0);      // 水线泡沫白
    const cWetStone = new THREE.Color(0x6f6a58);  // 湿石深
    const cSoil = new THREE.Color(0x9a9382);      // 浸润土
    const cMoss = new THREE.Color(0x55603c);      // 苔绿
    const c = new THREE.Color();
    const cShore = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const h = this._sampleGroundGrid(x, z);
      pos.setY(i, h);
      const w = this._sampleGroundWetF(x, z);
      wetAttr[i] = w;
      const shade = THREE.MathUtils.clamp(0.5 + h * 0.4, 0, 1);
      c.copy(snowShade).lerp(snow, shade);
      if (GROUND_SHORE_BANDS) {
        // ── 四段式岸带：水线泡沫白 → 湿石深 → 浸润带斑驳（湿土+苔绿）→ 干雪 ──
        const q = streamQuery(x, z);
        const s = q.d - q.halfW; // 相对水线的有向距离（<0 水下，>0 岸上）
        if (s < -0.05) {
          c.copy(cSubmerged); // 水下涧底石（多被水面遮蔽）
          if (foamAttr) foamAttr[i] = 0;
        } else {
          // 泡沫带宽度与半宽联动：窄处流急 → 泡沫更宽
          const foamW = 0.35 * THREE.MathUtils.clamp(1.5 / q.halfW, 0.7, 2.0);
          const wetEnd = 1.4;  // 湿石带外缘
          const soakEnd = 3.2; // 浸润带外缘 → 干雪
          // 各带权重：smoothstep 连续过渡，无硬切换边界
          const wFoam = 1 - THREE.MathUtils.smoothstep(s, foamW - 0.08, foamW + 0.20);
          const wWet = THREE.MathUtils.smoothstep(s, foamW - 0.08, foamW + 0.20)
                     * (1 - THREE.MathUtils.smoothstep(s, wetEnd - 0.20, wetEnd + 0.20));
          const wSoil = THREE.MathUtils.smoothstep(s, wetEnd - 0.20, wetEnd + 0.20);
          // 苔绿方向项：溪涧自北向南流，岸外法线偏北（迎上游来水）侧加权 1.4，偏南侧 0.6
          const mossDir = (z - q.cz) < 0 ? 1.4 : 0.6;
          // 浸润带斑驳：噪声在湿土/苔绿间混合，阈值随 d 增大偏向土色；苔绿占比 ≤25%
          const n = vnoise2(x * 1.7, z * 1.7);
          const soilBias = THREE.MathUtils.smoothstep(s, wetEnd, soakEnd);
          const mossW = Math.min(0.25, THREE.MathUtils.smoothstep(n, 0.55, 0.80) * (1 - 0.6 * soilBias) * 0.18 * mossDir);
          // 岸带基色 = 三段加权混合
          cShore.setRGB(
            wFoam * cFoam.r + wWet * cWetStone.r + wSoil * (cSoil.r + (cMoss.r - cSoil.r) * mossW),
            wFoam * cFoam.g + wWet * cWetStone.g + wSoil * (cSoil.g + (cMoss.g - cSoil.g) * mossW),
            wFoam * cFoam.b + wWet * cWetStone.b + wSoil * (cSoil.b + (cMoss.b - cSoil.b) * mossW)
          );
          // 岸带 → 干雪：soakEnd 外平滑淡出，无硬边
          const shoreMask = 1 - THREE.MathUtils.smoothstep(s, soakEnd - 0.3, soakEnd + 0.9);
          c.lerp(cShore, shoreMask);
          if (foamAttr) foamAttr[i] = wFoam * shoreMask;
        }
      } else if (GROUND_WET_SHADER) {
        // 上一代：湿土色按连续湿度渐入（回滚保留分支）
        if (w > 0.001) c.lerp(wet, Math.min(1, w * 1.25));
      } else if (this._sampleGroundWet(x, z)) {
        c.copy(wet); // 原始二值湿土色（回滚保留分支）
      }
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    if (GROUND_WET_SHADER) geo.setAttribute("aWet", new THREE.BufferAttribute(wetAttr, 1));
    if (foamAttr) geo.setAttribute("aFoam", new THREE.BufferAttribute(foamAttr, 1));
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
    if (GROUND_WET_SHADER) this._patchGroundMaterial(mat); // 回滚：删掉本行即回到原材质
    const ground = new THREE.Mesh(geo, mat);
    ground.name = 'taihuGround116';
    ground.receiveShadow = true;
    this._groundMesh = ground;
    this.scene.add(ground);
  }

  /** 地面材质注入（onBeforeCompile）：
   *  ① aWet 驱动 roughnessFactor：干雪 0.92 → 湿土 0.38，roughness 不再是全场常量；
   *  ② 湿区 diffuse 压暗偏冷（emissive 恒为黑，"暗部压深"只能落在 diffuse 上）；
   *  ③ 干雪区按世界 XZ 划格生成稀疏冰晶，做视角/日照相关的极端高光 → 晶光闪点。
   *  回滚：不调用本方法即与原始 MeshStandardMaterial 完全等价。 */
  _patchGroundMaterial(mat) {
    const fx = {
      uSunDir: { value: new THREE.Vector3(-24, 30, -14).normalize() }, // 同主光，每帧同步
      uSparkleGain: { value: 1 },                                      // 日照强度/云量调制
      uRoughDry: { value: GROUND_ROUGH_DRY },
      uRoughWet: { value: GROUND_ROUGH_WET },
      uWetDark: { value: GROUND_WET_DARK },
    };
    this.groundFx = fx;
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, fx);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>
attribute float aWet;
varying float vWet;
${GROUND_SHORE_BANDS ? "attribute float aFoam;\nvarying float vFoam;" : ""}
varying vec3 vGndWorld;`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>
vWet = aWet;
${GROUND_SHORE_BANDS ? "vFoam = aFoam;" : ""}
vGndWorld = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>
uniform vec3 uSunDir;
uniform float uSparkleGain;
uniform float uRoughDry;
uniform float uRoughWet;
uniform float uWetDark;
varying float vWet;
${GROUND_SHORE_BANDS ? "varying float vFoam;" : ""}
varying vec3 vGndWorld;
float gndHash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }`)
        .replace("#include <color_fragment>", `#include <color_fragment>
// 湿土：反照率压暗并略偏冷；泡沫带（vFoam）跳过压暗，保持发白
diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( uWetDark, uWetDark * 1.03, uWetDark * 1.12 ), vWet${GROUND_SHORE_BANDS ? " * ( 1.0 - vFoam )" : ""} );`)
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
// 干雪 0.92（哑光冰晶集合体）→ 湿土 0.38（含水镜面反射）
roughnessFactor = mix( uRoughDry, uRoughWet, vWet );`)
        .replace("#include <tonemapping_fragment>", `
// ── 晶光闪点（diamond dust）：世界 XZ 划格 → 稀疏冰晶 → 视角/日照相关的极端高光 ──
{
  float dry = 1.0 - smoothstep( 0.10, 0.34, vWet ); // 只在干雪区闪，湿土不闪
  if ( dry > 0.002 ) {
    vec3 toCam = cameraPosition - vGndWorld;
    float dist = length( toCam );
    vec2 gp = vGndWorld.xz * ${GROUND_SPARKLE_SCALE.toFixed(2)};
    vec2 cid = floor( gp );
    vec2 fc = gp - cid - 0.5;                        // 格内坐标 ∈ [-0.5, 0.5]
    float h1 = gndHash( cid );
    float h2 = gndHash( cid + 31.7 );
    float h3 = gndHash( cid + 77.3 );
    float alive = step( ${GROUND_SPARKLE_DENSITY.toFixed(2)}, h3 ); // 稀疏晶粒
    float grain = ( 1.0 - smoothstep( 0.16, 0.44, length( fc ) ) ) * alive;
    if ( grain > 0.002 ) {
      // 晶面法线：格内位置 + 每格随机偏移 → 每枚晶粒朝向不同，高光在晶粒内滑动
      vec3 cN = normalize( vec3( fc.x * 2.6 + ( h1 - 0.5 ), 1.0, fc.y * 2.6 + ( h2 - 0.5 ) ) );
      vec3 V = toCam / max( dist, 1e-4 );
      vec3 L = normalize( uSunDir );
      vec3 Hv = normalize( V + L );
      float ndh = clamp( dot( cN, Hv ), 0.0, 1.0 );
      float spec = pow( ndh, ${GROUND_SPARKLE_POW.toFixed(1)} );
      float glint = smoothstep( 0.15, 0.65, spec );  // 阈值化 → 离散闪点而非整片提亮
      float graze = mix( 1.25, 0.65, clamp( L.y, 0.0, 1.0 ) ); // 斜照/逆光更亮
      float sunUp = smoothstep( -0.02, 0.15, L.y );  // 日没地平线即熄
      float fade = 1.0 - smoothstep( ${(GROUND_SPARKLE_FAR * 0.45).toFixed(1)}, ${GROUND_SPARKLE_FAR.toFixed(1)}, dist );
      float amp = min( ${GROUND_SPARKLE_CAP.toFixed(2)} * glint * graze * sunUp * uSparkleGain, ${GROUND_SPARKLE_CAP.toFixed(2)} );
      gl_FragColor.rgb += vec3( 1.0, 0.985, 0.94 ) * amp * grain * dry * fade;
    }
  }
}
#include <tonemapping_fragment>`);
    };
  }

  /** 涧底高程图：把已烘焙的 groundHeight 网格重采样为 256² DataTexture，供水 shader 求真实水深。
   *  · 数据源 = this._groundGrid.heights（与 _buildGround / _groundY 同一份缓存），杜绝两套高度打架；
   *  · 高程用 16bit 定点编码进 R/G 两通道（NearestFilter + shader 内手动双线性），
   *    既避开 8bit 单通道的量化台阶，也避开 GPU 线性插值跨字节错位；
   *  · 回滚：WATER_BED_DEPTH = false → uUseBed = 0，shader 短路不采样。 */
  _buildBedMapTexture() {
    const g = this._groundGrid;
    const SIZE = BED_TEX_SIZE;
    if (!g) {
      const ph = new Uint8Array(4); // 无缓存时的 1×1 占位（uUseBed 同时为 0）
      const pc = Math.round(THREE.MathUtils.clamp((0 - BED_H_MIN) / BED_H_SPAN, 0, 1) * 65535);
      ph[0] = (pc >> 8) & 255; ph[1] = pc & 255; ph[2] = 0; ph[3] = 255;
      const pt = new THREE.DataTexture(ph, 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
      pt.minFilter = pt.magFilter = THREE.NearestFilter;
      pt.needsUpdate = true;
      return pt;
    }
    const R = g.RADIUS;
    const span = R * 2;
    const data = new Uint8Array(SIZE * SIZE * 4);
    for (let j = 0; j < SIZE; j++) {
      const z = -R + (j / (SIZE - 1)) * span;
      for (let i = 0; i < SIZE; i++) {
        const x = -R + (i / (SIZE - 1)) * span;
        const h = this._sampleGroundGrid(x, z); // 双线性采样烘焙缓存（越界钳制）
        const code = Math.round(THREE.MathUtils.clamp((h - BED_H_MIN) / BED_H_SPAN, 0, 1) * 65535);
        const o = (j * SIZE + i) * 4;
        data[o] = (code >> 8) & 255;   // 高 8 位
        data[o + 1] = code & 255;      // 低 8 位
        data[o + 2] = 0;
        data[o + 3] = 255;
      }
    }
    const tex = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.minFilter = THREE.NearestFilter; // 手动双线性：禁用硬件插值（跨字节会错）
    tex.magFilter = THREE.NearestFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }

  _buildStream() {
    // 沿曲线铺设水面 ribbon：宽度、高程、流速逐段而变
    // ── environment-7：ribbon 由"每行 2 顶点"加密为 N×M 网格 ──
    // 原 2 顶点/行意味着横向上只有左右岸线两点：① 任何带横流分量的波形都会被线性插值抹成斜坡；
    // ② 岸带衰减会把这两点都压成 0，顶点位移将整体失效。故横向必须细分，波形才有真实起伏。
    const N = 720;   // 沿溪分段：约 0.16m/段，保证 k=11 的短波（波长约 0.57m）不混叠
    const M = 10;    // 横溪分段（11 列）：横向波长与岸带衰减都有足够采样
    const COLS = M + 1;
    const positions = new Float32Array((N + 1) * COLS * 3);
    const uvs = new Float32Array((N + 1) * COLS * 2);
    const speeds = new Float32Array((N + 1) * COLS);
    const halfWs = new Float32Array((N + 1) * COLS);
    const indices = [];
    const pt = new THREE.Vector3(), tan = new THREE.Vector3(), side = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const Q = 2.6; // 流量常数：连续方程 v = Q / 宽（窄处快、宽处慢）
    // uv.v 改为累计弧长 / WATER_UV_METERS（米制）：各段纹理密度一致，且与涧宽解耦
    let arcLen = 0;
    const prevPt = new THREE.Vector3();
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      streamCurve.getPointAt(t, pt);
      if (i > 0) arcLen += pt.distanceTo(prevPt);
      prevPt.copy(pt);
      streamCurve.getTangentAt(t, tan);
      side.crossVectors(up, tan).normalize();
      const hw = halfWidthAt(t);
      const y = pt.y - 0.12; // 水面随涧床高程跌落
      const v = THREE.MathUtils.clamp(Q / (hw * 1.6), 0.5, 2.6);
      const vv = arcLen / WATER_UV_METERS;
      for (let j = 0; j <= M; j++) {
        const u = j / M;              // 0 = 原 li 侧（+side*hw），1 = 原 ri 侧
        const s = (1 - 2 * u) * hw;   // 相对涧心的横向偏移（保持原顶点顺序与三角形绕序）
        const o = i * COLS + j;
        positions[o * 3] = pt.x + side.x * s;
        positions[o * 3 + 1] = y;
        positions[o * 3 + 2] = pt.z + side.z * s;
        uvs[o * 2] = u;
        uvs[o * 2 + 1] = vv;
        speeds[o] = v;
        halfWs[o] = hw;
      }
    }
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < M; j++) {
        const a = i * COLS + j, b = a + 1, c = (i + 1) * COLS + j, d = c + 1;
        indices.push(a, b, c, b, d, c); // 与原 (a,b,c2) / (b,d,c2) 绕序完全一致
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    geo.setAttribute("aSpeed", new THREE.BufferAttribute(speeds, 1));
    geo.setAttribute("aHalfW", new THREE.BufferAttribute(halfWs, 1)); // 岸带衰减/泡沫带宽按世界米折算用
    geo.setIndex(indices);
    // 旧标度 uv.v = t*40（t 为弧长归一化参数）→ 新标度 uv.v = arc / WATER_UV_METERS，
    // 比值 = 总弧长 / (40 * WATER_UV_METERS)。据此折算 fragment 内沿流空间频率，
    // 使世界空间波长与推移速度与基线一致（uWaveAmp=0 时画面逐像素还原）。
    const uvRatio = Math.max(arcLen, 1e-3) / (40.0 * WATER_UV_METERS);
    const flowCoef = THREE.MathUtils.clamp(1.2 / uvRatio, 0.30, 2.40).toFixed(4);

    // 涧水：半透明玻璃质 + 菲涅尔反射（随光照/视角）+ 绕石碎波与衍射环
    const rockVecs = (this.streamRocks || []).map((r) => new THREE.Vector4(r.x, r.z, r.r, 0));
    while (rockVecs.length < 16) rockVecs.push(new THREE.Vector4(0, 0, -99, 0));
    // 涧底高程图：与地面网格共用同一份烘焙缓存，避免两套高度不一致
    const bedTex = WATER_BED_DEPTH ? this._buildBedMapTexture() : this._buildBedMapTexture.call(this);
    const bedR = this._groundGrid ? this._groundGrid.RADIUS : 58;
    this.waterUniforms = {
      uTime: { value: 0 },
      uTint: { value: new THREE.Color(1, 1, 1) },        // 昼夜/天气调光（Interactive Engine 写入）
      uSkyRef: { value: new THREE.Color(0.91, 0.86, 0.72) }, // 原始常量天色：回滚基准，外部仍可写入
      uSkyTop: { value: new THREE.Color(0.64, 0.75, 0.85) },     // 天顶色（昼夜/天气写入）
      uSkyBottom: { value: new THREE.Color(0.93, 0.88, 0.76) },  // 地平线色（黄昏偏橙、雪天偏青）
      uShallowCol: { value: INK_WASH_STREAM ? new THREE.Color(0.82, 0.79, 0.70) : new THREE.Color(0.553, 0.533, 0.471) },
      uDeepCol: { value: INK_WASH_STREAM ? new THREE.Color(0.62, 0.64, 0.58) : new THREE.Color(0.435, 0.541, 0.525) },
      uBedMap: { value: bedTex },                        // 256² 涧底高程（RG = 16bit 定点）
      uBedParams: { value: new THREE.Vector4(-bedR, -bedR, bedR * 2, bedR * 2) }, // xy=原点 zw=边长
      uBedHeight: { value: new THREE.Vector2(BED_H_MIN, BED_H_SPAN) },           // 编码下限/量程
      uUseBed: { value: WATER_BED_DEPTH ? 1 : 0 },       // 0 = 回滚：短路涧底采样
      uSunDir: { value: new THREE.Vector3(-24, 30, -14).normalize() }, // 同主光
      uRocks: { value: rockVecs },
      uWader: { value: new THREE.Vector4(0, 0, 0.55, 0) }, // 涉水者：x,z 位置 / z 半径 / w 强度
      uFootRipples: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0)) }, // per-foot 涟漪池：x,z / z=强度 / w=年龄
      uWaveAmp: { value: WATER_WAVE_DISPLACE ? 1 : 0 }, // 顶点波幅总开关：0 = 平面水（基线），运行时可即时回滚
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.waterUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */`
        uniform float uTime;
        uniform float uWaveAmp;      // 0 = 回滚：平面水（与基线逐像素一致）
        attribute float aSpeed;
        attribute float aHalfW;      // 该段水面半宽（米）：岸带衰减与泡沫带宽都按世界米折算
        varying vec2 vUv;
        varying vec3 vWorld;
        varying float vSpeed;
        varying vec3 vWaveN;         // 波形解析法线（世界空间，已归一化）
        varying float vCrest;        // 归一化波峰高度，约 [-1,1]
        varying float vFoamW;        // 岸线泡沫带宽度（UV 单位）
        void main() {
          vUv = uv;
          vSpeed = aSpeed;
          vec4 wp = modelMatrix * vec4(position, 1.0);

          float spd = aSpeed;
          // 岸带衰减：距岸线 0.42m 内振幅归零，避免波峰与涧底/岸坡穿插
          float bankM = min(vUv.x, 1.0 - vUv.x) * 2.0 * aHalfW;
          float shore = smoothstep(0.0, 0.42, bankM);
          // 振幅 = (0.02 + 0.05v) 乘流速增强项：窄处起急浪，宽处近镜面
          float amp = uWaveAmp * ${WATER_WAVE_GAIN.toFixed(3)} * shore * (0.02 + 0.05 * spd) * (0.45 + 0.55 * spd);

          // 3 组方向正弦（Gerstner 简化：只抬 y、不做水平迁移，ribbon 拓扑不撕裂）
          float dy = 0.0, dpx = 0.0, dpz = 0.0;
          for (int i = 0; i < 3; i++) {
            float fi = float(i);
            float ang = 0.55 + fi * 2.09;                          // 三组方向互异，避免单一轴向条纹
            vec2 dir = vec2(cos(ang), sin(ang));
            float k = fi < 0.5 ? 3.0 : (fi < 1.5 ? 6.5 : 11.0);    // 波数：长 / 中 / 短
            float wgt = fi < 0.5 ? 1.0 : (fi < 1.5 ? 0.50 : 0.22); // 短波能量弱，宽处不显碎噪
            float w = (1.0 + 2.2 * spd) * (0.70 + 0.50 * fi);      // 相位推进与流速正相关
            float ph = dot(dir, wp.xz) * k + ${WATER_PHASE_WRAP ? `mod(uTime * w, ${WATER_PHASE_PERIOD.toFixed(4)})` : `uTime * w`};
            float a = amp * wgt;
            dy += a * sin(ph);
            dpx += a * k * dir.x * cos(ph);   // dy/dx
            dpz += a * k * dir.y * cos(ph);   // dy/dz
          }
          wp.y += dy;
          vWorld = wp.xyz;
          vWaveN = normalize(vec3(-dpx, 1.0, -dpz));   // 解析法线，取代原常量 (0,1,0)
          vCrest = dy / max(amp * 1.72, 1e-4);         // 1.72 = 三组权重和
          vFoamW = clamp(${WATER_FOAM_W.toFixed(3)} / max(2.0 * aHalfW, 1e-3), 0.05, 0.45);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */`
        uniform float uTime;
        uniform vec3 uTint;
        uniform vec3 uSkyTop;      // 天顶色（昼夜/天气联动）
        uniform vec3 uSkyBottom;   // 地平线色
        uniform vec3 uShallowCol;  // 浅滩水体色（卵石）
        uniform vec3 uDeepCol;     // 深槽水体色（青碧）
        uniform sampler2D uBedMap; // 256² 涧底高程（RG = 16bit 定点）
        uniform vec4 uBedParams;   // xy = 图幅原点(x,z)，zw = 图幅边长
        uniform vec2 uBedHeight;   // x = 编码下限，y = 量程
        uniform float uUseBed;     // 0 = 回滚：跳过涧底采样
        uniform vec3 uSunDir;
        uniform vec4 uRocks[16];
        uniform vec4 uWader;
        uniform vec4 uFootRipples[8];
        varying vec2 vUv;
        varying vec3 vWorld;
        varying float vSpeed;
        varying vec3 vWaveN;     // 顶点波形解析法线（environment-7）
        varying float vCrest;    // 归一化波峰高度
        varying float vFoamW;    // 岸线泡沫带宽度（UV 单位，按世界米折算）
        uniform float uWaveAmp;  // 0 = 回滚：岸带泡沫 / 白帽一并归零

        float hash(vec2 p) { ${WATER_PHASE_WRAP ? `p = mod(p, ${WATER_NOISE_PERIOD.toFixed(1)});` : ""}return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vnoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                     mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        // 卵石：Worley 细胞，返回石子编号（明暗）与到石缝的距离
        float pebbles(vec2 p, out float edge) {
          vec2 i = floor(p), f = fract(p);
          float d1 = 8.0, d2 = 8.0, id = 0.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec2 g = vec2(float(x), float(y));
            vec2 o = vec2(hash(i + g), hash(i + g + 17.3));
            float d = length(g + o - f);
            if (d < d1) { d2 = d1; d1 = d; id = hash(i + g + 5.1); } else if (d < d2) { d2 = d; }
          }
          edge = d2 - d1;
          return id;
        }
        float rip(vec2 p) { // 两层噪声合成波高（细波，非条带）
          return vnoise(p * 5.0) * 0.62 + vnoise(p * 11.0 + 31.7) * 0.38;
        }
        // ── 涧底高程采样：RG 双通道 16bit 定点 + 手动双线性（NearestFilter，避免跨字节插值错位）──
        float bedDecode(vec4 t) {
          float hi = floor(t.r * 255.0 + 0.5);
          float lo = floor(t.g * 255.0 + 0.5);
          return (hi * 256.0 + lo) * (uBedHeight.y / 65535.0) + uBedHeight.x;
        }
        float bedHeight(vec2 p) {
          vec2 uv = (p - uBedParams.xy) / uBedParams.zw;
          vec2 t = uv * ${(BED_TEX_SIZE - 1).toFixed(1)};
          vec2 i0 = floor(t), f = fract(t);
          vec2 u0 = (i0 + 0.5) / ${BED_TEX_SIZE.toFixed(1)};
          float s = 1.0 / ${BED_TEX_SIZE.toFixed(1)};
          float h00 = bedDecode(texture2D(uBedMap, u0));
          float h10 = bedDecode(texture2D(uBedMap, u0 + vec2(s, 0.0)));
          float h01 = bedDecode(texture2D(uBedMap, u0 + vec2(0.0, s)));
          float h11 = bedDecode(texture2D(uBedMap, u0 + vec2(s, s)));
          return mix(mix(h00, h10, f.x), mix(h01, h11, f.x), f.y);
        }

        void main() {
          // —— 绕石：衍射环、近石泛白、石后流速加成 ——
          float ring = 0.0, foam = 0.0, boost = 0.0;
          vec2 ringGrad = vec2(0.0);
          for (int i = 0; i < 16; i++) {
            vec4 rk = uRocks[i];
            if (rk.z < 0.0) continue;
            vec2 dv = vWorld.xz - rk.xy;
            float d = max(length(dv), 1e-3);
            float rr = rk.z;
            float phase = d * 13.0 - uTime * (2.5 + vSpeed * 2.0);
            float att = exp(-max(d - rr, 0.0) * 1.1) * smoothstep(rr * 0.7, rr + 0.25, d);
            ring += sin(phase) * att * 0.5;
            ringGrad += (dv / d) * (13.0 * cos(phase) - 1.1 * sin(phase) * step(rr, d)) * att * 0.5;
            foam += smoothstep(rr + 0.7, rr * 0.9, d) * 0.9;
            foam += smoothstep(rr + 0.55, rr * 0.85, d) * (0.45 + 0.55 * vnoise(vec2(d * 9.0 - uTime * 1.6, atan(dv.y, dv.x) * 2.0)));
            boost += exp(-max(d - rr, 0.0) * 0.9) * 0.8;
          }

          // —— 涉水者：足下药环外扩 + 近身泛白（虎行于涧，步步生涟） ——
          if (uWader.w > 0.001) {
            vec2 dv = vWorld.xz - uWader.xy;
            float d = max(length(dv), 1e-3);
            float phase = d * 16.0 - uTime * 5.0;
            float att = exp(-d * 0.85) * uWader.w;
            ring += sin(phase) * att;
            ringGrad += (dv / d) * (16.0 * cos(phase)) * att;
            foam += smoothstep(0.9, 0.2, d) * 0.35 * uWader.w;
            boost += exp(-d * 0.7) * 0.5 * uWader.w;
          }

          // —— 足下涟漪：每只踏水的脚独立生环 + 遇石衍射（虎步生涟，步步清晰）——
          for (int i = 0; i < 8; i++) {
            vec4 fr = uFootRipples[i];
            if (fr.z < 0.001) continue;
            float age = fr.w;
            float radius = age * 2.4;                 // 涟漪随时间外扩
            vec2 dv = vWorld.xz - fr.xy;
            float d = max(length(dv), 1e-3);
            float phase = (d - radius) * 17.0;        // 以扩散前缘为波峰
            float att = exp(-abs(d - radius) * 1.4) * fr.z * smoothstep(2.4, 0.4, age);
            ring += sin(phase) * att;
            ringGrad += (dv / d) * (17.0 * cos(phase)) * att;
            foam += smoothstep(radius + 0.5, radius - 0.2, d) * 0.4 * fr.z * smoothstep(2.4, 0.4, age);
            boost += exp(-abs(d - radius) * 1.0) * 0.5 * fr.z * smoothstep(2.4, 0.4, age);
          }

          // —— 波纹场：细波法线，随流速推移（v=Q/宽；遇石再加速）——
          float spd = vSpeed * (1.0 + boost);
          float across = vUv.x;
          float bank = min(across, 1.0 - across) * 2.0;          // 0 = 岸 → 1 = 涧心
          // uv.v 已改为米制弧长；沿流空间频率按旧 t*40 标度折算（flowCoef），世界空间波长与推移速度不变
          float flow = vUv.y * ${flowCoef} - ${WATER_PHASE_WRAP ? `mod(uTime * spd * 0.6, ${WATER_NOISE_PERIOD.toFixed(1)})` : `uTime * spd * 0.6`};
          vec2 fuv = vec2(across * 2.2, flow);
          float h0 = rip(fuv) + ring * 0.3;
          float e = 0.05;
          float hx = rip(fuv + vec2(e, 0.0)) - rip(fuv - vec2(e, 0.0));
          float hz = rip(fuv + vec2(0.0, e)) - rip(fuv - vec2(0.0, e));
          // 细波法线 + 绕石/涟漪梯度 + 顶点波形解析法线：三路斜率直接相加。
          // 涟漪项仍在位移之后参与（ring/ringGrad 由 fragment 侧计算），相位不被顶点位移破坏；
          // uWaveAmp=0 时 vWaveN=(0,1,0)，第三项恒为 0，与基线法线完全一致。
          vec3 N = normalize(vec3(-hx * 1.0 - ringGrad.x * 0.12 + vWaveN.x / max(vWaveN.y, 1e-3),
                                  1.0,
                                  -hz * 1.0 - ringGrad.y * 0.12 + vWaveN.z / max(vWaveN.y, 1e-3)));

          // —— 清溪见底：透过水看到的卵石涧床，随波折射微晃 ——
          float pedge;
          float pid = pebbles(vWorld.xz * 5.5 + N.xz * 0.6, pedge);
          vec3 bed = mix(vec3(0.58, 0.55, 0.48), vec3(0.80, 0.77, 0.68), pid);
          bed *= 0.78 + 0.22 * smoothstep(0.0, 0.22, pedge);     // 石缝压暗
          bed = mix(bed, vec3(0.50, 0.56, 0.44), smoothstep(0.75, 1.0, pid) * 0.5); // 零星青苔石

          // —— 水深分层：烘焙涧底高程（与 groundHeight 同源）+ 微地形 → 浅滩/深槽相间 ——
          float deepF;
          if (uUseBed < 0.5) {
            deepF = smoothstep(0.0, 0.8, bank);   // 回滚短路：不采样涧底图，退回原始横剖面近似
          } else {
            float micro = (vnoise(vWorld.xz * 1.35) - 0.5) * 0.34
                        + (vnoise(vWorld.xz * 3.70 + 19.0) - 0.5) * 0.14; // 涧底起伏 ±0.24
            float realDepth = clamp(vWorld.y - (bedHeight(vWorld.xz) + micro), 0.0, 1.2);
            float shore = smoothstep(0.0, 0.55, bank);   // 0 = 水线 → 1 = 离岸
            deepF = 1.0 - exp(-realDepth * (0.30 + 0.70 * shore) * 1.6);
          }

          // —— 水色：浅处透底见卵石，深处滤红端泛青碧 ——
          vec3 body = mix(uShallowCol, uDeepCol, deepF);
          body *= vec3(mix(1.0, 0.46, deepF), mix(1.0, 0.93, deepF), mix(1.0, 0.96, deepF)); // 水体吸收
          float seeBed = clamp((1.0 - deepF) * 1.60 - 0.15, 0.0, 1.0);
          vec3 col = mix(body, bed, seeBed * 0.75) * (0.92 + h0 * 0.14);

          // —— 线描水纹：顺流的细长笔线，急处密而亮、缓处疏 ——
          float warp = vnoise(vec2(flow * 0.55, across * 3.0)) * 1.3;
          float ln = vnoise(vec2(across * 24.0 + warp, flow * 0.85));
          float lines = smoothstep(0.60, 0.635, ln) * smoothstep(0.70, 0.665, ln);
          float ln2 = vnoise(vec2(across * 42.0 - warp, flow * 1.5 + 9.0));
          lines += smoothstep(0.66, 0.685, ln2) * smoothstep(0.73, 0.705, ln2) * 0.6;
          float ln3 = vnoise(vec2(across * 60.0 + warp * 0.5, flow * 2.2 + 21.0));
          lines += smoothstep(0.68, 0.70, ln3) * smoothstep(0.74, 0.72, ln3) * 0.45;
          col = mix(col, vec3(0.96, 0.95, 0.90), clamp(lines, 0.0, 1.0) * (0.35 + 0.45 * deepF) * clamp(spd * 0.55, 0.35, 1.0));

          // —— 天光与日光：方向性天穹反射（reflect(-V,N).y 梯度）+ 菲涅尔 + 随视角扫过的高光带 ——
          vec3 V = normalize(cameraPosition - vWorld);
          vec3 L = normalize(uSunDir);
          vec3 Rf = reflect(-V, N);
          vec3 sky = mix(uSkyBottom, uSkyTop, smoothstep(-0.18, 0.62, Rf.y)); // 地平线 → 天顶
          float fres = pow(1.0 - max(dot(V, N), 0.0), 3.0);
          col = mix(col, sky, 0.06 + fres * 0.5);
          float sunUp = smoothstep(-0.06, 0.16, L.y);   // 日没地平线即熄
          float ndh = max(dot(reflect(-L, N), V), 0.0);
          float spec = pow(ndh, 160.0) * (1.0 + boost);   // 碎金核心
          float sheen = pow(ndh, 14.0) * 0.26;            // 宽幅高光带：转头即扫过水面
          col += (spec * vec3(1.0, 0.96, 0.82) + sheen * sky * (0.45 + 0.55 * fres)) * sunUp;

          // —— 白沫：拍岸一线 + 绕石泛白 ——
          float lap = smoothstep(0.11, 0.02, bank + (vnoise(vec2(flow * 3.0, across * 5.0)) - 0.5) * 0.09);
          foam = clamp(foam * 0.8 + lap * 0.55, 0.0, 1.0);
          col = mix(col, vec3(0.96, 0.97, 0.95), foam * 0.75);

          // ── environment-7：岸线泡沫带 + 急流波峰白帽 ──
          // 带宽 vFoamW 由 aHalfW 折算成 UV，使窄处与宽处的泡沫带世界宽度一致（约 WATER_FOAM_W 米）；
          // 噪声沿 flow 推移，泡沫随水流破碎；uWaveAmp=0 时两项恒为 0，画面与基线一致。
          float bankDist = bank * 0.5;                       // 0 = 岸线，1 = 涧心
          float bandMask = 1.0 - smoothstep(0.0, vFoamW, bankDist);
          float fn = vnoise(vec2(across * 9.0, flow * 7.0)) * 0.65
                   + vnoise(vec2(across * 21.0 + 5.0, flow * 15.0)) * 0.35;
          float shoreFoam = bandMask * (0.25 + 0.75 * fn) * clamp(spd * 0.55, 0.25, 1.0) * uWaveAmp;
          float whitecap = smoothstep(0.40, 0.88, vCrest) * clamp((spd - 0.95) * 1.1, 0.0, 1.0) * uWaveAmp;
          float newFoam = clamp(shoreFoam * 0.95 + whitecap * 0.80, 0.0, 1.0);
          col = mix(col, vec3(0.957, 0.969, 0.973), newFoam * 0.80); // 0xf4f7f8 冷白泡沫
          // 浅滩水薄（低不透明度 → 透底见石），深槽水厚（高不透明度 → 水体泛青）
          float alpha = (mix(0.46, 0.88, deepF) + fres * 0.10 + foam * 0.28 + newFoam * 0.22) * smoothstep(0.0, 0.06, bank);
          gl_FragColor = vec4(col * uTint, clamp(alpha, 0.0, 0.9));
        }`,
    });
    const water = new THREE.Mesh(geo, mat);
    // 透明排序：水面(5) 在石上雪壳/半透明竹枝(6) 之前，避免互相穿插（回滚 WATER_SORT_ORDER=false → 2）
    water.renderOrder = WATER_SORT_ORDER ? 5 : 2;
    this.scene.add(water);
    this.water = water;
  }

  _buildRocks() {
    this._allStones = []; // g28：收集全部石块，供落座审计
    _holeAxisAngles.length = 0; // 清空上一轮孔轴夹角记录（监工 summary 用）
    const rand = makeRandom(99);
    // ── 斧劈皴拼版贴图（rocks_taihu.png）：加载后按 ROCK_TEX_LIGHTEN 减乘色 ──
    // 监工：原深色贴图直接乘顶点色，把水边石整体压成深褐近黑，青绿/青蓝矿物色显不出来。
    // 处理 = 逐像素"去褐偏(保留少量笔触色相) + 抬暗部"，笔触保留、底色变浅，顶点色得以显色。
    // 回滚：ROCK_TEX_LIGHTEN = false → 原样贴图直接乘色。
    const rockTex = new THREE.TextureLoader().load("assets/textures/rocks_taihu.png", (tex) => {
      if (!ROCK_TEX_LIGHTEN || !tex.image) return;
      try {
        const img = tex.image;
        const w = img.naturalWidth || img.width || 0;
        const h = img.naturalHeight || img.height || 0;
        if (w <= 0 || h <= 0) return;
        const cv = document.createElement("canvas");
        cv.width = w; cv.height = h;
        const ctx = cv.getContext("2d");
        ctx.drawImage(img, 0, 0);
        const id = ctx.getImageData(0, 0, w, h);
        const d = id.data;
        for (let i = 0; i < d.length; i += 4) {
          const r0 = d[i], g0 = d[i + 1], b0 = d[i + 2];
          const lum = 0.299 * r0 + 0.587 * g0 + 0.114 * b0;
          const r = lum + (r0 - lum) * ROCK_TEX_HUE_KEEP; // 去深褐底色对青绿的污染
          const g = lum + (g0 - lum) * ROCK_TEX_HUE_KEEP;
          const b = lum + (b0 - lum) * ROCK_TEX_HUE_KEEP;
          d[i]     = r + (255 - r) * ROCK_TEX_LIFT; // 抬暗部：笔触保留、整体提亮
          d[i + 1] = g + (255 - g) * ROCK_TEX_LIFT;
          d[i + 2] = b + (255 - b) * ROCK_TEX_LIFT;
        }
        ctx.putImageData(id, 0, 0);
        tex.image = cv;
        tex.needsUpdate = true;
      } catch (e) { /* 提亮失败退回原贴图，不阻断建场 */ }
    }, undefined, () => {
      // 贴图加载失败（404/解码异常）兜底：生成程序化浅石纹，保证顶点色（青绿三段）不被缺省黑贴图乘成近黑。
      // 回滚：本回调仅在加载失败时触发；贴图存在时走原提亮路径，画面不受影响。
      try {
        const FS = 256;
        const fcv = document.createElement("canvas");
        fcv.width = FS; fcv.height = FS;
        const fctx = fcv.getContext("2d");
        const fid = fctx.createImageData(FS, FS);
        const fd = fid.data;
        for (let py = 0; py < FS; py++) {
          for (let px = 0; px < FS; px++) {
            const fi = (py * FS + px) * 4;
            const fn1 = vnoise2(px * 0.04, py * 0.04);
            const fn2 = vnoise2(px * 0.14 + 7.3, py * 0.14 - 3.1);
            const fn = fn1 * 0.6 + fn2 * 0.4;
            const fbase = 198 + fn * 42; // 浅石灰 198~240，保留笔触噪声
            fd[fi]     = fbase * 0.96;
            fd[fi + 1] = fbase;
            fd[fi + 2] = fbase * 1.02;
            fd[fi + 3] = 255;
          }
        }
        fctx.putImageData(fid, 0, 0);
        rockTex.image = fcv;
        rockTex.needsUpdate = true;
      } catch (e) { /* 仍失败：保持原贴图，不阻断建场 */ }
    });
    // Pages may deliver geometry seconds before the rock atlas. Let the
    // vertex colours show through until the loader replaces this white pixel.
    if (!rockTex.image) {
      const white = document.createElement('canvas');
      white.width = white.height = 1;
      const ctx = white.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, 1, 1);
      rockTex.image = white;
      rockTex.needsUpdate = true;
    }
    rockTex.colorSpace = THREE.SRGBColorSpace;
    rockTex.anisotropy = 4;
    rockTex.wrapS = rockTex.wrapT = THREE.RepeatWrapping; // V4 补的 box 投影 uv 超出 [0,1] 时平铺，斧劈皴笔触不拉伸
    // 贴图 × 顶点色（基础灰阶 + recolorByWater 的湿/干/雪三段，见 environment-6）
    // recolorByWater 在 placeStone 内对每块石（含 V4 全部石头）摆放落定后调用，覆盖无遗漏。
    const rockMat = new THREE.MeshStandardMaterial({ map: rockTex, vertexColors: true, roughness: 0.95 });
    const facetMat = new THREE.MeshStandardMaterial({ map: rockTex, vertexColors: true, roughness: 0.95, flatShading: true });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf6f8f6, roughness: 1 });

    // 立一块石：s = 底宽，targetH = 总高；一律下沉 1/3 入土（立石生根）
    // pose: "lay" = 横卧于地；{x,z} = 斜倚倾角；null = 端庄直立
    let _lastPlacedRock = null; // 监工：最近放置的石引用（供主石相机取景定位）
    const placeStone = (x, z, s, targetH, geo, mat, pose = null) => {
      const y = groundHeight(x, z);
      const sy = targetH / geo.userData.height;
      const rock = new THREE.Mesh(geo, mat);
      rock.scale.set(s, sy, s);
      rock.rotation.y = rand() * Math.PI * 2;
      // 先放到地面，旋转定稿后再按石身落座。旧的 targetH/3 下沉会把石心埋进土里，
      // 溪涧视角只看见上半截，看起来像悬在半空。
      rock.position.set(x, y, z);
      if (pose === "lay") {
        rock.rotation.z = Math.PI / 2 + (rand() - 0.5) * 0.15;
      } else if (pose) {
        rock.rotation.x = pose.x; rock.rotation.z = pose.z;
      }
      if (!ROCK_BODY_SEAT) {
        rock.position.y = y - ROCK_BODY_BURY;
      }
      // ── 孔轴定向（监工最高优先级）：有孔石把局部 +X 孔轴扇形中心转向溪心，孔轴朝向溪面/观者一侧 ──
      // 局部 +X 经 rotation.y=θ 指向 (cosθ,0,-sinθ)；令其等于溪向 → θ=atan2(-溪向z, 溪向x)。
      // 卧石不定向（放倒后孔轴变竖直，无法透景）；主石已由 layIdx 保证直立。
      // 回滚：TAIHU_V4_AXIS_FIX = false → 不进入，rotation.y 保持随机（g17）。
      if (TAIHU_V4_AXIS_FIX && geo.userData.holeAxisLocal && pose !== "lay") {
        const q = streamQuery(x, z);
        const tsx = q.cx - x, tsz = q.cz - z;
        const tl = Math.sqrt(tsx * tsx + tsz * tsz) || 1;
        rock.rotation.y = Math.atan2(-tsz / tl, tsx / tl);
      }
      if (ROCK_BODY_SEAT) this._seatRockOnGround(rock);
      rock.castShadow = rock.receiveShadow = true;
      this.scene.add(rock);
      this._allStones.push(rock); // g28：登记石块供落座审计
      _lastPlacedRock = rock; // 监工：记录最近放置的石，供主石相机取景引用
      // 顺石面的积雪壳：随机约 3/4 的石有雪，卧石不覆（壳为子节点，随石缩放倾侧）
      if (!INK_WASH_ROCKS && pose !== "lay" && rand() < 0.75) {
        const sg = snowCrust(geo, rand);
        if (sg) {
          const snow = new THREE.Mesh(sg, snowMat);
          snow.receiveShadow = true;
          // 透明排序：雪壳排在水面(5)之后，避免与涧水互相穿插（回滚 WATER_SORT_ORDER=false 即回 0）
          if (WATER_SORT_ORDER) snow.renderOrder = 6;
          rock.add(snow);
        }
      }
      // ── 溪石湿度分色（environment-6）：必须在 position/rotation/scale 与雪壳都落定之后执行 ──
      // 用世界矩阵把局部顶点投到世界坐标，再按"相对水面/地面的高度"重算顶点色；早调用会整体错位。
      // 回滚：ROCK_WATER_RECOLOR = false → 跳过本调用，石头保持 taihuGeometry 的基础灰阶顶点色。
      if (ROCK_WATER_RECOLOR) {
        rock.updateWorldMatrix(true, false);
        recolorByWater(geo, rock.matrixWorld);
      }
      // ── 网格射线自检汇总（监工：渲染网格孔命中数 + 石世界尺寸/距溪距离）──
      if (geo.userData.meshHoleHits && geo.userData.meshHoleHits.length > 0) {
        const hits = geo.userData.meshHoleHits;
        const openCount = hits.filter((h) => h === 0).length;
        const wW = s * (geo.userData.diag ? geo.userData.diag.bboxW : 1);
        const q = streamQuery(x, z);
        _meshRayInfo.push("石(" + x.toFixed(1) + "," + z.toFixed(1) + ") 世界H=" + targetH.toFixed(2) + " W=" + wW.toFixed(2) + " 距溪=" + q.d.toFixed(2) + " 网格孔命中=[" + hits.join(",") + "] 透空=" + openCount + "/" + hits.length);
      }
      // ── 数值自检（监工g17）：有孔石世界高宽比（scale 落定后）──
      if (geo.userData.taihuV4 && geo.userData.diag && geo.userData.diag.tunnelEmpty.length > 0) {
        const wW = s * geo.userData.diag.bboxW;
        const wH = targetH;
        console.log(`[placeStone] 有孔石 world H/W=${(wH / Math.max(wW, 1e-6)).toFixed(2)} (H=${wH.toFixed(2)} W=${wW.toFixed(2)})`);
      }
      // ── 数值自检（监工）：孔世界直径/石宽 + 孔轴-溪心夹角分布 ──
      if (TAIHU_V4_AXIS_FIX && geo.userData.holeAxisLocal && geo.userData.holeRadiusAvg > 0) {
        const wk = geo.userData.widthNorm || 1;
        const holeWorldD = 2 * geo.userData.holeRadiusAvg * wk * s;
        const stoneWorldW = TAIHU_V4_WIDTH * s;
        const q = streamQuery(x, z);
        const tsx = q.cx - x, tsz = q.cz - z;
        const tl = Math.sqrt(tsx * tsx + tsz * tsz) || 1;
        const axX = Math.cos(rock.rotation.y), axZ = -Math.sin(rock.rotation.y);
        const dot = (axX * tsx + axZ * tsz) / tl;
        const angDeg = Math.acos(THREE.MathUtils.clamp(dot, -1, 1)) * 180 / Math.PI;
        _holeAxisAngles.push(angDeg); // 监工：逐块收集，供 _buildRocks 末尾 summary
        // 监工：孔口世界坐标/朝向（字符串拼接，不用模板串）
        const holeFrac = geo.userData.holeYFracs ? Math.max(...geo.userData.holeYFracs) : 0.52;
        const mouthX = rock.position.x + axX * stoneWorldW * 0.5;
        const mouthY = rock.position.y + holeFrac * targetH;
        const mouthZ = rock.position.z + axZ * stoneWorldW * 0.5;
        const axThickW = (geo.userData.diag && geo.userData.diag.axialThick ? geo.userData.diag.axialThick : 0) * s;
        _holeMouthInfo.push("孔口世界坐标(" + mouthX.toFixed(2) + ", " + mouthY.toFixed(2) + ", " + mouthZ.toFixed(2) + ") 朝向(" + axX.toFixed(2) + ", 0.00, " + axZ.toFixed(2) + ") 与溪心夹角" + angDeg.toFixed(1) + "° 孔世界直径" + holeWorldD.toFixed(2) + " 孔口Y占石高" + holeFrac.toFixed(2) + " 孔径/石高=" + (holeWorldD / Math.max(targetH, 1e-6)).toFixed(2) + " 轴向厚" + axThickW.toFixed(2));
        console.log(`[taihuAxis] 孔Ø/石宽=${(holeWorldD / Math.max(stoneWorldW, 1e-6)).toFixed(2)} (孔Ø=${holeWorldD.toFixed(2)} 石宽=${stoneWorldW.toFixed(2)}) 孔轴-溪心夹角=${angDeg.toFixed(1)}° 扇形张角=${((geo.userData.holeSpread || 0) * 180 / Math.PI).toFixed(0)}°`);
      }
    };

    // 小山石：涧边点景 —— 底部粗、多棱面（flatShading）、轮廓不规则，杜绝方棱锥
    const obstacles = []; // 岩石刚体碰撞圈（虎行走/捕猎绕行用）
    const nearWater = [];
    if (INK_WASH_ROCKS) {
      const _placeClusterStone = (x, z, s, hFrac, pose) => {
        placeStone(x, z, s, s * hFrac,
          taihuGeometry(rand() * 100, { stretch: 1.3, flareK: 1.0, flareFrom: 0.35, waist: 0.2 }),
          INK_WASH_FACET_ROCKS ? facetMat : rockMat, pose);
        if (s >= 0.5) obstacles.push({ x, z, r: s * 1.05 });
        const q = streamQuery(x, z);
        if (q.d < q.halfW + 1.2) nearWater.push({ x, z, r: s * 1.15 });
      };
      for (let node = 0; node < (INK_WASH_FACET_ROCKS ? 14 : 7); node++) {
        const t = INK_WASH_FACET_ROCKS ? 0.03 + node * 0.068 + rand() * 0.02 : 0.07 + node * 0.13 + rand() * 0.03;
        const p = streamCurve.getPointAt(t);
        const tan = streamCurve.getTangentAt(t);
        const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
        const sideSign = node % 2 === 0 ? 1 : -1;
        const hw = halfWidthAt(t);
        const mainS = INK_WASH_FACET_ROCKS ? 0.9 + rand() * 0.9 : 0.85 + rand() * 0.45;
        const mainOff = hw + 0.35 + rand() * 0.5;
        const mx = p.x + side.x * sideSign * mainOff;
        const mz = p.z + side.z * sideSign * mainOff;
        const _inRabbitCore = RABBIT_CORE_CLEAR && Math.hypot(mx - RABBIT_HOME_X, mz - RABBIT_HOME_Z) < RABBIT_CORE_R;
        if (!_inRabbitCore) {
          _placeClusterStone(mx, mz, mainS, 1.25 + rand() * 0.2, null);
          const auxCount = INK_WASH_FACET_ROCKS ? 2 + Math.floor(rand() * 3) : 1 + Math.floor(rand() * 3);
          for (let a = 0; a < auxCount; a++) {
            const ang = (a / Math.max(auxCount, 1)) * Math.PI * 2 + rand() * 0.6;
            const dist = mainS * (0.85 + rand() * 0.35);
            _placeClusterStone(mx + Math.cos(ang) * dist, mz + Math.sin(ang) * dist,
              mainS * (INK_WASH_FACET_ROCKS ? 0.38 + rand() * 0.28 : 0.55 + rand() * 0.2), 1.15 + rand() * 0.25,
              { x: Math.sin(ang) * 0.14, z: -Math.cos(ang) * 0.14 });
          }
        }
        const pebCount = _inRabbitCore ? 2 + Math.floor(rand() * 2) : (INK_WASH_FACET_ROCKS ? 5 + Math.floor(rand() * 4) : 3 + Math.floor(rand() * 3));
        for (let b = 0; b < pebCount; b++) {
          const toward = 0.55 + rand() * 0.5;
          _placeClusterStone(mx - side.x * sideSign * toward * mainS + (rand() - 0.5) * 0.8,
            mz - side.z * sideSign * toward * mainS + (rand() - 0.5) * 0.8,
            _inRabbitCore ? Math.min(0.45, 0.18 + rand() * 0.27) : (INK_WASH_FACET_ROCKS ? 0.18 + rand() * 0.34 : 0.28 + rand() * 0.3), 0.85 + rand() * 0.25, null);
        }
      }
    } else {
      for (let i = 0; i < 26; i++) {
        const t = rand();
        const p = streamCurve.getPointAt(t);
        const sideSign = rand() > 0.5 ? 1 : -1;
        const off = 0.55 + rand() * 1.5;
        const x = p.x + sideSign * off;
        const z = p.z + (rand() - 0.5) * 3;
        const s = 0.35 + rand() * 0.75;
        placeStone(x, z, s, s * (1.6 + rand() * 0.8),
          taihuGeometry(rand() * 100, { stretch: 1.3, flareK: 1.0, flareFrom: 0.35, waist: 0.2 }),
          (TAIHU_V2 || TAIHU_V3) ? rockMat : facetMat);
        if (s >= 0.5) obstacles.push({ x, z, r: s * 1.05 });
        const q = streamQuery(x, z);
        if (q.d < q.halfW + 1.2) nearWater.push({ x, z, r: s * 1.15 });
      }
    }
    this.streamRocks = nearWater.slice(0, 16); // 供水 shader 绕石波纹用

    // 大山石：龙安寺式组石 —— 两组（3 块 / 2 块），粗者端庄为主、细者斜倚为配；
    // 每组随机挑一块横卧于地，布局错落、不作对称
    // 监工：主石组移至溪畔（孔轴朝溪心 → 近景可透景）。回滚 AXIS_FIX=false → 原远岸位置。
    const groups = INK_WASH_FACET_ROCKS
      ? [[7.25, 1.7, 4.0, 9], [-6.5, 19, 2.3, 7]]
      : (TAIHU_V4_AXIS_FIX
      ? [[6.0, -28, 4.0, 3], [-6.5, 15, 2.3, 2]]
      : [[-21, -27, 3.1, 3], [17, 21, 2.3, 2]]);
    this._group1Stones = []; // 第一组全部石引用+相对偏移，供整组同移
    for (const [gx, gz, gs, n] of groups) {
      const layIdx = TAIHU_V4_AXIS_FIX && n > 1 ? 1 + Math.floor(rand() * (n - 1)) : Math.floor(rand() * n);
      for (let k = 0; k < n; k++) {
        const main = k === 0;
        const guestIdx = k - 1;
        const guestAngles = [Math.PI * 0.72, Math.PI * 1.28];
        const guestHFracs = [0.62, 0.45];
        const a = main ? 0 : (guestAngles[guestIdx] || (INK_WASH_FACET_ROCKS ? 2.1 + guestIdx * 1.7 : Math.PI));
        const d = main ? 0 : gs * (INK_WASH_FACET_ROCKS ? 0.62 + (guestIdx % 3) * 0.24 : 0.62);
        const s = main ? gs : (INK_WASH_FACET_ROCKS ? Math.max(0.28, gs * (0.55 - guestIdx * 0.09)) : gs * 0.55);
        const h = main ? (INK_WASH_FACET_ROCKS ? gs * 0.85 : gs * 1.35) : gs * (INK_WASH_FACET_ROCKS ? 0.78 : 1.15) * (guestHFracs[guestIdx] || 0.45);
        const geo = main
          ? taihuGeometry(rand() * 100, { stretch: 1.85, flareK: 0.5, waist: 0.56, holes: 1 })
          : taihuGeometry(rand() * 100, { stretch: 1.5, flareK: 0.3, waist: 0.34, holes: 2 });
        const lean = 0.16;
        const toMainX = main ? 0 : -Math.cos(a);
        const toMainZ = main ? 0 : -Math.sin(a);
        const pose = (k === layIdx && !TAIHU_V4_HOLE_STAND) ? "lay"
          : main ? null
          : { x: toMainZ * lean, z: -toMainX * lean };
        placeStone(gx + Math.cos(a) * d, gz + Math.sin(a) * d, s, h, geo, INK_WASH_FACET_ROCKS ? facetMat : rockMat, pose);
        const _obsEntry = { x: gx + Math.cos(a) * d, z: gz + Math.sin(a) * d, r: s * 1.05 };
        obstacles.push(_obsEntry);
        if (main && !this._mainStone) {
          this._mainStone = _lastPlacedRock;
          if (INK_WASH_FACET_ROCKS) shapeBaiqinTerrace(this._mainStone);
          // 主大石台修整：左侧突角削成斜坡 + 绕自身中心顺时针水平旋转（见 reshapeMainStoneForRockRotate）
          if (INK_WASH_FACET_ROCKS) reshapeMainStoneForRockRotate(this._mainStone);
          if (INK_WASH_FACET_ROCKS) this._baiqinBoulder = addBaiqinBoulder(this._mainStone);
          if (this._baiqinBoulder) {
            refineBaiqinMoundAndCun(this._mainStone, this._baiqinBoulder);
            this._allStones.push(this._baiqinBoulder);
            const {x,z}=this._baiqinBoulder.position;
            obstacles.push({x,z,r:1.32});
          }
          this._mainStoneObs = _obsEntry;
          // 碰撞圈跟随主石放置点一起绕中心转动
          if (INK_WASH_FACET_ROCKS) { this._mainStoneObs.x = this._mainStone.position.x; this._mainStoneObs.z = this._mainStone.position.z; }
          this._mainStoneH = h;
          this._mainStoneS = s;
        }
        const _sx = gx + Math.cos(a) * d, _sz = gz + Math.sin(a) * d;
        if (this._group1Stones.length < 3) this._group1Stones.push({ mesh: _lastPlacedRock, ox: _sx - gx, oz: _sz - gz, obs: _obsEntry, h });
      }
    }
    // ── 组群主客 summary ──
    if (this._group1Stones && this._group1Stones.length > 0) {
      const g0 = this._group1Stones[0];
      const parts = [];
      for (let gi = 0; gi < this._group1Stones.length; gi++) {
        const st = this._group1Stones[gi];
        const dist = Math.sqrt(st.ox * st.ox + st.oz * st.oz);
        parts.push("石" + gi + " h=" + st.h.toFixed(2) + " 偏移=(" + st.ox.toFixed(2) + "," + st.oz.toFixed(2) + ") 距主=" + dist.toFixed(2));
      }
      const guest0 = this._group1Stones[1], guest1 = this._group1Stones[2];
      const gapW = guest0 && guest1 ? Math.sqrt((guest0.ox - guest1.ox) ** 2 + (guest0.oz - guest1.oz) ** 2) : 0;
      console.log("[taihuGroupSummary] 第一组主客: 主h=" + g0.h.toFixed(2) + " 客间距>=" + (this._group1Stones[1] ? Math.sqrt(this._group1Stones[1].ox ** 2 + this._group1Stones[1].oz ** 2).toFixed(2) : "?") + " 谷宽=" + gapW.toFixed(2) + " | " + parts.join(" | "));
    }
    // ── 孔轴夹角 summary（监工：每块有孔石夹角数值 + 最大/平均，目标全部<30°）──
    if (_holeAxisAngles.length > 0) {
      const maxAng = Math.max(..._holeAxisAngles);
      const avgAng = _holeAxisAngles.reduce((a, b) => a + b, 0) / _holeAxisAngles.length;
      console.log(`[taihuAxisSummary] 有孔石=${_holeAxisAngles.length} 孔轴-溪心夹角逐块=[${_holeAxisAngles.map((a) => a.toFixed(1)).join(", ")}]° 最大=${maxAng.toFixed(1)}° 平均=${avgAng.toFixed(1)}°`);
    }
    // ── 孔口世界坐标/朝向 summary（监工：字符串拼接，不用模板串）──
    if (_holeMouthInfo.length > 0) {
      const mouthLines = _holeMouthInfo.join(" | ");
      console.log("[taihuHoleMouthSummary] 有孔石孔口=" + _holeMouthInfo.length + " 明细: " + mouthLines);
    }
    _holeMouthInfo.length = 0; // 供重复建场时复位
    // ── 网格射线自检 summary（监工：渲染网格孔命中数 + 主石世界尺寸/距溪距离）──
    if (_meshRayInfo.length > 0) {
      console.log("[taihuMeshRaySummary] 有孔石=" + _meshRayInfo.length + " 明细: " + _meshRayInfo.join(" | "));
    }
    _meshRayInfo.length = 0;
    this.rockObstacles = obstacles; // 全部岩石刚体碰撞圈（供虎等行走绕行）
    setSupportStones(this._allStones); // 岩石顶面作为虎/幼虎可站立面
  }

  /** g25 两机位硬编码相机（监工核实 ui.js：相机未挂入 scene，traverse isCamera 必找不到）。
   *  全景 cam(4,10,30) look(0,1.5,0)；溪涧 cam(-2,3.2,-20) look(2,0.2,8)。
   *  window.__dbg?.camera 只读可达，仅用于读取 aspect；位置/朝向用硬编码构造临时 PerspectiveCamera(42,aspect,0.1,300)。 */
  _buildAimCameras() {
    let aspect = 16 / 9;
    if (typeof window !== "undefined") {
      if (window.innerWidth && window.innerHeight) aspect = window.innerWidth / window.innerHeight;
      else {
        const dbg = window.__dbg && window.__dbg.camera;
        if (dbg && isFinite(dbg.aspect) && dbg.aspect > 0) aspect = dbg.aspect;
      }
    }
    const mk = (pos, look) => {
      const cam = new THREE.PerspectiveCamera(42, aspect, 0.1, 300);
      cam.position.set(pos[0], pos[1], pos[2]);
      cam.lookAt(look[0], look[1], look[2]);
      cam.updateMatrixWorld(true);
      return cam;
    };
    return [mk([4, 10, 30], [0, 1.5, 0]), mk([-2, 3.2, -20], [2, 0.2, 8])];
  }

  /** g25 主石取景：搬到两机位共同可见的溪畔前景（z>-20 且全景画面内），孔轴沿两相机连线方向。
   *  回滚：TAIHU_CAM_AIM = false → update 不调用本方法，主石保持原位（g23 行为）。 */
  _calibrateMainStoneG25() {
    if (!TAIHU_CAM_AIM || !this._mainStone) return;
    // 兔子清场：INK_WASH_FACET 下主石组留在兔窝对岸 (7.25,1.7)，禁止搬到兔子旁
    if (RABBIT_CORE_CLEAR && INK_WASH_ROCKS && INK_WASH_FACET_ROCKS) return;
    const rock = this._mainStone;
    const cams = this._buildAimCameras();
    const stoneH = this._mainStoneH || 4;
    // 两相机连线方向（XZ 单位向量）：全景(4,30) → 溪涧(-2,-20)
    const p0 = cams[0].position, p1 = cams[1].position;
    const lx = p1.x - p0.x, lz = p1.z - p0.z;
    const ll = Math.sqrt(lx * lx + lz * lz) || 1;
    const axisX = lx / ll, axisZ = lz / ll;
    const holeAxisWorld = new THREE.Vector3(axisX, 0, axisZ); // g40：双视角等角排序用（与 camAim 后孔轴方向一致）
    // 候选点：沿溪岸采样，限 z∈[-14,8]（溪畔前景带，z>-20 且全景画面内），要求落两机位视锥内、贴岸不堵溪
    // g26：横向偏移必须容纳主石世界半宽（监工：offset>=hw+石半宽+0.5，石体完整落岸不压溪不半沉）
    if (!rock.geometry.boundingBox) rock.geometry.computeBoundingBox();
    const _gb = rock.geometry.boundingBox;
    const stoneHalfW = Math.max(_gb.max.x - _gb.min.x, _gb.max.z - _gb.min.z) / 2 * rock.scale.x;
    const candidates = [];
    for (let t = 0.0; t <= 1.0; t += 0.02) {
      const p = streamCurve.getPointAt(t);
      if (p.z < -14 || p.z > 8) continue;
      const tan = streamCurve.getTangentAt(t);
      const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      const hw = halfWidthAt(t);
      for (const sgn of [1, -1]) {
        const _extras = CAM_AIM_BANK_FIX ? [3.0, 4.5, 6.0, 7.5] : [2.2];
        for (const extra of _extras) {
        const off = hw + stoneHalfW + extra;
        const cx = p.x + side.x * sgn * off;
        const cz = p.z + side.z * sgn * off;
        if (RABBIT_CORE_CLEAR && Math.hypot(cx - RABBIT_HOME_X, cz - RABBIT_HOME_Z) < RABBIT_CAM_AIM_MIN_DIST) continue;
        const cand = new THREE.Vector3(cx, groundHeight(cx, cz), cz);
        let inAll = true;
        for (const cam of cams) {
          const ndc = cand.clone().project(cam);
          if (Math.abs(ndc.x) > CAM_AIM_NDC_MARGIN || Math.abs(ndc.y) > CAM_AIM_NDC_MARGIN || ndc.z > 1 || ndc.z < -1) { inAll = false; break; }
        }
        if (!inAll) continue;
        // 距两相机连线垂直距离：越小，孔轴沿连线时与两视线夹角越小
        const distLine = Math.abs((cx - p0.x) * axisZ - (cz - p0.z) * axisX);
        let maxAng25 = 0;
        if (TAIHU_CAM_AIM_BISECT) {
          for (const cam of cams) {
            const cp = cam.getWorldPosition(new THREE.Vector3());
            const toC = new THREE.Vector3().subVectors(cp, cand).normalize();
            let a1 = THREE.MathUtils.radToDeg(holeAxisWorld.angleTo(toC));
            a1 = Math.min(a1, 180 - a1);
            if (a1 > maxAng25) maxAng25 = a1;
          }
        }
        const ndcP = cand.clone().project(cams[0]);
        const ndcS = cand.clone().project(cams[1]);
        const absNdcPx = Math.abs(ndcP.x);
        if (absNdcPx < 0.35 || absNdcPx > 0.85) continue;
        if (Math.abs(ndcS.x) > 0.90) continue;
        const _mq = streamQuery(cx, cz);
        const _edgeClear = _mq.d - _mq.halfW - stoneHalfW;
        if (_edgeClear < 2.5) continue;
        let _obsOk = true;
        for (const obs of this.rockObstacles) {
          if (this._group1Stones.some(gs => gs.obs === obs)) continue;
          const _od = Math.sqrt((cx - obs.x) ** 2 + (cz - obs.z) ** 2);
          if (_od < obs.r + stoneHalfW + 1.5) { _obsOk = false; break; }
        }
        if (!_obsOk) continue;
        const _ghC = groundHeight(cx, cz);
        let _gHMax = -Infinity, _gHMin = Infinity;
        for (const [dx4, dz4] of [[stoneHalfW,0],[-stoneHalfW,0],[0,stoneHalfW],[0,-stoneHalfW]]) {
          const _gh4 = groundHeight(cx + dx4, cz + dz4);
          if (_gh4 > _gHMax) _gHMax = _gh4;
          if (_gh4 < _gHMin) _gHMin = _gh4;
        }
        if (_gHMax - _gHMin > 0.8) continue;
        let guestOk = true;
        for (let gi = 1; gi < this._group1Stones.length; gi++) {
          const st = this._group1Stones[gi];
          const gq = streamQuery(cx + st.ox, cz + st.oz);
          if (gq.d - gq.halfW - stoneHalfW * 0.55 < 2.5) { guestOk = false; break; }
        }
        if (!guestOk) continue;
        let _guestEdgeMin = Infinity;
        for (let gi = 1; gi < this._group1Stones.length; gi++) {
          const st = this._group1Stones[gi];
          const gq2 = streamQuery(cx + st.ox, cz + st.oz);
          const _gec = gq2.d - gq2.halfW - stoneHalfW * 0.55;
          if (_gec < _guestEdgeMin) _guestEdgeMin = _gec;
        }
        let _minObsDist = Infinity;
        for (const obs of this.rockObstacles) {
          if (this._group1Stones.some(gs => gs.obs === obs)) continue;
          const _od2 = Math.sqrt((cx - obs.x) ** 2 + (cz - obs.z) ** 2);
          if (_od2 < _minObsDist) _minObsDist = _od2;
        }
        candidates.push({ pos: cand, distLine, maxAng25, ndcPx: ndcP.x, ndcPy: ndcP.y, ndcSx: ndcS.x, edgeClear: _edgeClear, guestEdgeMin: _guestEdgeMin, minObsDist: _minObsDist, groundDiff: _gHMax - _gHMin });
      }
      }
    }
    const _sideCandCount = candidates.length;
    if (candidates.length === 0) {
      const _eD = [3.0,4.5,6.0,7.5].map(e => e + ":0").join(",");
      console.log("[taihuCamAimG25] 离溪空地无合格候选(各档合格数 " + _eD + ")，主石保持原位");
      return;
    }
    if (TAIHU_CAM_AIM_BISECT) {
      candidates.sort((a, b) => Math.abs(a.edgeClear - 3.5) - Math.abs(b.edgeClear - 3.5) || a.maxAng25 - b.maxAng25);
    } else {
      candidates.sort((a, b) => a.distLine - b.distLine);
    }
    const _bestCand = candidates[0];
    console.log("[taihuStoneMove] xz=(" + _bestCand.pos.x.toFixed(2) + "," + _bestCand.pos.z.toFixed(2) + ") 全景ndc=(" + _bestCand.ndcPx.toFixed(3) + "," + _bestCand.ndcPy.toFixed(3) + ") 溪涧ndcx=" + _bestCand.ndcSx.toFixed(3) + " maxAng25=" + _bestCand.maxAng25.toFixed(1) + " edgeClear主=" + _bestCand.edgeClear.toFixed(2) + " 客edgeClearMin=" + _bestCand.guestEdgeMin.toFixed(2) + " 距最近非本组石=" + _bestCand.minObsDist.toFixed(2) + " 地面高差=" + _bestCand.groundDiff.toFixed(2) + " 候选总数=" + candidates.length + " 偏侧候选数=" + _sideCandCount);
    const target = _bestCand.pos;
    const gy = groundHeight(target.x, target.z);
    const originX = rock.position.x, originZ = rock.position.z;
    rock.position.set(target.x, gy - CAM_AIM_SEAT_BURY, target.z);
    if (this._mainStoneObs) { this._mainStoneObs.x = target.x; this._mainStoneObs.z = target.z; }
    // 孔轴沿两相机连线：局部 +X 经 rotation.y=θ 指向 (cosθ,0,-sinθ)，令其平行 (axisX,0,axisZ)
    rock.rotation.y = Math.atan2(-axisZ, axisX);
    rock.updateWorldMatrix(true, false);
    // ── g27 纵向落座（监工最高优先级）：先 Box3 量 bbox，再调 position.y 使 bboxMin.y = gy - 0.15 ──
    // 根因：g26 下沉 targetH/3，石体下半沉入地下（IE快照 bboxMin.y=-1.82 < groundHeight=0.29，沉 2.11）。
    // 回滚：CAM_AIM_SEAT_FIX = false → 保持 g26 下沉 1/3（一键还原）。
    const seatY0 = rock.position.y;
    let seatMinY0 = 0;
    {
      const bb0 = new THREE.Box3().setFromObject(rock);
      seatMinY0 = bb0.min.y;
      if (CAM_AIM_SEAT_FIX) {
        rock.position.y += (gy - CAM_AIM_SEAT_BURY) - bb0.min.y;
        rock.updateWorldMatrix(true, false);
      }
    }
    // ── 整组同移：客石按同一delta平移并逐块Box3复算落座+obstacles同步 ──
    const _gdx = target.x - originX, _gdz = target.z - originZ;
    console.log("[taihuGroupMove] 捕获块数=" + (this._group1Stones ? this._group1Stones.length : 0) + " dx=" + _gdx.toFixed(3) + " dz=" + _gdz.toFixed(3));
    if (this._group1Stones && this._group1Stones.length > 0) {
      for (let gi = 1; gi < this._group1Stones.length; gi++) {
        const st = this._group1Stones[gi];
        if (!st.mesh) continue;
        const _bx = st.mesh.position.x, _bz = st.mesh.position.z;
        st.mesh.position.x += _gdx;
        st.mesh.position.z += _gdz;
        const gyG = groundHeight(st.mesh.position.x, st.mesh.position.z);
        const bbG = new THREE.Box3().setFromObject(st.mesh);
        st.mesh.position.y += (gyG - CAM_AIM_SEAT_BURY) - bbG.min.y;
        st.mesh.updateWorldMatrix(true, false);
        if (st.obs) { st.obs.x = st.mesh.position.x; st.obs.z = st.mesh.position.z; }
        if (ROCK_WATER_RECOLOR) recolorByWater(st.mesh.geometry, st.mesh.matrixWorld);
        console.log("[taihuGroupMove] 客石" + gi + " xz前(" + _bx.toFixed(3) + "," + _bz.toFixed(3) + ") xz后(" + st.mesh.position.x.toFixed(3) + "," + st.mesh.position.z.toFixed(3) + ") dx=" + _gdx.toFixed(3) + " dz=" + _gdz.toFixed(3));
      }
    }
    // g26：搬石后刷新包围球，防 frustum 剔除用过期球（监工嫌疑③）
    rock.geometry.computeBoundingSphere();
    if (ROCK_WATER_RECOLOR) recolorByWater(rock.geometry, rock.matrixWorld);
    // g27：复量 Box3 + 落座 summary（修正前后 position.y / bboxMin.y / groundHeight / 孔口Y）
    const seatBB = new THREE.Box3().setFromObject(rock);
    {
      const holeFrac = rock.geometry.userData.holeYFracs ? Math.max(...rock.geometry.userData.holeYFracs) : 0.6;
      const mouthY = rock.position.y + holeFrac * stoneH;
      const seatParts = [];
      seatParts.push("修正前position.y=" + seatY0.toFixed(2) + " bboxMin.y=" + seatMinY0.toFixed(2));
      seatParts.push("修正后position.y=" + rock.position.y.toFixed(2) + " bboxMin.y=" + seatBB.min.y.toFixed(2));
      seatParts.push("groundHeight=" + gy.toFixed(2) + " 埋深=" + (gy - seatBB.min.y).toFixed(2));
      seatParts.push("孔口Y=" + mouthY.toFixed(2) + " 孔口高出岸面=" + (mouthY - gy).toFixed(2));
      console.log("[taihuSeatG27] " + seatParts.join(" "));
    }
    // g26：Box3.setFromObject 报主石实际世界 bbox（监工：定位数值与画面不一致真因）
    {
      const bb3 = new THREE.Box3().setFromObject(rock);
      const q = streamQuery(target.x, target.z);
      const wl = q.elev - 0.12;
      const holeFrac = rock.geometry.userData.holeYFracs ? Math.max(...rock.geometry.userData.holeYFracs) : 0.6;
      const mouthY = rock.position.y + holeFrac * stoneH;
      const sz = bb3.getSize(new THREE.Vector3());
      const holeWorldD = 2 * (rock.geometry.userData.holeRadiusAvg || 0) * (rock.geometry.userData.widthNorm || 1) * rock.scale.x;
      const parts = [];
      parts.push("bboxMin(" + bb3.min.x.toFixed(2) + "," + bb3.min.y.toFixed(2) + "," + bb3.min.z.toFixed(2) + ")");
      parts.push("bboxMax(" + bb3.max.x.toFixed(2) + "," + bb3.max.y.toFixed(2) + "," + bb3.max.z.toFixed(2) + ")");
      parts.push("size(" + sz.x.toFixed(2) + "," + sz.y.toFixed(2) + "," + sz.z.toFixed(2) + ")");
      parts.push("顶Y=" + bb3.max.y.toFixed(2));
      parts.push("孔口世界Y=" + mouthY.toFixed(2));
      parts.push("目标点groundHeight=" + gy.toFixed(2));
      parts.push("水面Y=" + wl.toFixed(2));
      parts.push("距溪心=" + q.d.toFixed(2) + " halfWidth=" + q.halfW.toFixed(2));
      parts.push("石半宽=" + stoneHalfW.toFixed(2));
      parts.push("孔径/石高=" + (holeWorldD / Math.max(stoneH, 1e-6)).toFixed(2));
      parts.push("石顶高出岸面=" + (bb3.max.y - gy).toFixed(2) + " 孔口高出水面=" + (mouthY - wl).toFixed(2));
      console.log("[taihuBoxG26] " + parts.join(" "));
    }
    // ── g27 双相机孔心射线 summary（监工：证明视线穿孔而非撞石面）──
    // 从全景(4,10,30)与溪涧(-2,3.2,-20)向孔心 raycast，报首个命中距离与是否命中主石。
    // 回滚：本段为只读诊断（零副作用），CAM_AIM_SEAT_FIX=false 时仍执行；删本段即回滚。
    {
      const rayNames = ["全景", "溪涧"];
      const rayParts = [];
      if (TAIHU_G28) {
        // g28 证伪射线：先打对照射线到主石实心处（bbox 中心下部，必在实体内）。
        // 若对照也无命中 → raycast 失效（boundingSphere 过期/matrixWorld 未更新/几何索引），先修再谈穿孔。
        const bbR = new THREE.Box3().setFromObject(rock);
        const solidPt = new THREE.Vector3(
          (bbR.min.x + bbR.max.x) / 2,
          bbR.min.y + (bbR.max.y - bbR.min.y) * 0.25,
          (bbR.min.z + bbR.max.z) / 2
        );
        for (let i = 0; i < cams.length; i++) {
          const camPos = cams[i].getWorldPosition(new THREE.Vector3());
          const dir = new THREE.Vector3().subVectors(solidPt, camPos).normalize();
          const ray = new THREE.Raycaster(camPos, dir, 0.1, 300);
          const hits = ray.intersectObject(rock, false);
          const firstHit = hits.length > 0 ? hits[0] : null;
          rayParts.push("对照" + rayNames[i] + "→实心(" + solidPt.x.toFixed(2) + "," + solidPt.y.toFixed(2) + "," + solidPt.z.toFixed(2) + ") 命中距离=" + (firstHit ? firstHit.distance.toFixed(2) : "无(射线失效!)") + (firstHit ? "" : " [疑boundingSphere过期/matrixWorld未更新/几何索引失效]"));
        }
        // 孔射线：孔心由 userData.holeG28（实际隧道轴线/孔口顶点导出），禁 holeYFrac×stoneH。
        const holeG28 = rock.geometry.userData.holeG28;
        if (holeG28 && holeG28.length > 0) {
          let main = holeG28[0];
          for (const h of holeG28) if (h.openR > main.openR) main = h;
          const mw = new THREE.Vector3(main.center.x, main.center.y, main.center.z).applyMatrix4(rock.matrixWorld);
          const mA = new THREE.Vector3(main.mouthA.x, main.mouthA.y, main.mouthA.z).applyMatrix4(rock.matrixWorld);
          const mB = new THREE.Vector3(main.mouthB.x, main.mouthB.y, main.mouthB.z).applyMatrix4(rock.matrixWorld);
          // 监工g29：局部/世界两套直径核对缩放是否重复计入（局部=净半径×2 未乘缩放；世界=局部×scale.x）
          const openDLocal = 2 * main.openR;
          const openDWorld = openDLocal * rock.scale.x;
          // 孔口面法线 = 孔轴方向（世界空间）：与双相机视线点积，>0 表示孔口朝该相机（落在可见面）
          const axisWorld = new THREE.Vector3(main.dir.x, main.dir.y, main.dir.z).transformDirection(rock.matrixWorld);
          const mouthWorld = "孔道两端开口顶点世界 A(" + mA.x.toFixed(2) + "," + mA.y.toFixed(2) + "," + mA.z.toFixed(2) + ") B(" + mB.x.toFixed(2) + "," + mB.y.toFixed(2) + "," + mB.z.toFixed(2) + ")";
          for (let i = 0; i < cams.length; i++) {
            const camPos = cams[i].getWorldPosition(new THREE.Vector3());
            const dir = new THREE.Vector3().subVectors(mw, camPos).normalize();
            const ray = new THREE.Raycaster(camPos, dir, 0.1, 300);
            const hits = ray.intersectObject(rock, false);
            const firstHit = hits.length > 0 ? hits[0] : null;
            const mouth = mA.distanceTo(camPos) < mB.distanceTo(camPos) ? mA : mB;
            const viewDir = new THREE.Vector3().subVectors(camPos, mw).normalize();
            const nDot = axisWorld.dot(viewDir);
            rayParts.push("孔" + rayNames[i] + "→孔心(" + mw.x.toFixed(2) + "," + mw.y.toFixed(2) + "," + mw.z.toFixed(2) + ") 命中=" + (firstHit ? firstHit.distance.toFixed(2) : "无(穿孔)") + " 朝相机孔口(" + mouth.x.toFixed(2) + "," + mouth.y.toFixed(2) + "," + mouth.z.toFixed(2) + ") 真透空直径局部=" + openDLocal.toFixed(2) + " 世界=" + openDWorld.toFixed(2) + "(需>=" + (0.35 * stoneH).toFixed(2) + " 且不得>石高" + stoneH.toFixed(2) + ") 孔口法线·视线点积=" + nDot.toFixed(2) + " " + mouthWorld);
          }
        } else {
          rayParts.push("孔射线跳过:userData.holeG28缺失");
        }
      } else {
        // g27 回滚分支：孔心 = holeYFrac×stoneH（保留原始行为）
        const holeFracR = rock.geometry.userData.holeYFracs ? Math.max(...rock.geometry.userData.holeYFracs) : 0.6;
        const holeCenter = new THREE.Vector3(rock.position.x, rock.position.y + holeFracR * stoneH, rock.position.z);
        for (let i = 0; i < cams.length; i++) {
          const camPos = cams[i].getWorldPosition(new THREE.Vector3());
          const dir = new THREE.Vector3().subVectors(holeCenter, camPos).normalize();
          const ray = new THREE.Raycaster(camPos, dir, 0.1, 300);
          const hits = ray.intersectObject(rock, false);
          const firstHit = hits.length > 0 ? hits[0] : null;
          rayParts.push(rayNames[i] + "相机→孔心(" + holeCenter.x.toFixed(2) + "," + holeCenter.y.toFixed(2) + "," + holeCenter.z.toFixed(2) + ") 首个命中距离=" + (firstHit ? firstHit.distance.toFixed(2) : "无") + " 命中主石=" + (firstHit ? "是" : "否(穿孔)"));
        }
      }
      console.log("[taihuHoleRayG27] " + rayParts.join(" | "));
    }
    this._reportMainStoneSummaryG25(cams);
    if (TAIHU_G28) this._auditStoneSeats();
  }

  /** 石身落座：最低一圈顶点里去掉最底下 8% 的尖刺，让石身贴地。
   *  单用 bbox.min 会被一根垂尖骗过：尖已入土，石身仍悬空。两边都修：悬空的放下，埋深的抬起。
   *  回滚：ROCK_BODY_SEAT = false。 */
  _seatRockOnGround(rock) {
    const pos = rock?.geometry?.attributes?.position;
    if (!pos?.count) return 0;
    rock.updateWorldMatrix(true, false);
    const m = rock.matrixWorld;
    const v = this._seatV || (this._seatV = new THREE.Vector3());
    const ys = [];
    const step = Math.max(1, Math.floor(pos.count / 480));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m);
      ys.push(v.y);
    }
    if (!ys.length) return 0;
    ys.sort((a, b) => a - b);
    const sole = ys[Math.min(ys.length - 1, Math.floor((ys.length - 1) * 0.08))];
    const gy = groundHeight(rock.position.x, rock.position.z);
    const delta = (gy - ROCK_BODY_BURY) - sole;
    if (Math.abs(delta) > 0.02) rock.position.y += delta;
    return delta;
  }

  /** 缓存地形 Mesh 引用与三角形世界坐标（首次调用时构建，后续复用）。 */
  _cacheTerrainMesh() {
    if (this._terrainCache !== undefined) return this._terrainCache;
    let terrainMesh = this._groundMesh || null;
    if (!terrainMesh) {
      this.scene.traverse((obj) => {
        if (terrainMesh || !obj.isMesh) return;
        const g = obj.geometry;
        if (!g || !g.attributes.position || !g.index) return;
        if (g.attributes.position.count < 1000) return;
        if (obj.name === 'taihuGround116') { terrainMesh = obj; return; }
        const bb = new THREE.Box3().setFromObject(obj);
        const sz = bb.getSize(new THREE.Vector3());
        if (Math.abs(sz.x - 116) < 0.5 && Math.abs(sz.z - 116) < 0.5 && obj.material && !obj.material.transparent) terrainMesh = obj;
      });
    }
    if (!terrainMesh) { this._terrainCache = null; return null; }
    {
      const bbT = new THREE.Box3().setFromObject(terrainMesh);
      const szT = bbT.getSize(new THREE.Vector3());
      console.log("[terrainCache] name=" + (terrainMesh.name || "?") + " size=" + szT.x.toFixed(1) + "x" + szT.z.toFixed(1) + " verts=" + terrainMesh.geometry.attributes.position.count);
    }
    const posA = terrainMesh.geometry.attributes.position;
    const idxA = terrainMesh.geometry.index;
    const tm = terrainMesh.matrixWorld;
    const v = new THREE.Vector3();
    const triCount = Math.floor(idxA.count / 3);
    const tris = new Float32Array(triCount * 9);
    for (let i = 0; i < triCount; i++) {
      const a = idxA.getX(i*3), b = idxA.getX(i*3+1), c = idxA.getX(i*3+2);
      v.fromBufferAttribute(posA, a).applyMatrix4(tm); tris[i*9]=v.x; tris[i*9+1]=v.y; tris[i*9+2]=v.z;
      v.fromBufferAttribute(posA, b).applyMatrix4(tm); tris[i*9+3]=v.x; tris[i*9+4]=v.y; tris[i*9+5]=v.z;
      v.fromBufferAttribute(posA, c).applyMatrix4(tm); tris[i*9+6]=v.x; tris[i*9+7]=v.y; tris[i*9+8]=v.z;
    }
    this._terrainCache = { mesh: terrainMesh, tris, triCount };
    return this._terrainCache;
  }

  /** 世界坐标向下射线命中地形：返回地形 Y，无命中返回 null。坐标空间统一世界系。 */
  _terrainRayDownAt(x, z) {
    const cache = this._cacheTerrainMesh();
    if (!cache) return null;
    const { tris, triCount } = cache;
    let bestT = Infinity;
    for (let i = 0; i < triCount; i++) {
      const o = i * 9;
      const t = _rayTriNearest(x, 50, z, 0, -1, 0, tris[o],tris[o+1],tris[o+2], tris[o+3],tris[o+4],tris[o+5], tris[o+6],tris[o+7],tris[o+8]);
      if (t >= 0 && t < bestT) bestT = t;
    }
    return bestT < Infinity ? 50 - bestT : null;
  }

  /** 渲染地形 Mesh 向下射线命中：返回最低地形 Y（中心+四角五点取最低），无命中返回 null。 */
  _terrainRayDown(rock) {
    const bb = new THREE.Box3().setFromObject(rock);
    const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
    const dx = (bb.max.x - bb.min.x) * 0.4, dz = (bb.max.z - bb.min.z) * 0.4;
    const probes = [[cx,cz],[cx+dx,cz],[cx-dx,cz],[cx,cz+dz],[cx,cz-dz]];
    let lowestY = Infinity;
    for (const [px, pz] of probes) {
      const y = this._terrainRayDownAt(px, pz);
      if (y !== null && y < lowestY) lowestY = y;
    }
    return isFinite(lowestY) ? lowestY : null;
  }

  /** g32 全石审计（监工最高优先级：sole=5%分位世界Y，与_seatRockOnGround同口径）。
   *  ①soleGap = sole - sole下方渲染地形Y（对sole附近顶点xz或footprint四角+中心向下射线取地形）；
   *  ②soleGap>0.02逐块下沉到sole=地形Y-0.05~-0.12再复算；
   *  ③summary逐石报sole/terrainY/soleGap/bboxMin，禁止再用bbox.min报零悬空；
   *  ④未审计数改真计数：场景全部Mesh分类(石/雪壳/地形/水/竹/其他)，石类未审计=0。
   *  回滚：TAIHU_G28 = false → 不调用本审计。 */
  _auditStoneSeats() {
    if (!this._allStones || this._allStones.length === 0) return;
    const fixed = [];
    const seatReport = [];

    // ── 阶段1：收集全部石类 Mesh（按几何来源/名称/父链识别）──
    const allRockMeshes = [];
    const rockMeta = new Map();
    const seen = new Set();
    for (const rock of this._allStones) {
      if (!seen.has(rock)) {
        seen.add(rock);
        allRockMeshes.push(rock);
        rockMeta.set(rock, { reason: "_allStones登记", isSnowShell: false });
      }
      rock.traverse((child) => {
        if (child !== rock && child.isMesh && !seen.has(child)) {
          seen.add(child);
          allRockMeshes.push(child);
          const ud = child.geometry && child.geometry.userData;
          const isSnow = !ud || !(ud.mottle && ud.height);
          rockMeta.set(child, { reason: isSnow ? "雪壳子节点" : "母石子节点", isSnowShell: isSnow });
        }
      });
    }
    this.scene.traverse((obj) => {
      if (!obj.isMesh || seen.has(obj)) return;
      const ud = obj.geometry && obj.geometry.userData;
      let isRock = false, reason = "";
      if (ud && (ud.taihuV4 || ud.taihuV3 || ud.mottle)) {
        isRock = true; reason = "几何userData标记";
      } else if (/rock|stone|taihu/i.test(obj.name)) {
        isRock = true; reason = "名称匹配";
      } else {
        let p = obj.parent;
        while (p) {
          if (p === this._mainStone || (this._allStones && this._allStones.includes(p))) {
            isRock = true; reason = "父链含石类"; break;
          }
          p = p.parent;
        }
      }
      if (!isRock) return;
      seen.add(obj);
      allRockMeshes.push(obj);
      const isSnow = !ud || !(ud.mottle && ud.height);
      rockMeta.set(obj, { reason, isSnowShell: isSnow });
    });

    // ── 阶段2：逐石审计 + 落座修正（sole=5%分位世界Y）──
    const v = new THREE.Vector3();
    for (let pass = 0; pass < 2; pass++) {
      for (const mesh of allRockMeshes) {
        const meta = rockMeta.get(mesh);
        if (meta && meta.isSnowShell) continue;

        mesh.updateWorldMatrix(true, false);
        // 采样世界顶点Y取5%分位为sole（与_seatRockOnGround同口径）
        const posA = mesh.geometry.attributes.position;
        if (!posA || !posA.count) continue;
        const m = mesh.matrixWorld;
        const step = Math.max(1, Math.floor(posA.count / 480));
        const ys = [];
        for (let i = 0; i < posA.count; i += step) {
          v.fromBufferAttribute(posA, i).applyMatrix4(m);
          ys.push(v.y);
        }
        if (!ys.length) continue;
        ys.sort((a, b) => a - b);
        const sole = ys[Math.min(ys.length - 1, Math.floor((ys.length - 1) * 0.05))];

        // sole下方地形Y：仅用中心单点探针（监工：删dx/dz十字探针取最低，refY=中心terrainY）
        const bb = new THREE.Box3().setFromObject(mesh);
        const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
        const gy = groundHeight(cx, cz);
        const tyC = this._terrainRayDownAt(cx, cz);
        const refY = tyC !== null ? tyC : gy;
        const soleGap = sole - refY;

        // ── pass0：无条件算接触斑（监工：从soleGap>0.02分支内移出，每块石都算）──
        const bbC = new THREE.Box3().setFromObject(mesh);
        const stoneW = Math.max(bbC.max.x - bbC.min.x, bbC.max.z - bbC.min.z);
        let contactCnt = 0, cMinX = Infinity, cMaxX = -Infinity, cMinZ = Infinity, cMaxZ = -Infinity;
        for (let ci = 0; ci < posA.count; ci += step) {
          v.fromBufferAttribute(posA, ci).applyMatrix4(m);
          if (v.y <= sole + 0.15) {
            contactCnt++;
            if (v.x < cMinX) cMinX = v.x; if (v.x > cMaxX) cMaxX = v.x;
            if (v.z < cMinZ) cMinZ = v.z; if (v.z > cMaxZ) cMaxZ = v.z;
          }
        }
        const contactRatio = contactCnt / Math.max(Math.floor(posA.count / step), 1);
        const spanX = cMaxX - cMinX, spanZ = cMaxZ - cMinZ;
        const spanMax = Math.max(spanX, spanZ);
        const fakeSeat = contactRatio < 0.02 || spanMax < stoneW * 0.30;
        // p25（供summary与fakeSeat下沉量计算）
        const ysAllP = [];
        for (let si = 0; si < posA.count; si += step) { v.fromBufferAttribute(posA, si).applyMatrix4(m); ysAllP.push(v.y); }
        ysAllP.sort((a, b) => a - b);
        const p25 = ysAllP[Math.min(ysAllP.length - 1, Math.floor((ysAllP.length - 1) * 0.25))];
        const stoneH = bbC.max.y - bbC.min.y;
        let delta = 0;
        // ── 无条件p25落座（监工：废弃fakeSeat/soleGap门槛，每块石都检查p25是否高于refY+石高8%）──
        if (pass === 0) {
          const targetP25 = refY + stoneH * 0.08;
          delta = Math.min(0, targetP25 - p25);
          mesh.position.y += delta;
          mesh.updateWorldMatrix(true, false);
          mesh.geometry.computeBoundingSphere();
          if (ROCK_WATER_RECOLOR) recolorByWater(mesh.geometry, mesh.matrixWorld);
          fixed.push("石(" + cx.toFixed(1) + "," + cz.toFixed(1) + ") sole下沉" + delta.toFixed(3));
        }
        // ── 逐石summary（监工：报中心xz/sole/p25/接触占比/跨度/石宽/中心terrainY/下沉量/fakeSeat标记）──
        if (pass === 0) {
          const nameS = mesh.name || ("mesh_" + allRockMeshes.indexOf(mesh));
          seatReport.push(nameS + " cx=" + cx.toFixed(2) + " cz=" + cz.toFixed(2)
            + " sole=" + sole.toFixed(3) + " p25=" + p25.toFixed(3)
            + " 接触占比=" + (contactRatio * 100).toFixed(1) + "%"
            + " 跨度=" + spanMax.toFixed(3) + " 石宽=" + stoneW.toFixed(3)
            + " stoneH=" + stoneH.toFixed(3)
            + " terrainY=" + refY.toFixed(3) + " soleGap=" + soleGap.toFixed(3)
            + " p25目标=" + (refY + stoneH * 0.08).toFixed(3)
            + " 下沉量=" + delta.toFixed(3)
            + " 识别=" + (meta ? meta.reason : "?"));
        }

        // 复算sole与soleGap
        if (pass === 1) {
          mesh.updateWorldMatrix(true, false);
          const ys2 = [];
          for (let i = 0; i < posA.count; i += step) {
            v.fromBufferAttribute(posA, i).applyMatrix4(mesh.matrixWorld);
            ys2.push(v.y);
          }
          ys2.sort((a, b) => a - b);
          const soleFinal = ys2[Math.min(ys2.length - 1, Math.floor((ys2.length - 1) * 0.05))];
          const bbF = new THREE.Box3().setFromObject(mesh);
          const cxF = (bbF.min.x + bbF.max.x) / 2, czF = (bbF.min.z + bbF.max.z) / 2;
          const gyF = groundHeight(cxF, czF);
          const tyCF = this._terrainRayDownAt(cxF, czF);
          const refYF = tyCF !== null ? tyCF : gyF;
          const soleGapFinal = soleFinal - refYF;

          const name = mesh.name || ("mesh_" + allRockMeshes.indexOf(mesh));
          seatReport.push(name + " sole=" + soleFinal.toFixed(3) + " terrainY=" + refYF.toFixed(3)
            + " soleGap=" + soleGapFinal.toFixed(3) + " bboxMin.y=" + bbF.min.y.toFixed(3)
            + " 识别=" + (meta ? meta.reason : "?"));

          if (soleGapFinal > 0.02) {
            const delta = (refYF - 0.085) - soleFinal;
            mesh.position.y += delta;
            mesh.updateWorldMatrix(true, false);
            mesh.geometry.computeBoundingSphere();
            if (ROCK_WATER_RECOLOR) recolorByWater(mesh.geometry, mesh.matrixWorld);
            fixed.push("兜底修正 " + name + " 位移" + delta.toFixed(3));
          }
        }
      }
    }

    // ── 阶段3：真计数——场景全部Mesh分类(石/雪壳/地形/水/竹/其他)──
    let meshCount = { rock: 0, snowShell: 0, terrain: 0, water: 0, bamboo: 0, other: 0 };
    const auditedRockSet = new Set(allRockMeshes.filter(m => { const meta = rockMeta.get(m); return !meta || !meta.isSnowShell; }));
    this.scene.traverse((obj) => {
      if (!obj.isMesh) return;
      const ud = obj.geometry && obj.geometry.userData;
      if (auditedRockSet.has(obj)) { meshCount.rock++; return; }
      if (ud && (ud.taihuV4 || ud.taihuV3 || ud.mottle)) { meshCount.rock++; return; }
      const meta = rockMeta.get(obj);
      if (meta && meta.isSnowShell) { meshCount.snowShell++; return; }
      // 地形：大尺寸非透明
      const bb = new THREE.Box3().setFromObject(obj);
      const sz = bb.getSize(new THREE.Vector3());
      if (sz.x > 80 && sz.z > 80 && obj.material && !obj.material.transparent) { meshCount.terrain++; return; }
      // 水：半透明或ShaderMaterial
      if (obj.material && (obj.material.type === "ShaderMaterial" || obj.material.transparent)) { meshCount.water++; return; }
      // 竹：父链含bamboo
      let p = obj.parent;
      while (p) { if (/bamboo/i.test(p.name || "")) { meshCount.bamboo++; return; } p = p.parent; }
      meshCount.other++;
    });
    const rockUnauidted = meshCount.rock - auditedRockSet.size;

    // ── 阶段4：输出逐石 summary + gap分布（用soleGap）──
    if (seatReport.length > 0) {
      console.log("[taihuSeatAuditG32] 全石落座审计: 石类Mesh=" + meshCount.rock + " 雪壳=" + meshCount.snowShell + " 地形=" + meshCount.terrain + " 水=" + meshCount.water + " 竹=" + meshCount.bamboo + " 其他=" + meshCount.other + " 石类未审计=" + rockUnauidted);
      console.log("[taihuSeatAuditG32] 逐石summary(含接触斑): " + seatReport.length + "条");
      for (const line of seatReport) {
        console.log("  " + line);
      }
    }
    if (fixed.length > 0) {
      console.log("[taihuSeatAuditG32] 落座修正=" + fixed.length + " 明细: " + fixed.join(" | "));
    } else {
      console.log("[taihuSeatAuditG32] 全部石块落座正常，零悬空");
    }

    // ── 阶段5：统计soleGap分布（证明零悬空）──
    let maxSoleGap = -Infinity, minSoleGap = Infinity, floatCount = 0;
    for (const mesh of allRockMeshes) {
      const meta = rockMeta.get(mesh);
      if (meta && meta.isSnowShell) continue;
      mesh.updateWorldMatrix(true, false);
      const posA = mesh.geometry.attributes.position;
      if (!posA || !posA.count) continue;
      const m = mesh.matrixWorld;
      const step2 = Math.max(1, Math.floor(posA.count / 480));
      const ys3 = [];
      for (let i = 0; i < posA.count; i += step2) {
        v.fromBufferAttribute(posA, i).applyMatrix4(m);
        ys3.push(v.y);
      }
      if (!ys3.length) continue;
      ys3.sort((a, b) => a - b);
      const sole = ys3[Math.min(ys3.length - 1, Math.floor((ys3.length - 1) * 0.05))];
      const bb = new THREE.Box3().setFromObject(mesh);
      const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
      const gy = groundHeight(cx, cz);
      const tyS = this._terrainRayDownAt(cx, cz);
      const refY = tyS !== null ? tyS : gy;
      const soleGap = sole - refY;
      if (soleGap > maxSoleGap) maxSoleGap = soleGap;
      if (soleGap < minSoleGap) minSoleGap = soleGap;
      if (soleGap > 0.02) floatCount++;
    }
    const auditedCount = allRockMeshes.filter(m => { const meta = rockMeta.get(m); return !meta || !meta.isSnowShell; }).length;
    console.log("[taihuSeatAuditG32] soleGap分布: maxSoleGap=" + maxSoleGap.toFixed(3) + " minSoleGap=" + minSoleGap.toFixed(3) + " 悬空(soleGap>0.02)=" + floatCount + "/" + auditedCount + " 未审计数=" + rockUnauidted);
  }

  /** g25 主石取景 summary：两机位孔口 NDC + 孔轴-视线夹角（目标均<25°）。 */
  _reportMainStoneSummaryG25(cams) {
    const rock = this._mainStone;
    const holeFrac = rock.geometry.userData.holeYFracs ? Math.max(...rock.geometry.userData.holeYFracs) : 0.6;
    if (!rock.geometry.boundingBox) rock.geometry.computeBoundingBox();
    const bb = rock.geometry.boundingBox;
    const geoH = rock.geometry.userData.height || 1;
    const mouthP = new THREE.Vector3(bb.max.x, holeFrac * geoH, 0).applyMatrix4(rock.matrixWorld);
    const mouthM = new THREE.Vector3(bb.min.x, holeFrac * geoH, 0).applyMatrix4(rock.matrixWorld);
    const wp = new THREE.Vector3();
    rock.getWorldPosition(wp);
    const holeAxisWorld = new THREE.Vector3(Math.cos(rock.rotation.y), 0, -Math.sin(rock.rotation.y));
    const names = ["全景", "溪涧"];
    const parts = [];
    let maxAng = 0;
    for (let i = 0; i < cams.length; i++) {
      const camPos = cams[i].getWorldPosition(new THREE.Vector3());
      const toCam = new THREE.Vector3().subVectors(camPos, wp);
      const facing = toCam.dot(holeAxisWorld) >= 0 ? 1 : -1;
      const ndc = (facing > 0 ? mouthP : mouthM).clone().project(cams[i]);
      const inFrame = Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && ndc.z > -1 && ndc.z < 1;
      const toCamN = toCam.clone().normalize();
      let angDeg = THREE.MathUtils.radToDeg(holeAxisWorld.angleTo(toCamN));
      angDeg = Math.min(angDeg, THREE.MathUtils.radToDeg(holeAxisWorld.angleTo(toCamN.clone().negate())));
      maxAng = Math.max(maxAng, angDeg);
      parts.push(names[i] + "孔口NDC(" + ndc.x.toFixed(3) + "," + ndc.y.toFixed(3) + ")在画面内=" + inFrame + " 孔轴-视线夹角" + angDeg.toFixed(1) + "°");
    }
    console.log("[taihuCamAimG25Summary] 主石世界坐标(" + wp.x.toFixed(2) + ", " + wp.y.toFixed(2) + ", " + wp.z.toFixed(2) + ") " + parts.join(" | ") + " 最大夹角" + maxAng.toFixed(1) + "°(目标<25°)");
  }

  /** 主石相机取景校准（监工最高优先级：孔透空但不在相机画面内/孔轴不对相机视线）。
   *  从场景只读发现相机（traverse isCamera，不碰相机文件），把主石搬到"所有相机共同视锥内、
   *  贴溪岸"的前景点，主孔轴对准最近相机视线；报出世界坐标/孔口/夹角/距离/孔口 NDC。
   *  回滚：TAIHU_CAM_AIM = false → 直接 return，主石保持 g23 原位、孔轴只朝溪心。 */
  _calibrateMainStone() {
    if (!TAIHU_CAM_AIM || !this._mainStone) return;
    const rock = this._mainStone;
    const cams = [];
    this.scene.traverse((obj) => { if (obj.isCamera) cams.push(obj); });
    if (cams.length === 0) {
      console.log("[taihuCamAim] 场景内未发现相机（相机未挂入 scene），主石保持原位；需把相机加入 scene 或提供相机文件");
      return;
    }
    for (const cam of cams) cam.updateMatrixWorld(true);
    const stoneH = this._mainStoneH || 4;
    // 候选点：沿溪岸采样，要求落在所有相机视锥内（NDC 在框内）
    const candidates = [];
    for (let t = 0.1; t <= 0.9; t += 0.05) {
      const p = streamCurve.getPointAt(t);
      const tan = streamCurve.getTangentAt(t);
      const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      const hw = halfWidthAt(t);
      for (const sgn of [1, -1]) {
        const cx = p.x + side.x * sgn * (hw + 2.0);
        const cz = p.z + side.z * sgn * (hw + 2.0);
        const cand = new THREE.Vector3(cx, groundHeight(cx, cz), cz);
        let inAll = true;
        let minDist = Infinity;
        for (const cam of cams) {
          const ndc = cand.clone().project(cam);
          if (Math.abs(ndc.x) > CAM_AIM_NDC_MARGIN || Math.abs(ndc.y) > CAM_AIM_NDC_MARGIN || ndc.z > 1 || ndc.z < -1) { inAll = false; break; }
          minDist = Math.min(minDist, cand.distanceTo(cam.getWorldPosition(new THREE.Vector3())));
        }
        if (inAll) candidates.push({ pos: cand, dist: minDist });
      }
    }
    if (candidates.length === 0) {
      console.log("[taihuCamAim] 溪岸无相机共同视锥内候选点，主石保持原位");
      return;
    }
    // 选距相机最近（前景）的点
    candidates.sort((a, b) => a.dist - b.dist);
    const target = candidates[0].pos;
    // 搬石 + 重算湿度色（世界矩阵落定后）
    const gy = groundHeight(target.x, target.z);
    rock.position.set(target.x, gy - CAM_AIM_SEAT_BURY, target.z);
    if (this._mainStoneObs) { this._mainStoneObs.x = target.x; this._mainStoneObs.z = target.z; }
    rock.updateWorldMatrix(true, false);
    if (ROCK_WATER_RECOLOR) recolorByWater(rock.geometry, rock.matrixWorld);
    // 主孔轴对准最近相机视线（水平投影）：局部 +X 经 rotation.y=θ 指向 (cosθ,0,-sinθ)
    let nearestCam = cams[0], nearestDist = Infinity;
    for (const cam of cams) {
      const d = cam.getWorldPosition(new THREE.Vector3()).distanceTo(rock.position);
      if (d < nearestDist) { nearestDist = d; nearestCam = cam; }
    }
    const camPos = nearestCam.getWorldPosition(new THREE.Vector3());
    const toCam = new THREE.Vector3().subVectors(camPos, rock.position);
    toCam.y = 0;
    if (toCam.lengthSq() > 1e-6) {
      toCam.normalize();
      rock.rotation.y = Math.atan2(-toCam.z, toCam.x);
    }
    rock.updateWorldMatrix(true, false);
    if (ROCK_WATER_RECOLOR) recolorByWater(rock.geometry, rock.matrixWorld);
    this._reportMainStoneSummary(nearestCam);
  }

  /** 主石取景 summary：世界坐标/孔口坐标/孔轴-相机视线夹角/距相机距离/孔口 NDC。 */
  _reportMainStoneSummary(cam) {
    const rock = this._mainStone;
    const stoneH = this._mainStoneH || 4;
    const holeFrac = rock.geometry.userData.holeYFracs ? Math.max(...rock.geometry.userData.holeYFracs) : 0.6;
    if (!rock.geometry.boundingBox) rock.geometry.computeBoundingBox();
    const bb = rock.geometry.boundingBox;
    const geoH = rock.geometry.userData.height || 1;
    const mouthLocal = new THREE.Vector3(bb.max.x, holeFrac * geoH, 0);
    const mouthWorld = mouthLocal.clone().applyMatrix4(rock.matrixWorld);
    const wp = new THREE.Vector3();
    rock.getWorldPosition(wp);
    const holeAxisWorld = new THREE.Vector3(Math.cos(rock.rotation.y), 0, -Math.sin(rock.rotation.y));
    const toCamDir = new THREE.Vector3().subVectors(cam.getWorldPosition(new THREE.Vector3()), wp).normalize();
    const angDeg = THREE.MathUtils.radToDeg(holeAxisWorld.angleTo(toCamDir));
    const distCam = wp.distanceTo(cam.getWorldPosition(new THREE.Vector3()));
    const ndc = mouthWorld.clone().project(cam);
    const inFrame = Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && ndc.z > -1 && ndc.z < 1;
    console.log("[taihuCamAimSummary] 主石世界坐标(" + wp.x.toFixed(2) + ", " + wp.y.toFixed(2) + ", " + wp.z.toFixed(2) + ") 孔口坐标(" + mouthWorld.x.toFixed(2) + ", " + mouthWorld.y.toFixed(2) + ", " + mouthWorld.z.toFixed(2) + ") 孔轴-相机视线夹角" + angDeg.toFixed(1) + "° 主石距相机" + distCam.toFixed(2) + "m 孔口NDC(" + ndc.x.toFixed(3) + ", " + ndc.y.toFixed(3) + ") 在画面内=" + inFrame);
  }

  /** 运行时周期报出主石孔口 NDC，证明主孔在画面内（零副作用，仅日志）。 */
  _reportMainStoneNDC() {
    if (!TAIHU_CAM_AIM || !this._mainStone) return;
    const rock = this._mainStone;
    const cams = this._buildAimCameras();
    if (cams.length === 0) return;
    const holeFrac = rock.geometry.userData.holeYFracs ? Math.max(...rock.geometry.userData.holeYFracs) : 0.6;
    if (!rock.geometry.boundingBox) rock.geometry.computeBoundingBox();
    const bb = rock.geometry.boundingBox;
    const geoH = rock.geometry.userData.height || 1;
    const mouthLocal = new THREE.Vector3(bb.max.x, holeFrac * geoH, 0);
    const mouthWorld = mouthLocal.clone().applyMatrix4(rock.matrixWorld);
    const parts = [];
    for (const cam of cams) {
      const ndc = mouthWorld.clone().project(cam);
      const inFrame = Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && ndc.z > -1 && ndc.z < 1;
      parts.push("camNDC(" + ndc.x.toFixed(3) + "," + ndc.y.toFixed(3) + ")在画面内=" + inFrame);
    }
    console.log("[taihuNDC] 主石孔口世界(" + mouthWorld.x.toFixed(2) + "," + mouthWorld.y.toFixed(2) + "," + mouthWorld.z.toFixed(2) + ") " + parts.join(" | "));
  }

  _buildSnowfall() {
    const COUNT = 1600;
    this.snowCount = COUNT;
    const positions = new Float32Array(COUNT * 3);
    const rand = makeRandom(7);
    for (let i = 0; i < COUNT; i++) {
      positions[i * 3] = (rand() - 0.5) * 110;
      positions[i * 3 + 1] = rand() * 40;
      positions[i * 3 + 2] = (rand() - 0.5) * 110;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffffff, size: 0.14, transparent: true, opacity: 0.85,
      sizeAttenuation: true, depthWrite: false,
    });
    this.snow = new THREE.Points(geo, mat);
    this.scene.add(this.snow);
  }

  /** 雨丝：线段而非点 —— 每滴雨是一截短竖线，按风向倾斜 */
  _buildRain() {
    const COUNT = 900;
    this.rainCount = COUNT;
    const positions = new Float32Array(COUNT * 2 * 3); // 每滴两点
    const rand = makeRandom(23);
    this._rainSeeds = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      this._rainSeeds[i * 3] = (rand() - 0.5) * 110;
      this._rainSeeds[i * 3 + 1] = rand() * 40;
      this._rainSeeds[i * 3 + 2] = (rand() - 0.5) * 110;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0x8fa5b2, transparent: true, opacity: 0.5, depthWrite: false,
    });
    this.rain = new THREE.LineSegments(geo, mat);
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    this.scene.add(this.rain);
  }

  /** 涉水波纹：生物位置 + 移动强度 → 水 shader 的 uWader（入水才生效，强度平滑） */
  updateWader(pos, moving = 1) {
    const u = this.waterUniforms?.uWader;
    if (!u) return;
    const q = streamQuery(pos.x, pos.z);
    const inWater = q.d < q.halfW * 0.95;
    const target = inWater ? Math.min(moving, 1) : 0;
    u.value.w += (target - u.value.w) * 0.08; // 渐入渐出
    if (inWater) {
      u.value.x = pos.x;
      u.value.y = pos.z;
    }
  }

  /** 单只脚踏入溪水：在接触点触发一道外扩涟漪（绕石自动衍射）。
   *  采用环状缓冲，最多 8 道并发涟漪；strength 由落脚力度决定。 */
  spawnFootRipple(x, z, strength = 1) {
    const arr = this.waterUniforms?.uFootRipples?.value;
    if (!arr) return;
    const v = arr[this._footRippleIdx % arr.length];
    this._footRippleIdx++;
    v.set(x, z, THREE.MathUtils.clamp(strength, 0, 1.5), 0.0);
  }

  /** 水面天光联动：把太阳高度角/日照强度/雪云推成 uSkyTop（天顶）与 uSkyBottom（地平线），
   *  黄昏偏橙、雪天偏青、入夜转靛；并同步 uSunDir，使高光带随日照方位扫过。
   *  Interactive Engine 也可直接调 setWaterSky(top, bottom) 覆写（传 null 交还自动推算）。
   *  回滚：WATER_SKY_REFLECT = false → 两色恒等于原始 uSkyRef，与改动前一致。 */
  _updateWaterSky() {
    const u = this.waterUniforms;
    if (!u || !u.uSkyTop) return;
    const sp = this.sun ? this.sun.position : null;
    if (sp && sp.lengthSq() > 1e-6) u.uSunDir.value.copy(sp).normalize();
    if (!WATER_SKY_REFLECT) {
      u.uSkyTop.value.copy(u.uSkyRef.value);
      u.uSkyBottom.value.copy(u.uSkyRef.value);
      return;
    }
    if (this._waterSkyOverride) {
      u.uSkyTop.value.copy(this._waterSkyOverride.top);
      u.uSkyBottom.value.copy(this._waterSkyOverride.bottom);
      return;
    }
    const el = sp ? sp.y / Math.max(sp.length(), 1e-6) : 0.5;   // sin(太阳高度角)
    const inten = THREE.MathUtils.clamp((this.sun ? this.sun.intensity : 1.9) / 1.9, 0, 1);
    const dayF = THREE.MathUtils.clamp(THREE.MathUtils.smoothstep(el, -0.08, 0.28) * (0.30 + 0.70 * inten), 0, 1);
    const duskF = Math.exp(-(((el - 0.02) / 0.22) ** 2)) * (0.35 + 0.65 * inten);
    const w = this.config.weather || {};
    const cloud = THREE.MathUtils.clamp(w.cloud ?? 0, 0, 1);
    const precip = THREE.MathUtils.clamp((w.snowfall ?? w.precip ?? 0) / 2, 0, 1);
    const cold = (w.temperature ?? w.temp ?? 12) <= 0.5 ? 1 : 0.2;
    const kSnow = THREE.MathUtils.clamp(precip * cold * 0.55 + cloud * 0.14, 0, 0.72);
    const lerp = THREE.MathUtils.lerp;
    const dk = duskF * 0.85;
    const bk = Math.min(1, duskF * 1.15);
    let r = lerp(lerp(SKY_NIGHT_TOP[0], SKY_DAY_TOP[0], dayF), SKY_DUSK_TOP[0], dk);
    let g = lerp(lerp(SKY_NIGHT_TOP[1], SKY_DAY_TOP[1], dayF), SKY_DUSK_TOP[1], dk);
    let b = lerp(lerp(SKY_NIGHT_TOP[2], SKY_DAY_TOP[2], dayF), SKY_DUSK_TOP[2], dk);
    u.uSkyTop.value.setRGB(lerp(r, SKY_SNOW_TOP[0], kSnow), lerp(g, SKY_SNOW_TOP[1], kSnow), lerp(b, SKY_SNOW_TOP[2], kSnow));
    r = lerp(lerp(SKY_NIGHT_BOT[0], SKY_DAY_BOT[0], dayF), SKY_DUSK_BOT[0], bk);
    g = lerp(lerp(SKY_NIGHT_BOT[1], SKY_DAY_BOT[1], dayF), SKY_DUSK_BOT[1], bk);
    b = lerp(lerp(SKY_NIGHT_BOT[2], SKY_DAY_BOT[2], dayF), SKY_DUSK_BOT[2], bk);
    u.uSkyBottom.value.setRGB(lerp(r, SKY_SNOW_BOT[0], kSnow), lerp(g, SKY_SNOW_BOT[1], kSnow), lerp(b, SKY_SNOW_BOT[2], kSnow));
  }

  /** 供 Interactive Engine 直接写入水面天色（昼夜/天气联动）；setWaterSky(null) 交还自动推算。 */
  setWaterSky(top, bottom) {
    if (top == null || bottom == null) { this._waterSkyOverride = null; return; }
    if (!this._waterSkyOverride) this._waterSkyOverride = { top: new THREE.Color(), bottom: new THREE.Color() };
    this._waterSkyOverride.top.set(top);
    this._waterSkyOverride.bottom.set(bottom);
  }

  /** 每帧同步地面注入 uniform：太阳方向 + 晶光强度（随日照强度/云量起伏）。
   *  必须放在 update() 顶部——降雪/降雨分支里有 early return。 */
  _updateGroundFx() {
    const fx = this.groundFx;
    if (!fx) return;
    const sp = this.sun.position;
    if (sp.lengthSq() > 1e-6) fx.uSunDir.value.copy(sp).normalize();
    const inten = THREE.MathUtils.clamp(this.sun.intensity / 1.9, 0, 1.2);
    const cloud = THREE.MathUtils.clamp(this.config.weather.cloud || 0, 0, 1);
    fx.uSparkleGain.value = inten * (1 - 0.3 * cloud);
  }

  update(dt) {
    this.time += dt;
    this.waterUniforms.uTime.value = this.time;
    this._updateGroundFx();
    this._updateWaterSky(); // 水面天光随昼夜/天气联动（须在降水分支 early return 之前）
    // 监工：主石相机取景校准（首帧执行一次；TAIHU_CAM_AIM=false 即回滚）
    if (TAIHU_CAM_AIM && !this._camAimDone) {
      this._camAimDone = true;
      this._calibrateMainStoneG25();
    }
    // 监工：每 60 帧报一次主石孔口 NDC，证明主孔在画面内
    this._ndcTick = (this._ndcTick || 0) + 1;
    if (TAIHU_CAM_AIM && this._ndcTick % 60 === 0) this._reportMainStoneNDC();
    // 足下涟漪年龄推进 + 强度自然衰减
    const fr = this.waterUniforms.uFootRipples?.value;
    if (fr) {
      for (const v of fr) {
        if (v.z > 0.001) {
          v.w += dt;
          v.z *= 1 - Math.min(dt * 0.9, 0.5); // 衰减
          if (v.w > 2.4) v.z = 0;
        }
      }
    }
    // 降水：温度 > 0℃ 下雨，≤ 0℃ 下雪；风向决定水平飘移方向
    const { temperature, snowfall, wind, windDirection } = this.config.weather;
    const isRain = temperature > 0;
    const dirRad = (windDirection * Math.PI) / 180;
    const dirX = Math.sin(dirRad), dirZ = Math.cos(dirRad); // 0°=北(+Z)，90°=东(+X)

    this.snow.visible = !isRain && snowfall > 0.02;
    this.rain.visible = isRain && snowfall > 0.02;

    if (isRain) {
      // 雨：快、斜向风向；强度决定雨滴密度
      const speed = 11 * (0.6 + snowfall * 0.4);
      const drift = wind * 4.5;
      const active = Math.max(1, Math.floor(this.rainCount * Math.min(snowfall / 2, 1)));
      this.rain.geometry.setDrawRange(0, active * 2); // LineSegments 按顶点计
      const pos = this.rain.geometry.attributes.position;
      const seeds = this._rainSeeds;
      const len = 0.55 + wind * 0.35; // 雨丝长度
      for (let i = 0; i < this.rainCount; i++) {
        let y = seeds[i * 3 + 1] - dt * speed * (0.8 + (i % 5) * 0.1);
        let x = seeds[i * 3] + dt * drift * dirX;
        let z = seeds[i * 3 + 2] + dt * drift * dirZ;
        // 与地面碰撞（物理地形高度）：触地重生
        if (y < this._groundY(x, z)) {
          y = 36 + Math.random() * 6;
          x = (Math.random() - 0.5) * 110;
          z = (Math.random() - 0.5) * 110;
        }
        seeds[i * 3] = x; seeds[i * 3 + 1] = y; seeds[i * 3 + 2] = z;
        // 线段两端：尾端沿落体方向（下落 + 风飘）偏移
        const vx = drift * dirX * 0.09, vz = drift * dirZ * 0.09;
        pos.setXYZ(i * 2, x, y, z);
        pos.setXYZ(i * 2 + 1, x - vx, y + len, z - vz);
      }
      pos.needsUpdate = true;
      return;
    }

    // 雪：缓、随风向飘，带摇摆；强度决定雪粒密度
    const active = Math.max(1, Math.floor(this.snowCount * Math.min(snowfall / 2, 1)));
    this.snow.geometry.setDrawRange(0, active);
    const pos = this.snow.geometry.attributes.position;
    const speed = 1.6 * (0.7 + snowfall * 0.3);
    const drift = wind * 1.4;
    for (let i = 0; i < this.snowCount; i++) {
      let y = pos.getY(i) - dt * speed * (0.7 + (i % 7) * 0.08);
      let x = pos.getX(i) + dt * drift * dirX + dt * wind * 0.5 * Math.sin(this.time * 0.6 + i);
      let z = pos.getZ(i) + dt * drift * dirZ;
      // 与地面碰撞（物理地形高度）：触地重生
      if (y < this._groundY(x, z)) {
        y = 38 + Math.random() * 4;
        x = (Math.random() - 0.5) * 110;
        z = (Math.random() - 0.5) * 110;
      }
      pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
  }

  /** 落点地形高度：优先物理世界 Heightfield；其次烘焙缓存双线性采样；最后解析地形 */
  _groundY(x, z) {
    if (this.physics) return this.physics.heightAt(x, z);
    if (this._groundGrid) return this._sampleGroundGrid(x, z);
    return groundHeight(x, z);
  }
}

// 只给百禽主石加皴。沿石面坐标落笔，镜头移动时笔触仍附着于原处。
function brushTerrace(rock) {
  const mat = rock.material.clone();
  rock.material = mat;
  mat.customProgramCacheKey = () => (ROCK_CONCAVE_CUN ? 'baiqin-concave-cun-1' : 'baiqin-ink-1') + (TERRACE_SNOW_COVER ? '-snow1' : '') + (ROCK_SIDE_ORGANIC ? '-sideorg1' : '');
  if (ROCK_CONCAVE_CUN) { mat.map = null; mat.needsUpdate = true; } // 去掉平铺的斧劈皴贴图黑条条
  mat.onBeforeCompile = shader => {
    if (TERRACE_SNOW_COVER) shader.uniforms.uRockSnow = ROCK_SNOW_U; // 台面积雪残量：引擎随气温驱动 → 升温即化
    shader.vertexShader = (ROCK_CONCAVE_CUN ? 'attribute float aCun;\nvarying float vCun;\nvarying vec3 vStone;\n' : 'varying vec3 vStone;\n') + (TERRACE_SNOW_COVER ? 'varying vec3 vSnowW;\nvarying vec3 vSnowN;\n' : '') + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vStone = mat3(modelMatrix) * position;` + (ROCK_CONCAVE_CUN ? '\n       vCun = aCun;' : '') + (TERRACE_SNOW_COVER ? '\n       vSnowW = (modelMatrix * vec4(position, 1.0)).xyz;\n       vSnowN = normalize(mat3(modelMatrix) * normal);' : ''));
    if (ROCK_SIDE_ORGANIC) {
      shader.vertexShader = 'attribute vec3 aSmoothN;\nvarying vec3 vSmoothN;\nvarying vec3 vSmoothW;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n       vSmoothN = normalize(normalMatrix * aSmoothN);\n       vSmoothW = inverseTransformDirection(vSmoothN, viewMatrix);');
    }
    shader.fragmentShader = (ROCK_SIDE_ORGANIC ? `
      varying vec3 vSmoothN;
      varying vec3 vSmoothW;` : '') + (ROCK_CONCAVE_CUN ? `
      varying float vCun;` : '') + `
      varying vec3 vStone;
      float inkHash(vec2 p) {
        vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
        q += dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float inkWash(vec2 p) {
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(inkHash(i),inkHash(i+vec2(1,0)),f.x),
                   mix(inkHash(i+vec2(0,1)),inkHash(i+vec2(1)),f.x),f.y);
      }

    ` + (TERRACE_SNOW_COVER ? `
      varying vec3 vSnowW;
      varying vec3 vSnowN;
      uniform float uRockSnow; // 台面积雪残量 0~1（Environment.setRockSnow 驱动）

      float snowHash3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
      float snowNoise3(vec3 p){
        vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(mix(snowHash3(i),snowHash3(i+vec3(1,0,0)),f.x),mix(snowHash3(i+vec3(0,1,0)),snowHash3(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(snowHash3(i+vec3(0,0,1)),snowHash3(i+vec3(1,0,1)),f.x),mix(snowHash3(i+vec3(0,1,1)),snowHash3(i+vec3(1,1,1)),f.x),f.y),f.z);
      }
      float snowFbm(vec3 p){ return .55*snowNoise3(p)+.30*snowNoise3(p*2.13+7.1)+.15*snowNoise3(p*4.37+3.3); }
    ` : '') + shader.fragmentShader.replace('#include <map_fragment>', `
      vec3 paper = diffuseColor.rgb;
      #include <map_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb,paper*.59,.47);
    `).replace('#include <color_fragment>', ROCK_CONCAVE_CUN ? `
      #include <color_fragment>
      {
        // 凹面皴：墨只随真实几何聚散。vCun>0 为凹面/凹槽（聚墨），vCun<0 为凸棱（留白）。
        vec3 faceC = normalize(cross(dFdx(vStone), dFdy(vStone)));
        ` + (ROCK_SIDE_ORGANIC ? `// 侧面皴色改用平滑法线，避免逐三角面的明暗块
        faceC = normalize(vSmoothW);` : '') + `
        float sideC = 1. - smoothstep(.30, .95, abs(faceC.y));
        float cav = smoothstep(.010, .085, vCun);
        float ridge = smoothstep(.012, .09, -vCun);
        float inkC = clamp(.72 * cav, 0., 1.);
        float facing = smoothstep(-.2, .9, dot(faceC, normalize(vec3(-.55, .35, .75))));
        float sideInk = sideC * (1. - facing) * .26;
        vec3 tone = diffuseColor.rgb * vec3(1.07, 1.05, 1.0);
        tone = mix(tone, tone * vec3(1.10, 1.09, 1.06), ridge * .8);
        tone = mix(tone, vec3(.17, .17, .18), clamp(inkC * .88 + sideInk, 0., .88));
        diffuseColor.rgb = tone;
      }
    ` : `
      #include <color_fragment>
      // Keep exposed slabs quiet. Steeper faces carry the broken dry strokes.
      vec3 face = normalize(cross(dFdx(vStone),dFdy(vStone)));
      float steep = 1.-smoothstep(.24,.92,face.y);
      vec2 plane = vec2(vStone.z+.32*vStone.x,vStone.y-.63*vStone.x);
      float tide = inkWash(plane*2.7);
      vec2 brush = vec2(plane.x-.52*plane.y+.19*tide,plane.y+.26*plane.x);
      float washPool = inkWash(brush*vec2(4.3,2.1));
      float fiber = inkWash(brush*vec2(49.,8.));
      float grit = inkWash(plane*78.);
      float dry = smoothstep(.53,.77,washPool*.41+fiber*.40+grit*.19);
      float shadow = smoothstep(.5,.81,washPool*.6+tide*.4);
      float fade = 1.-smoothstep(.015,.07,length(fwidth(plane)));
      float ink = (.14+.86*steep)*(.36*shadow+.73*dry*fade);
      // Sparse dots along wet fractures, with clean paper around them.
      float dots = smoothstep(.69,.84,grit)*smoothstep(.52,.72,washPool)*fade;
      ink += dots*(.18+.38*steep);

      diffuseColor.rgb *= mix(vec3(1.13,1.07,1.),vec3(.13,.14,.17),min(1.,ink))
                         * (.89+.20*tide+.15*(grit-.5)*fade);
    `).replace('#include <normal_fragment_begin>', ROCK_SIDE_ORGANIC ? `
      #include <normal_fragment_begin>
      {
        normal = normalize(vSmoothN) * faceDirection;
        nonPerturbedNormal = normal;
      }
    ` : '#include <normal_fragment_begin>').replace('#include <roughnessmap_fragment>', TERRACE_SNOW_COVER ? `
      #include <roughnessmap_fragment>
      {
        // 积雪：朝上度 × 大尺度斑驳；凹坑/凹槽多积雪，凸棱与陡面露石；边缘破碎不糊成白板。
        vec3 fnS = normalize(cross(dFdx(vSnowW), dFdy(vSnowW)));
        if (dot(fnS, vSnowN) < 0.) fnS = -fnS;
        ` + (ROCK_SIDE_ORGANIC ? `// 侧面雪量改用平滑法线，避免逐三角面的雪斑拼成三角格
        fnS = normalize(vSmoothW);` : '') + `
        float upS = smoothstep(.22, .66, fnS.y);
        float bigS = snowFbm(vSnowW * .62 + vec3(2.3, 0., 5.1));
        float midS = snowFbm(vSnowW * 1.9 + vec3(11.7, 3.1, 0.));
        float fineS = snowNoise3(vSnowW * 7.5);
        float fieldS = bigS * .58 + midS * .30 + fineS * .12;
        float patchS = smoothstep(.33, .53, fieldS);
        float cavS = ${ROCK_CONCAVE_CUN ? 'smoothstep(.012, .07, vCun)' : '0.'};
        float ridgeS = ${ROCK_CONCAVE_CUN ? 'smoothstep(.015, .08, -vCun)' : '0.'};
        // 凹处：即使斑块边缘也容易留雪；凸棱：雪被风吹走
        float coverS = upS * max(max(patchS, .62 + .34 * smoothstep(.30, .70, fieldS)), cavS * .95);
        coverS *= 1. - .30 * ridgeS;
        coverS *= .86 + .14 * fineS;
        // 融雪：uRockSnow 1→0 时，薄雪与凸棱先化，凹坑与背阴余雪最后化；归零即全裸石
        float keepS = clamp(uRockSnow, 0., 1.);
        coverS = clamp((coverS - (1. - keepS) * .86) * smoothstep(0., .12, keepS), 0., 1.);
        vec3 snowLit = vec3(.95, .96, .975);
        vec3 snowShadeS = vec3(.76, .80, .85);
        vec3 snowC = mix(snowShadeS, snowLit, smoothstep(.35, .9, fnS.y));
        snowC = mix(snowC, snowShadeS, cavS * .35);
        diffuseColor.rgb = mix(diffuseColor.rgb, snowC, clamp(coverS, 0., .94));
      }
    ` : '#include <roughnessmap_fragment>');
  };
}

// Shape the existing slab in world metres. The stone-view camera looks
// along +X, so positive Z is screen right. Keep the buried base fixed.
function shapeBaiqinTerrace(rock) {
  brushTerrace(rock);
  rock.updateMatrixWorld(true);
  const geo=rock.geometry, bounds=new THREE.Box3().setFromObject(rock,true);
  const mid=bounds.getCenter(new THREE.Vector3()), inv=rock.matrixWorld.clone().invert();
  const {position,uv,color}=geo.attributes, xyz=[],tex=[],rgb=[];
  const vertex=i=>[position.getX(i),position.getY(i),position.getZ(i),
    uv.getX(i),uv.getY(i),color.getX(i),color.getY(i),color.getZ(i)];
  const half=(a,b)=>a.map((v,i)=>(v+b[i])*.5);
  const p=new THREE.Vector3();
  function emit(v){
    p.fromArray(v).applyMatrix4(rock.matrixWorld);
    const x=p.x-mid.x,z=p.z-mid.z;
    const top=THREE.MathUtils.smoothstep(p.y,bounds.max.y-1.85,bounds.max.y-.65);
    const smooth=THREE.MathUtils.smoothstep;
    p.y-=top*(.205*z+.045*x);
    // Fractured front ledge: two diagonal seams separate overlapping shelves.
    const fore=smooth(-x+.25*z,1.55,3.65)*smooth(p.y,bounds.max.y-2.4,bounds.max.y-.35);
    const cut=Math.max(0,1-Math.abs(z+.68+.41*x)*1.67);
    const slab=Math.min(1,Math.max(0,(z-.18*x+.54)*.82));
    p.x+=fore*(.22+.43*cut-.32*slab+.14*Math.sin(4*z+2*x));
    p.y-=top*.115*(z+.4*x);
    p.y-=fore*(.15+.23*cut+.36*slab+.055*Math.cos(5*z));
    // Break the projecting downstream corner along two offset bedding planes.
    const toe=smooth(z+.18*x,2.05,3.85)*smooth(p.y,bounds.max.y-3,bounds.max.y-1);
    const crack=Math.max(0,1-Math.abs(x+.37*z-1.23)*2.7);
    p.z-=toe*(.85+.34*crack+.09*Math.sin(5*x));
    p.y-=toe*(.28+.19*crack+.11*Math.cos(4*x));
    // Follow the inclined bedding with the grain, breaking up long horizontal bands.
    const grain=p.y-.57*z+.31*x;
    const fleck=vnoise2(5.3*grain,3.7*z+2*x);
    const ink=.9+.24*fleck;
    tex.push(v[3]+.27*grain+.04*fleck,v[4]+.22*z-.13*x);
    rgb.push(v[5]*ink*1.09,v[6]*ink*1.035,v[7]*ink);
    p.applyMatrix4(inv);
    xyz.push(p.x,p.y,p.z);
  }
  function split(a,b,c,n){
    if(!n){emit(a);emit(b);emit(c);return}
    const ab=half(a,b),bc=half(b,c),ca=half(c,a);
    split(a,ab,ca,n-1);split(ab,b,bc,n-1);split(ca,bc,c,n-1);split(ab,bc,ca,n-1);
  }
  for(let i=0;i<position.count;i+=3)split(vertex(i),vertex(i+1),vertex(i+2),3);
  geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(tex,2));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geo.deleteAttribute('normal');geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
  geo.userData.baiqinTerrace={x:mid.x,z:mid.z,base:bounds.max.y,origin:rock.position.clone()};
}


// 独立的卧石。各层绕 Y 轴排布，脚部嵌进台面，右侧收腰后再挑出。
// 顶面保留两只鸟的落脚区，坐标与 platformSeats 一样以旋转前的台心为原点。
function addBaiqinBoulder(slab) {
  const {x,z,base,a,cx,cz}=slab.geometry.userData.baiqinTerrace;
  const rings=[
    [[-.05,-.76],[-.12,-.39],[.03,.13],[.21,.47],[.62,.54],[1.16,.56],[1.67,.32],[1.77,-.42],[1.42,-.99],[.91,-1.12],[.39,-1.1]],
    [[-.66,-1.07],[-.48,-.57],[-.63,-.12],[-.16,.52],[.45,.65],[1.29,.73],[1.84,.42],[2.01,-.48],[1.69,-1.08],[.96,-1.4],[.16,-1.31]],
    [[-.57,-.93],[-.22,-.43],[-.36,-.04],[-.09,.44],[.51,.55],[1.13,.69],[1.74,.44],[1.87,-.25],[1.62,-1.12],[.86,-1.31],[.12,-1.19]],
    [[.01,-.84],[-.24,-.44],[-.16,.28],[-.09,.84],[.39,1.24],[1.12,1.1],[1.69,.58],[1.74,-.34],[1.53,-.96],[.82,-1.13],[.29,-1.09]],
    [[.48,-.74],[.22,-.32],[.41,.04],[.42,.51],[.8,.72],[1.28,.61],[1.5,.36],[1.53,-.34],[1.34,-.73],[.87,-.93],[.57,-.85]]
  ];
  const heights=[
    [-.44,-.46,-.52,-.58,-.63,-.64,-.61,-.57,-.45,-.42,-.42],
    [.35,.11,.15,-.09,-.1,-.15,-.07,.04,.18,.26,.21],
    [.68,.57,.53,.33,.19,.35,.51,.66,.61,.57,.54],
    [1.22,.97,1.19,.82,.66,.78,1.04,1.19,1.13,1.21,1.14],
    [1.54,1.59,1.48,1.41,1.36,1.37,1.39,1.51,1.59,1.68,1.61]
  ];
  const n=rings[0].length,verts=[],indices=[],uv=[],colors=[];
  const cos=Math.cos(a),sin=Math.sin(a);
  const pivot=new THREE.Vector3(cx+cos*(x+.8-cx)+sin*(z-cz),base,cz-sin*(x+.8-cx)+cos*(z-cz));
  // A broad submerged foot and a narrower shoulder below the overhang.
  rings.unshift(rings[0].map(([u,v],i)=>[.6+(u-.8)*1.85+.28*Math.sin(i*3),v*1.55+.25]));
  rings.splice(1,0,rings[1].map(([u,v],i)=>[.42+(u-.8)*1.59+.17*Math.cos(i),v*1.43+.31]));
  heights.unshift(rings[0].map(()=>-base-1.5));
  heights[1]=heights[1].map((h,i)=>h-.50+.28*Math.cos(i*2));
  heights.splice(1,0,rings[1].map((_,i)=>-1.98+.27*Math.sin(2*i)));
  const tones=[.24,.53,.49,.65,.78,.94,1.13];
  for(const [j,ring] of rings.entries())for(const [i,[dx,dz]] of ring.entries()){
    const h=heights[j][i],k=tones[j]*(.88+.2*vnoise2(dx*4,dz*4));
    verts.push(cos*(dx-.8)+sin*dz,h,-sin*(dx-.8)+cos*dz);
    uv.push(.31*dx+.19*h,.47*dz-.32*h);
    colors.push(.54*k,.45*k,.34*k);
    const u=j*n+i,v=j*n+(i+1)%n;
    if(j)indices.push(u-n,v-n,u,u,v-n,v);
    if(i>0&&i<n-1){
      if(!j)indices.push(0,u+1,u);
      if(j===rings.length-1)indices.push(j*n,u,u+1);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  const boulder=new THREE.Mesh(geo,slab.material);
  boulder.name='BaiqinBoulder';
  boulder.position.copy(pivot);
  boulder.castShadow=boulder.receiveShadow=true;
  // Independent bank stone, in the same world space as the platform.
  slab.parent.add(boulder);
  boulder.updateWorldMatrix(true,false);
  return boulder;
}

// ── 主大石台：左侧突角削成与石头包衔接的斜坡 + 绕自身中心顺时针水平旋转 30°（2026-12-22）──
// 石畔视角相机沿 +X 看，屏幕左 = 世界 -Z；左侧突角即 -Z 侧向外悬挑的高台。
// ROCK_LEFT_SLOPE = false → 不削左侧突角（回滚）。
const ROCK_LEFT_SLOPE = true;
const ROCK_LEFT_SLOPE_DROP = .79;    // 左侧外缘顶面最多压低（米）
const ROCK_LEFT_SLOPE_PULL = 1.0;   // 左侧外缘最多向内（+Z）收进（米）
// ROCK_ROTATE_CW_DEG = 0 → 不旋转（回滚）。俯视顺时针 = 绕 +Y 轴负角度。
const ROCK_ROTATE_CW_DEG = 30;

function reshapeMainStoneForRockRotate(rock) {
  rock.updateMatrixWorld(true);
  const geo = rock.geometry;
  if (ROCK_LEFT_SLOPE) {
    const pos = geo.attributes.position;
    const inv = rock.matrixWorld.clone().invert();
    const p = new THREE.Vector3();
    const sm = THREE.MathUtils.smoothstep;
    // 斜坡方向：从石头包左前缘（靠 -Z 一侧）指向左侧外缘，略带 +X→-X 的斜向
    const ax = -0.30, az = -0.954, al = Math.hypot(ax, az);
    const dx0 = ax / al, dz0 = az / al;
    const S0 = 0.35, S1 = 4.45; // 坡起点 / 左侧外缘（沿坡向的投影距离）
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(rock.matrixWorld);
      const s = (p.x - 8.9) * dx0 + (p.z - 1.95) * dz0;
      if (s <= S0) continue;
      const t = Math.min(1, (s - S0) / (S1 - S0));
      const prof = Math.pow(t, 0.9);
      // 只动上部：坡起点附近只动顶面，越靠外缘连悬挑的侧壁一起收
      const yLow = 2.2 - 1.2 * t;
      const up = sm(p.y, yLow, yLow + 0.6);
      const w = up * prof;
      if (w <= 0.0005) continue;
      p.y -= ROCK_LEFT_SLOPE_DROP * w;
      const pull = ROCK_LEFT_SLOPE_PULL * w;
      // 收进方向与外凸方向 (dx0,dz0) 相反：向石头包一侧（+Z）收回悬挑
      p.x -= dx0 * pull; p.z -= dz0 * pull;
      p.applyMatrix4(inv);
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    pos.needsUpdate = true;
    geo.deleteAttribute('normal'); geo.computeVertexNormals();
    geo.computeBoundingBox(); geo.computeBoundingSphere();
  }
  if (ROCK_ROTATE_CW_DEG) {
    rock.updateMatrixWorld(true);
    const c = new THREE.Box3().setFromObject(rock, true).getCenter(new THREE.Vector3());
    const a = -THREE.MathUtils.degToRad(ROCK_ROTATE_CW_DEG);
    const dx = rock.position.x - c.x, dz = rock.position.z - c.z;
    const cs = Math.cos(a), sn = Math.sin(a);
    // Three.js 绕 Y 旋转 a：x' = cos·x + sin·z，z' = -sin·x + cos·z
    rock.position.x = c.x + cs * dx + sn * dz;
    rock.position.z = c.z - sn * dx + cs * dz;
    rock.rotation.y += a;
    if(geo.userData.baiqinTerrace)Object.assign(geo.userData.baiqinTerrace,{a,cx:c.x,cz:c.z});
    rock.updateMatrixWorld(true);
  }
}


// ── 回滚开关：主石台石包右移 + 凹面皴（2026-12-25）──
// 用户俯视图（左上苍松、右上老梅、右侧翠竹、左侧溪岸）：平台“右侧”= 屏幕右 = 世界方向 (0.927, 0, 0.375)。
// ROCK_MOUND_RIGHT = false → 石包回到平台中央原位（回滚）。
const ROCK_MOUND_RIGHT = true;
const ROCK_MOUND_RIGHT_SHIFT = 3.22;   // 沿俯视屏幕右方向平移（米）
const ROCK_MOUND_RIGHT_DIR = [.26,.966]; // 世界 (x, z)
// ROCK_CONCAVE_CUN = false → 恢复原贴图 + 平涂笔触皴，且不雕刻凹面（回滚）。
// ROCK_CONCAVE_CUN = true  → 去掉主石台/石包上平铺的黑条条贴图与平涂笔触；在顶面与侧壁顶点上
//                            凿出不规则的斧劈凹槽/凹面块，并按顶点凹度（邻域平均高度 − 自身高度）
//                            与面内曲率在凹面聚墨、凸棱留白。
const ROCK_CONCAVE_CUN = true;
// TERRACE_SNOW_COVER = false → 主石台与石头包（BaiqinBoulder）不覆积雪（回滚）。
// TERRACE_SNOW_COVER = true  → 仅在着色器里按世界法线朝上度 + 噪声斑驳 + 凹面（aCun）给主石台/石包覆自然积雪，
//                              不改任何顶点，栖位 / supportHeight / 攀岩高度不受影响。
const TERRACE_SNOW_COVER = true;

function refineBaiqinMoundAndCun(slab, boulder) {
  slab.updateMatrixWorld(true);
  if (ROCK_MOUND_RIGHT && ROCK_MOUND_RIGHT_SHIFT) {
    const d = new THREE.Vector3(ROCK_MOUND_RIGHT_DIR[0], 0, ROCK_MOUND_RIGHT_DIR[1]).normalize().multiplyScalar(ROCK_MOUND_RIGHT_SHIFT);
    const wp = boulder.getWorldPosition(new THREE.Vector3()).add(d);
    boulder.parent.worldToLocal(wp);
    boulder.position.copy(wp);
    boulder.userData.moundShiftWorld = [d.x, d.z];
    boulder.updateWorldMatrix(true, false);
  }
  if (ROCK_MOUND_RIGHT) {
    // Recede the upper bank beside the boulder, leaving the low ledges in place.
    const pos=slab.geometry.attributes.position,p=new THREE.Vector3();
    const inv=slab.matrixWorld.clone().invert(),bx=boulder.position.x;
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i).applyMatrix4(slab.matrixWorld);
      const dx=p.x-bx;
      const w=(1-THREE.MathUtils.smoothstep(Math.abs(dx),1.25,2.45))*THREE.MathUtils.smoothstep(p.y,.18,.84);
      const lip=boulder.position.z-1.94+.09*Math.sin(4*dx)+.08*dx;
      const d=Math.max(0,p.z-lip);
      p.z-=w*(d-.26*Math.tanh(d/.26));
      p.applyMatrix4(inv); pos.setXYZ(i,p.x,p.y,p.z);
    }
    slab.geometry.computeBoundingBox(); slab.geometry.computeBoundingSphere();
  }
  if (ROCK_CONCAVE_CUN) carveConcaveCun(slab, boulder);
  if (ROCK_SIDE_ORGANIC && !slab.geometry.index) weldTerrace(slab.geometry);
  organicRockSides(slab, boulder);
}

// 细分索引几何（中点四分），让石包有足够顶点凿凹槽
function subdivideIndexed(geo, levels) {
  for (let l = 0; l < levels; l++) {
    const pos = geo.attributes.position, uv = geo.attributes.uv, col = geo.attributes.color;
    const idx = geo.index.array;
    const P = [], U = [], C = [], I = [];
    for (let i = 0; i < pos.count; i++) {
      P.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      if (uv) U.push(uv.getX(i), uv.getY(i));
      if (col) C.push(col.getX(i), col.getY(i), col.getZ(i));
    }
    const mids = new Map();
    const mid = (a, b) => {
      const k = a < b ? a + '_' + b : b + '_' + a;
      if (mids.has(k)) return mids.get(k);
      const n = P.length / 3;
      P.push((P[a*3]+P[b*3])*.5, (P[a*3+1]+P[b*3+1])*.5, (P[a*3+2]+P[b*3+2])*.5);
      if (uv) U.push((U[a*2]+U[b*2])*.5, (U[a*2+1]+U[b*2+1])*.5);
      if (col) C.push((C[a*3]+C[b*3])*.5, (C[a*3+1]+C[b*3+1])*.5, (C[a*3+2]+C[b*3+2])*.5);
      mids.set(k, n);
      return n;
    };
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t], b = idx[t+1], c = idx[t+2];
      const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      I.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    if (uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    if (col) geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    geo.setIndex(I);
  }
}

function subdivideNonIndexed(geo) {
  const pos = geo.attributes.position, uv = geo.attributes.uv, col = geo.attributes.color;
  const P = [], U = [], C = [];
  const v = (i, j, t) => {
    const ax = pos.getX(i), ay = pos.getY(i), az = pos.getZ(i);
    const bx = pos.getX(j), by = pos.getY(j), bz = pos.getZ(j);
    P.push(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t);
    if (uv) { const au = uv.getX(i), av = uv.getY(i); U.push(au + (uv.getX(j) - au) * t, av + (uv.getY(j) - av) * t); }
    if (col) { const ar = col.getX(i), ag = col.getY(i), ab = col.getZ(i); C.push(ar + (col.getX(j) - ar) * t, ag + (col.getY(j) - ag) * t, ab + (col.getZ(j) - ab) * t); }
  };
  const tri = (a, b, c) => { v(a, a, 0); v(b, b, 0); v(c, c, 0); };
  // midpoint via index pairs: store corners then mids
  const pushV = (x, y, z, u0, u1, c0, c1, c2) => { P.push(x, y, z); if (uv) U.push(u0, u1); if (col) C.push(c0, c1, c2); };
  const get = i => [pos.getX(i), pos.getY(i), pos.getZ(i), uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0, col ? col.getX(i) : 0, col ? col.getY(i) : 0, col ? col.getZ(i) : 0];
  const midp = (A, B) => A.map((x, k) => (x + B[k]) * .5);
  P.length = 0; U.length = 0; C.length = 0;
  for (let i = 0; i < pos.count; i += 3) {
    const A = get(i), B = get(i + 1), Cc = get(i + 2);
    const AB = midp(A, B), BC = midp(B, Cc), CA = midp(Cc, A);
    for (const q of [A, AB, CA, AB, B, BC, CA, BC, Cc, AB, BC, CA]) pushV(q[0], q[1], q[2], q[3], q[4], q[5], q[6], q[7]);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  if (uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  if (col) geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  geo.deleteAttribute('normal');
}

// Weld before carving. UV seams on the original non-indexed slab must not
// split the displacement field. The ink material uses world coordinates.
function weldTerrace(geo) {
  const {position, color, uv}=geo.attributes;
  const points=[], colors=[], tex=[], index=[], ids=new Map();
  for(let i=0;i<position.count;i++){
    const x=position.getX(i), y=position.getY(i), z=position.getZ(i);
    const key=[x,y,z].map(v=>Math.round(v*1e5)).join(',');
    if(!ids.has(key)){
      ids.set(key,ids.size);
      points.push(x,y,z);
      colors.push(color.getX(i),color.getY(i),color.getZ(i));
      tex.push(uv.getX(i),uv.getY(i));
    }
    index.push(ids.get(key));
  }
  geo.setIndex(index);
  geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(tex,2));
  geo.deleteAttribute('normal');
}

function carveConcaveCun(slab, boulder) {
  subdivideIndexed(boulder.geometry, 3);
  if (!slab.geometry.index) subdivideNonIndexed(slab.geometry);
  if (ROCK_SIDE_ORGANIC) weldTerrace(slab.geometry);
  boulder.geometry.deleteAttribute('normal'); // 细分后旧法线长度不匹配，必须重算
  slab.updateMatrixWorld(true);
  boulder.updateWorldMatrix(true, false);
  const sm = THREE.MathUtils.smoothstep;
  let seed = 20261225;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
  const terraceTop = (x, z) => {
    ray.ray.origin.set(x, 30, z);
    const h = ray.intersectObject(slab, false)[0];
    return h ? h.point.y : -99;
  };
  const cuts = [];
  const box = new THREE.Box3().setFromObject(slab, false);
  const bc = boulder.getWorldPosition(new THREE.Vector3());
  for (let k = 0; k < 150; k++) {
    const x = box.min.x + rnd() * (box.max.x - box.min.x);
    const z = box.min.z + rnd() * (box.max.z - box.min.z);
    const y = terraceTop(x, z);
    if (y < 1.55) continue;
    if (Math.hypot(x - bc.x, z - bc.z) < 1.75) continue;
    cuts.push({ x, z, ang: rnd() * Math.PI, len: .55 + rnd() * .95, wid: .24 + rnd() * .26, depth: .15 + rnd() * .13, top: true });
  }
  for (let k = 0; k < 40; k++) {
    const x = box.min.x + rnd() * (box.max.x - box.min.x);
    const z = box.min.z + rnd() * (box.max.z - box.min.z);
    const y = terraceTop(x, z);
    if (y < 1.55) continue;
    if (Math.hypot(x - bc.x, z - bc.z) < 1.9) continue;
    cuts.push({ x, z, ang: rnd() * Math.PI, len: .7 + rnd() * .7, wid: .55 + rnd() * .5, depth: .10 + rnd() * .08, top: true, soft: true });
  }
  for (let k = 0; k < 90; k++) {
    const x = box.min.x + rnd() * (box.max.x - box.min.x);
    const z = box.min.z + rnd() * (box.max.z - box.min.z);
    cuts.push({ x, z, ang: rnd() * Math.PI, len: .5 + rnd() * .9, wid: .18 + rnd() * .2, depth: .06 + rnd() * .06, top: false });
  }
  const bcuts = [];
  for (let k = 0; k < 26; k++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 1.0;
    bcuts.push({ x: bc.x + Math.cos(a) * r, z: bc.z + Math.sin(a) * r, ang: rnd() * Math.PI, len: .32 + rnd() * .5, wid: .16 + rnd() * .16, depth: .09 + rnd() * .07, top: true });
  }
  for (let k = 0; k < 30; k++) {
    const a = rnd() * Math.PI * 2, r = 1.6;
    bcuts.push({ x: bc.x + Math.cos(a) * r, z: bc.z + Math.sin(a) * r, ang: rnd() * Math.PI, len: .35 + rnd() * .6, wid: .14 + rnd() * .14, depth: .05 + rnd() * .05, top: false });
  }

  const carveMesh = (mesh, list, isBoulder) => {
    const geo = mesh.geometry;
    geo.computeVertexNormals();
    const pos = geo.attributes.position, nor = geo.attributes.aSmoothN || geo.attributes.normal;
    const mw = mesh.matrixWorld, inv = mw.clone().invert();
    const nm = new THREE.Matrix3().getNormalMatrix(mw);
    const p = new THREE.Vector3(), n = new THREE.Vector3();
    const world = [];
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(mw);
      n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
      world.push([p.x, p.y, p.z, n.x, n.y, n.z]);
    }
    for (let i = 0; i < pos.count; i++) {
      let [x, y, z, nx, ny, nz] = world[i];
      const up = Math.abs(ny);
      let disp = 0;
      for (const c of list) {
        const dx = x - c.x, dz = z - c.z;
        if (Math.abs(dx) > 2.2 || Math.abs(dz) > 2.2) continue;
        const ca = Math.cos(c.ang), sa = Math.sin(c.ang);
        if (c.top) {
          if (ny < .5) continue;
          const u = dx * ca + dz * sa, v = -dx * sa + dz * ca;
          const vv = v < 0 ? v / (c.wid * .55) : v / (c.wid * 1.25);
          const uu = u / c.len;
          const q = uu * uu + vv * vv;
          if (q >= 1) continue;
          const prof = c.soft ? (1 - q) * (1 - q) : Math.pow(1 - q, 1.3);
          disp += c.depth * prof * sm(ny, .5, .8);
        } else {
          if (up > .62) continue;
          const hl = Math.hypot(nx, nz) || 1;
          const tx = -nz / hl, tz = nx / hl;
          const u = dx * tx + dz * tz;
          const along = dx * nx / hl + dz * nz / hl;
          if (Math.abs(along) > 1.2) continue;
          const vv = u < 0 ? u / (c.wid * .6) : u / (c.wid * 1.3);
          const yy = (y - c.yc) / c.len;
          const q = vv * vv + yy * yy;
          if (q >= 1) continue;
          disp += c.depth * Math.pow(1 - q, 1.3) * (1 - sm(up, .45, .62));
        }
      }
      if (disp > 0) {
        disp = Math.min(disp, isBoulder ? .17 : .30);
        x -= nx * disp; y -= ny * disp; z -= nz * disp;
        p.set(x, y, z).applyMatrix4(inv);
        pos.setXYZ(i, p.x, p.y, p.z);
      }
      world[i][0] = x; world[i][1] = y; world[i][2] = z;
    }
    pos.needsUpdate = true;
    geo.deleteAttribute('normal'); geo.computeVertexNormals();
    geo.computeBoundingBox(); geo.computeBoundingSphere();
    return world;
  };
  for (const c of cuts) if (!c.top) { const y = terraceTop(c.x, c.z); c.yc = (y > -50 ? y : 2.2) - .55 - rnd() * .6; }
  for (const c of bcuts) if (!c.top) c.yc = bc.y + .1 + rnd() * .8;
  const slabWorld = carveMesh(slab, cuts, false);
  const boWorld = carveMesh(boulder, bcuts, true);

  const bakeCavity = (mesh, world) => {
    const n = world.length;
    const cell = .42;
    const grid = new Map();
    const key = (x, y, z) => Math.floor(x / cell) + ',' + Math.floor(y / cell) + ',' + Math.floor(z / cell);
    for (let i = 0; i < n; i++) {
      const k = key(world[i][0], world[i][1], world[i][2]);
      let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(i);
    }
    const cav = new Float32Array(n);
    const R = .40;
    for (let i = 0; i < n; i++) {
      const [x, y, z, nx, ny, nz] = world[i];
      let sum = 0, wsum = 0;
      const gx = Math.floor(x / cell), gy = Math.floor(y / cell), gz = Math.floor(z / cell);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
        const arr = grid.get((gx + a) + ',' + (gy + b) + ',' + (gz + c));
        if (!arr) continue;
        for (const j of arr) {
          const w = world[j];
          const dx = w[0] - x, dy = w[1] - y, dz = w[2] - z;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 > R * R || d2 < 1e-8) continue;
          if (w[3] * nx + w[4] * ny + w[5] * nz < .55) continue;
          const wgt = 1 - Math.sqrt(d2) / R;
          sum += (dx * nx + dy * ny + dz * nz) * wgt;
          wsum += wgt;
        }
      }
      cav[i] = wsum > 0 ? sum / wsum : 0;
    }
    mesh.geometry.setAttribute('aCun', new THREE.BufferAttribute(cav, 1));    return cav;
  };
  if (ROCK_SIDE_ORGANIC) return; // 侧壁位移后统一重算皴值
  const c1 = bakeCavity(slab, slabWorld);
  const c2 = bakeCavity(boulder, boWorld);
  const stat = a => { let mn = 1e9, mx = -1e9, pos = 0; for (const v of a) { mn = Math.min(mn, v); mx = Math.max(mx, v); if (v > .012) pos++; } return [+mn.toFixed(3), +mx.toFixed(3), pos, a.length]; };
  console.log('[concaveCun] slab cavity', stat(c1), 'boulder cavity', stat(c2), 'cuts', cuts.length, bcuts.length);
}

// ── 回滚开关：主石台侧面去规则三角面，改自然风化岩面（2026-12-25）──
// 来源：主石台由 detail 2 二十面体斜切平面生成，之后虽细分，但侧面仍保留大块共面区域；
//       flatShading 下这些共面小三角连成排列整齐的大三角/菱形折面，像低多边形晶体。
// ROCK_SIDE_ORGANIC = false → 侧面保持原规则折面（回滚）。
// ROCK_SIDE_ORGANIC = true  → 只动侧壁。位移与侧面权重都只由“世界位置”决定（邻域平均法向也按位置取样），
//       因此原本几乎重合但未焊接的重复顶点得到几乎相同的位移，表面不会被撕开；
//       沿邻域平均法向叠加小幅、连续的起伏（大小不一的风化块面与浅凹），不做横向错动，幅度 ≤ .12。
//       朝上的顶面与石包顶权重为 0，不位移。之后重算 aCun。
//       侧面着色改用按位置邻域平均的平滑法线 aSmoothN，不再显示逐三角面的明暗拼接。
const ROCK_SIDE_ORGANIC = true;

function organicRockSides(slab, boulder) {
  if (!ROCK_SIDE_ORGANIC) return;
  const hash3 = (x, y, z) => {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
  const sm = t => t * t * (3 - 2 * t);
  const noise3 = (x, y, z) => {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    const fx = sm(x - ix), fy = sm(y - iy), fz = sm(z - iz);
    const L = (a, b, t) => a + (b - a) * t;
    const c = (dx, dy, dz) => hash3(ix + dx, iy + dy, iz + dz);
    return L(L(L(c(0,0,0), c(1,0,0), fx), L(c(0,1,0), c(1,1,0), fx), fy),
             L(L(c(0,0,1), c(1,0,1), fx), L(c(0,1,1), c(1,1,1), fx), fy), fz);
  };
  const fbm = (x, y, z) => .55 * noise3(x, y, z) + .3 * noise3(x * 2.07 + 5.2, y * 2.07 + 1.3, z * 2.07 + 9.1) + .15 * noise3(x * 4.13 + 2.2, y * 4.13 + 7.7, z * 4.13 + 3.9);
  const sstep = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

  const process = (mesh, isBoulder) => {
    mesh.updateWorldMatrix(true, false);
    const geo = mesh.geometry, pos = geo.attributes.position, index = geo.index;
    const mw = mesh.matrixWorld, inv = mw.clone().invert();
    const N = pos.count;
    const p = new THREE.Vector3();
    const W = new Float64Array(N * 3);
    for (let i = 0; i < N; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(mw);
      W[i*3] = p.x; W[i*3+1] = p.y; W[i*3+2] = p.z;
    }
    // 面积加权面法线 → 顶点
    const FN = new Float64Array(N * 3); // per vertex accumulated
    const triCount = index ? index.count / 3 : N / 3;
    const VI = k => index ? index.getX(k) : k;
    for (let t = 0; t < triCount; t++) {
      const a = VI(t*3), b = VI(t*3+1), c = VI(t*3+2);
      const ux = W[b*3]-W[a*3], uy = W[b*3+1]-W[a*3+1], uz = W[b*3+2]-W[a*3+2];
      const vx = W[c*3]-W[a*3], vy = W[c*3+1]-W[a*3+1], vz = W[c*3+2]-W[a*3+2];
      const cx = uy*vz - uz*vy, cy = uz*vx - ux*vz, cz = ux*vy - uy*vx;
      for (const q of [a, b, c]) { FN[q*3] += cx; FN[q*3+1] += cy; FN[q*3+2] += cz; }
    }
    // 位置邻域平均法向：半径 R 内按距离加权，结果只取决于位置 → 近重合顶点得到同一法向
    const R = .16, cell = R;
    const grid = new Map();
    const key = (x, y, z) => Math.floor(x / cell) + ',' + Math.floor(y / cell) + ',' + Math.floor(z / cell);
    // 用唯一位置代表，避免重复顶点重复计权
    const reps = [];
    const seen = new Set();
    for (let i = 0; i < N; i++) {
      const k = Math.round(W[i*3] * 1e4) + ',' + Math.round(W[i*3+1] * 1e4) + ',' + Math.round(W[i*3+2] * 1e4);
      if (seen.has(k)) continue;
      seen.add(k); reps.push(i);
    }
    for (const i of reps) { const k = key(W[i*3], W[i*3+1], W[i*3+2]); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(i); }
    const nbNormal = (x, y, z) => {
      let sx = 0, sy = 0, sz = 0;
      const gx = Math.floor(x / cell), gy = Math.floor(y / cell), gz = Math.floor(z / cell);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
        const arr = grid.get((gx + a) + ',' + (gy + b) + ',' + (gz + c));
        if (!arr) continue;
        for (const j of arr) {
          const dx = W[j*3] - x, dy = W[j*3+1] - y, dz = W[j*3+2] - z;
          const d = Math.hypot(dx, dy, dz);
          if (d > R) continue;
          const l = Math.hypot(FN[j*3], FN[j*3+1], FN[j*3+2]) || 1;
          const w = 1 - d / R + 1e-3;
          sx += FN[j*3] / l * w; sy += FN[j*3+1] / l * w; sz += FN[j*3+2] / l * w;
        }
      }
      const l = Math.hypot(sx, sy, sz) || 1;
      return [sx / l, sy / l, sz / l];
    };

    const amp = isBoulder ? .07 : .12;
    const nmInv = new THREE.Matrix3().getNormalMatrix(mw).invert();
    const smN = new Float32Array(N * 3);
    let moved = 0, maxD = 0;
    for (let i = 0; i < N; i++) {
      const x = W[i*3], y = W[i*3+1], z = W[i*3+2];
      const [nx, ny, nz] = nbNormal(x, y, z);
      // 侧面权重：邻域法向越平越是侧壁；朝上顶面为 0
      const w = 1 - sstep(.48, .74, ny);
      if (w <= 0) continue;
      const wx = x + .6 * (fbm(x * .45 + 3.1, y * .45, z * .45) - .5) * 2;
      const wy = y + .4 * (fbm(x * .45, y * .45 + 7.3, z * .45 + 1.7) - .5) * 2;
      const wz = z + .6 * (fbm(x * .45 + 8.8, y * .45 + 2.6, z * .45 + 4.4) - .5) * 2;
      const big = (fbm(wx * .5 + 1.7, wy * .45 + 4.2, wz * .5 + 2.9) - .5) * 2;
      const lump = (fbm(wx * 1.1 + 4.4, wy * 1.0 + 2.2, wz * 1.1 + 8.1) - .5) * 2;
      const pit = (fbm(wx * 2.2 + 1.1, wy * 2.0 + 6.6, wz * 2.2 + 3.5) - .5) * 2;
      const blocky = Math.tanh(lump * 1.8);
      let d = amp * (1.0 * big + .8 * blocky + .35 * pit) * w;
      d = Math.max(-.12, Math.min(.12, d));
      p.set(x + nx * d, y + ny * d, z + nz * d).applyMatrix4(inv);
      pos.setXYZ(i, p.x, p.y, p.z);
      moved++; maxD = Math.max(maxD, Math.abs(d));
    }
    pos.needsUpdate = true;
    geo.deleteAttribute('normal'); geo.computeVertexNormals();
    geo.computeBoundingBox(); geo.computeBoundingSphere();
    // Smooth over connected neighbours only. Nearby opposite walls under
    // an overhang should never influence one another.
    const links=Array.from({length:N},()=>new Set());
    for(let t=0;t<index.count;t+=3){
      const a=VI(t),b=VI(t+1),c=VI(t+2);
      links[a].add(b).add(c);links[b].add(a).add(c);links[c].add(a).add(b);
    }
    const nm=new THREE.Matrix3().getNormalMatrix(mw);
    let normals=links.map((_,i)=>new THREE.Vector3().fromBufferAttribute(geo.attributes.normal,i).applyNormalMatrix(nm));
    for(let step=0;step<3;step++){
      normals=links.map((ring,i)=>{
        const sum=normals[i].clone().multiplyScalar(2);
        for(const j of ring)if(normals[i].dot(normals[j])>-.15)sum.add(normals[j]);
        return sum.normalize();
      });
    }
    for(let i=0;i<N;i++){
      normals[i].applyMatrix3(nmInv).normalize().toArray(smN,i*3);
    }
    geo.setAttribute('aSmoothN', new THREE.BufferAttribute(smN, 3));
    return [moved, +maxD.toFixed(3), N];
  };

  const stats = [process(slab, false)];
  if (boulder) stats.push(process(boulder, true));

  const bake = mesh => {
    if (!mesh || !ROCK_CONCAVE_CUN) return;
    const geo = mesh.geometry; geo.computeVertexNormals();
    const pos = geo.attributes.position, nor = geo.attributes.aSmoothN || geo.attributes.normal;
    const nm = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
    const p = new THREE.Vector3(), n = new THREE.Vector3();
    const world = [];
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
      world.push([p.x, p.y, p.z, n.x, n.y, n.z]);
    }
    const cnt = world.length, cell = .42, grid = new Map();
    const key = (x, y, z) => Math.floor(x / cell) + ',' + Math.floor(y / cell) + ',' + Math.floor(z / cell);
    for (let i = 0; i < cnt; i++) { const k = key(world[i][0], world[i][1], world[i][2]); let arr = grid.get(k); if (!arr) grid.set(k, arr = []); arr.push(i); }
    const cav = new Float32Array(cnt), R = .40;
    for (let i = 0; i < cnt; i++) {
      const [x, y, z, nxx, nyy, nzz] = world[i];
      let sum = 0, wsum = 0;
      const gx = Math.floor(x / cell), gy = Math.floor(y / cell), gz = Math.floor(z / cell);
      for (let aa = -1; aa <= 1; aa++) for (let bb = -1; bb <= 1; bb++) for (let cc = -1; cc <= 1; cc++) {
        const arr = grid.get((gx + aa) + ',' + (gy + bb) + ',' + (gz + cc));
        if (!arr) continue;
        for (const j of arr) {
          const w = world[j];
          const dx = w[0] - x, dy = w[1] - y, dz = w[2] - z;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 > R * R || d2 < 1e-8) continue;
          if (w[3] * nxx + w[4] * nyy + w[5] * nzz < .55) continue;
          const wgt = 1 - Math.sqrt(d2) / R;
          sum += (dx * nxx + dy * nyy + dz * nzz) * wgt;
          wsum += wgt;
        }
      }
      cav[i] = wsum > 0 ? sum / wsum : 0;
    }
    geo.setAttribute('aCun', new THREE.BufferAttribute(cav, 1));
  };
  bake(slab); bake(boulder);
  console.log('[sideOrganic]', JSON.stringify(stats));
}
