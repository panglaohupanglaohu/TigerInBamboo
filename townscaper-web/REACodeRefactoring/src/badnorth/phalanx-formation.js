/**
 * phalanx-formation.js — Bad North 方阵站位 + 分层兵模 + 头顶朝向 gizmo + navmesh 三角线框（P4 原创重构，纯函数）。
 *
 * 依据 817323301357948928（2017-01-06，421 帧 / 12.6s，artifacts/coverage/817323301357948928-review.md）：
 *   · 0–3s：三块台地上各站一团兵，白 / 浅骨色头盔 + 深蓝披风身体，镜头推近，方阵不散不走；
 *   · 3–6s：台面被剖成三角形、深灰细边线 —— navmesh 调试图层；
 *   · 6–12.6s：近景只剩一队 9 人（3×3），每人头顶一根竖直蓝紫细箭头（朝向 gizmo），披风两三片叠在一起，头盔白圆顶带窄檐。
 * REACode 只读参考：src/navgrid.js（Squad：单位只跟路径点、智能在路径里）、src/unitbatch.js（10px 下靠「白盔 + 深蓝身」对比读出是个兵）。
 * 那两份都没有「队形槽位 / 分层兵模 / 朝向 gizmo / 三角线框」，这里按画面自行设计：
 *   phalanxSlots   队伍中心 + 朝向 → rows×cols 槽（第 0 排在最前），间距固定，全部同朝向，确定性；
 *   unitLayers     每个槽一组分层零件：身体 → 披风 3 片（越往后越宽越暗、逐片后移）→ 头盔圆顶 → 窄檐，按 layer 序叠；
 *   facingGizmo    头顶竖杆（画面里的蓝紫细线）+ 杆顶一根沿朝向的水平短箭头与两根倒钩；
 *   navTriangles   台面多边形 → 三角（四边形沿短对角线切，其余扇形），triangleEdges 去重出线框边。
 * 不依赖 three / DOM；坐标约定与 r62-layers 相同：朝向角 face = atan2(dx, dz)，前向 (sin face, cos face)。
 */

export const PHALANX = { rows: 3, cols: 3, spacing: 0.26 };

/** 兵模尺寸（世界单位，按 spacing 0.26 下的近景比例：身体宽约为间距的 0.45，头盔在身体顶上）。 */
export const UNIT = { bodyW: 0.12, bodyH: 0.17, bodyD: 0.09, helmR: 0.055, brimR: 0.07, brimH: 0.012, cloakLayers: 3 };

/** 画面取色：头盔浅骨白、身体深蓝、披风三片由近到远逐片变暗、gizmo 蓝紫。 */
export const PHALANX_COLORS = {
  body: '#2f4d6b', helm: '#e4e0d4', brim: '#cfc9b8',
  cloak: ['#2a4562', '#223a54', '#1b3046'], gizmo: '#6b6cf0', nav: '#3a3f45',
};

const fwd = (face) => [Math.sin(face), Math.cos(face)];
const right = (face) => [Math.cos(face), -Math.sin(face)];

/**
 * 方阵槽位：rows 排 × cols 列，第 0 排在最前（朝向方向），列从左到右。
 * stagger>0 时奇数排横移 stagger·spacing（错位排）；默认 0 = 画面里的正方阵。
 * @returns {{index,row,col,rank,x,y,z,facing}[]}
 */
export function phalanxSlots({ x = 0, y = 0, z = 0, facing = 0, rows = PHALANX.rows, cols = PHALANX.cols, spacing = PHALANX.spacing, stagger = 0 } = {}) {
  if (!(rows >= 1 && cols >= 1 && spacing > 0)) throw new RangeError('phalanxSlots: rows/cols ≥1, spacing >0');
  const [fx, fz] = fwd(facing), [rx, rz] = right(facing), out = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const along = ((rows - 1) / 2 - r) * spacing, side = (c - (cols - 1) / 2 + (r % 2 ? stagger : 0)) * spacing;
    out.push({ index: out.length, row: r, col: c, rank: r === 0 ? 'front' : r === rows - 1 ? 'rear' : 'mid',
      x: x + fx * along + rx * side, y, z: z + fz * along + rz * side, facing });
  }
  return out;
}

/** 槽之间最小水平距离（验收：须 ≥ 兵身宽，否则互相穿插）。 */
export function minSlotGap(slots) {
  let m = Infinity;
  for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) m = Math.min(m, Math.hypot(slots[i].x - slots[j].x, slots[i].z - slots[j].z));
  return m;
}

/**
 * 一个兵的分层零件（世界坐标盒，yaw = 朝向）。layer 是叠放序：0 身体、1..3 披风（逐片后移 / 变宽 / 变暗）、4 头盔、5 窄檐。
 * 披风挂在背后：中心沿 −前向 偏 bodyD/2 + k·0.012，宽从 1.05 倍身宽逐片加 8%，高从 0.9 倍身高逐片减 8%（下摆参差 → 画面里的「两三片叠在一起」）。
 */
export function unitLayers(slot, unit = UNIT, colors = PHALANX_COLORS) {
  const [fx, fz] = fwd(slot.facing), at = (back, h) => [slot.x - fx * back, slot.y + h, slot.z - fz * back];
  const parts = [{ name: 'body', layer: 0, color: colors.body, center: at(0, unit.bodyH / 2), size: [unit.bodyW, unit.bodyH, unit.bodyD], yaw: slot.facing }];
  for (let k = 0; k < unit.cloakLayers; k++) {
    const h = unit.bodyH * (0.9 - 0.08 * k), w = unit.bodyW * (1.05 + 0.08 * k);
    parts.push({ name: 'cloak' + k, layer: 1 + k, color: colors.cloak[k % colors.cloak.length], center: at(unit.bodyD / 2 + 0.006 + k * 0.012, unit.bodyH - h / 2), size: [w, h, 0.008], yaw: slot.facing });
  }
  const top = unit.bodyH;
  parts.push({ name: 'helm', layer: 1 + unit.cloakLayers, color: colors.helm, center: at(0, top + unit.helmR * 0.55), size: [unit.helmR * 2, unit.helmR * 1.1, unit.helmR * 2], yaw: slot.facing, shape: 'dome' });
  parts.push({ name: 'brim', layer: 2 + unit.cloakLayers, color: colors.brim, center: at(0, top + unit.brimH / 2), size: [unit.brimR * 2, unit.brimH, unit.brimR * 2], yaw: slot.facing, shape: 'disc' });
  return parts;
}

/** 头盔顶高（gizmo 从这里起杆）。 */
export const headTop = (slot, unit = UNIT) => slot.y + unit.bodyH + unit.helmR * 1.1;

/**
 * 头顶朝向 gizmo：竖杆 stem（画面里的蓝紫细线）+ 杆顶沿朝向的水平箭杆 shaft + 两根倒钩 barbs。
 * 返回线段列表 [[x,y,z],[x,y,z]]，全部是端点坐标（three 侧直接塞 LineSegments）。
 */
export function facingGizmo(slot, { stem = 0.22, arrow = 0.12, barb = 0.045, unit = UNIT } = {}) {
  const [fx, fz] = fwd(slot.facing), [rx, rz] = right(slot.facing);
  const y0 = headTop(slot, unit), y1 = y0 + stem, base = [slot.x, y1, slot.z];
  const tip = [slot.x + fx * arrow, y1, slot.z + fz * arrow];
  const back = (s) => [tip[0] - fx * barb + rx * barb * s, y1, tip[2] - fz * barb + rz * barb * s];
  return { stem: [[slot.x, y0, slot.z], base], shaft: [base, tip], barbs: [[tip, back(1)], [tip, back(-1)]], tip, segments: [[[slot.x, y0, slot.z], base], [base, tip], [tip, back(1)], [tip, back(-1)]] };
}

/**
 * 台面多边形 → 三角形（navmesh 线框用）。polys: [{ pts: [{x,z}...], y }]（凸多边形，按格的角点顺序）。
 * 四边形沿较短对角线切（等长时取 0–2），其余从 0 号点扇形切；n 边形出 n−2 个三角，面积守恒。
 */
export function navTriangles(polys) {
  const tris = [];
  for (const p of polys) {
    const P = p.pts.map((q) => [q.x, p.y, q.z]), n = P.length;
    if (n < 3) continue;
    if (n === 4) {
      const d02 = Math.hypot(P[0][0] - P[2][0], P[0][2] - P[2][2]), d13 = Math.hypot(P[1][0] - P[3][0], P[1][2] - P[3][2]);
      if (d13 < d02 - 1e-9) tris.push([P[1], P[2], P[3]], [P[1], P[3], P[0]]);
      else tris.push([P[0], P[1], P[2]], [P[0], P[2], P[3]]);
    } else for (let i = 1; i < n - 1; i++) tris.push([P[0], P[i], P[i + 1]]);
  }
  return tris;
}

/** 三角形面积（xz 平面投影，绝对值）。 */
export const triArea = (t) => Math.abs((t[1][0] - t[0][0]) * (t[2][2] - t[0][2]) - (t[2][0] - t[0][0]) * (t[1][2] - t[0][2])) / 2;

/** 三角形去重边（端点坐标按 1e-4 量化做键），线框不重画共享边。 */
export function triangleEdges(tris) {
  const key = (p) => p.map((v) => Math.round(v * 1e4)).join(','), seen = new Set(), out = [];
  for (const t of tris) for (let i = 0; i < 3; i++) {
    const a = t[i], b = t[(i + 1) % 3], ka = key(a), kb = key(b), k = ka < kb ? ka + '|' + kb : kb + '|' + ka;
    if (!seen.has(k)) { seen.add(k); out.push([a, b]); }
  }
  return out;
}
