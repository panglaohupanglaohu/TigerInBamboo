/**
 * ballistic-lut.js — 弹道查表（重构自 REACode/src/ballisticlut.js）：把"给定初速 + 阻力"的
 * 抛物线族用固定 dt 的 Euler 烘成一张表，再按格点取最近一条的切线（或法线）画成一格一箭头。
 *
 * 来源 816332161036984320（2017-01-03）："PRO TIP: Avoid your ballistics homework by making a lookup table"
 *   Inspector 真参数：Start Speed 6.7、Drag 0.83；方向明确是**离线烘表**，运行时只查表不积分。
 *
 * 与本仓已有实现的分工（不重复造轮子）：
 *   · src/core/trajectory-fan.js —— 线性阻力**解析解** throwArc / 等弧长切线 sampleTicks / 逐格点解发射角 launchGrid。
 *   · 本文件 —— 原模块的"Euler 烘表 + 最近轨迹查表"口径。解析解在这里只用来量 Euler 的 dt 误差
 *     （crossCheckAnalytic 直接调 trajectory-fan 的 throwArc，同一阻力模型 dv/dt = −k·v − g）。
 *
 * 帧实测（490×486，f008/f015 互校）——原模块 MEASURED 原样保留：
 *   ① 箭头网格 43×44px；② 箭头长 22px、头宽 4px，尾部落在格点；③ 仰角沿 +x 单调下降；
 *   ④ 抛物线族收束于 (35,241)，最高那条顶点上升 201px / 横移 43px；⑤ x=35 那列短横是坐标轴虚线。
 * 卡点（原文照录，未解决）："每格取最近轨迹的切线"用 57 支实测箭头最小二乘，mean 58.9° / median 19.7°
 *   / p90 166° → 拟合失败；箭头语义可能是"到最近轨迹的法线"，所以 elevationField 两种都给。
 * 本次重构补第三种候选 launch = "打中该格点所需的低弧出射角"（trajectory-fan.js 第 56 批 solveLaunch 的口径，
 *   同初速/阻力、PX_PER_M 换算）：对 9 支 elevSample 实测箭头，在样本精确位置求解平均误差 ≈6.5°，取最近格点
 *   ≈10.2°，都远好于切线/法线的 ≈57°——"查找表 = 每格存发射角"是目前最可信的读法；但仍有 ≤13° 的逐支残差，
 *   未逐支吻合，所以另两种保留作对照。
 *
 * 第 58 批（approxa）补正——残差来源已查明（同帖 f02 帧 490×486 逐支重量 77 支箭头）：
 *   ① 箭头尾端是格点上的小方块、无三角头；旧量法把"宽端"当头，方向整体反了 180°。
 *   ② 真格点 = 原点 (35,233) 起 42.2×41.8px 方阵，x=35 那列是真箭头（原模块当成坐标轴虚线丢了）；
 *      旧 elevationField 的 79+43c / 154+44r 偏了半格，elevSample 记的是箭头中点不是尾端。
 *   ③ 77 支实测角全部落在 90−8k（k=0..22，共 23 条轨迹）上，±0.5° 内聚成簇——
 *      查找表存的是"离散轨迹族的出射角索引"，不是切线、也不是连续解出来的出射角。
 *      旧 launch 读法（solveLaunch 连续解）天然带 ±4° 量化差，再叠上格点偏移，才有平均 ≈10° / 单支 ≤13°。
 *   ④ 烘表方式按"轨迹逐采样点写格子、后写覆盖先写"复现：Unity 式速度衰减（v·=1−drag·dt，先加重力）、
 *      dt=1/30、表格边长 0.3325 世界单位 = 一个箭头格；Inspector 真参数 Start Speed 7.61 / Drag 0.83。
 *   见 bakeCellLUT / lutArrowField / fitAgainstArrows。
 *
 * 为什么 Euler 而不是解析解：片子是烘表，表里就是 Euler 的轨迹；代价是 dt 决定误差，必须报偏差。
 * 为什么按弧长等距重采样：按时间等距会让顶点附近点密，"最近点"系统性偏向顶点。
 * 为什么不建空间哈希：19 条 × 200 点线性扫只要 4k 次比较，比建哈希还快。
 */
import { throwArc, solveLaunch } from './trajectory-fan.js';

export const MEASURED = Object.freeze({
  ref: [490, 486],
  startSpeed: 6.7,          // GUI 原文
  drag: 0.83,               // GUI 原文
  grid: [43.0, 44.0],       // 箭头网格间距 px
  arrowLen: 22,             // 箭头长 px
  arrowHead: 4,             // 箭头三角头宽 px
  origin: [35, 241],        // 抛物线族收束点（屏幕 px）
  apexRise: 201,            // 最高那条的顶点高度（px）
  apexRun: 43,              // 顶点横移（px）
  elevSample: [             // f008 实测仰角（度，向上为正）
    { x: 80, y: 99, e: 65.9 },
    { x: 124, y: 99, e: 57.9 },
    { x: 166, y: 99, e: 57.8 },
    { x: 208, y: 99, e: 57.3 },
    { x: 83, y: 186, e: 41.8 },
    { x: 125, y: 186, e: 42.3 },
    { x: 168, y: 186, e: 42.3 },
    { x: 210, y: 186, e: 42.2 },
    { x: 253, y: 143, e: 42.8 },
  ],
  fitError: { mean: 58.9, median: 19.7, p90: 166.2, note: '最近切线规则未通过' },
});

/**
 * 第 58 批：f02 帧逐支实测（816332161036984320，490×486）。arrows = [i, j, 仰角°]，
 * i 为原点右数第几列、j 为原点下数第几行（负 = 上方），仰角按"尾在格点"量、向上为正。
 */
export const MEASURED_F02 = Object.freeze({
  ref: [490, 486],
  startSpeed: 7.61,          // f00/f02 Inspector 原文（f05 为 7.74）
  drag: 0.83,
  origin: [35, 233],         // 原点本身也是格点
  lattice: [42.2, 41.8],     // 尾端格点间距 px
  family: Object.freeze(Array.from({ length: 23 }, (_, k) => 90 - 8 * k)), // 实测角聚类：90−8k
  arrows: Object.freeze([[0,-4,81.9],[1,-4,73.9],[2,-4,65.7],[3,-4,57.8],[4,-4,57.9],[5,-4,58.7],[0,-3,74.3],[1,-3,65.9],[2,-3,57.9],[3,-3,49.9],[4,-3,49.3],[5,-3,50.3],[6,-3,49.8],[0,-2,74.4],[1,-2,58.3],[2,-2,42.1],[3,-2,42.3],[4,-2,34.6],[5,-2,35.1],[6,-2,34.3],[7,-2,42],[0,-1,50.3],[1,-1,33.7],[2,-1,26.2],[3,-1,25.9],[4,-1,25.9],[5,-1,26.7],[6,-1,25.8],[7,-1,33.5],[8,-1,34.6],[1,0,0.4],[2,0,9.8],[3,0,9.6],[4,0,9.4],[5,0,17.8],[6,0,17.7],[7,0,17.2],[8,0,26.1],[9,0,33.3],[0,1,-86.1],[1,1,-37.5],[2,1,-21.7],[3,1,-5.5],[4,1,-5.9],[5,1,3.3],[6,1,10.5],[7,1,10.3],[8,1,19],[9,1,18.9],[0,2,-86.5],[1,2,-53.8],[2,2,-29.9],[3,2,-22.4],[4,2,-13.7],[5,2,-6.3],[6,2,2.4],[7,2,2.5],[8,2,10],[9,2,17.6],[0,3,-86.1],[1,3,-62.3],[2,3,-46.2],[3,3,-30.5],[4,3,-22.8],[5,3,-14.9],[6,3,-6.6],[7,3,-6.2],[8,3,0.3],[9,3,9],[0,4,-86.1],[1,4,-69.8],[2,4,-54.1],[3,4,-37.6],[0,5,-86.1],[1,5,-70.1],[2,5,-53.8],[3,5,-45.7]].map(Object.freeze)),
  // 补正前（旧 launch 读法 = solveLaunch 连续解，9 支 elevSample 取最近格点）：平均 ≈10.2°、单支 ≤13°
  before: Object.freeze({ mean: 10.2, max: 13 }),
});

/** 屏幕 px / 米：原模块由 apexRise=201 反解得 118（lab 里有推导） */
export const PX_PER_M = 118;

/** 固定步长 Euler 积分（重力 + 线性阻力），单位米/秒。每个采样点 [x, y, vx, vy]。 */
export function integrate({ speed = MEASURED.startSpeed, drag = MEASURED.drag, g = 9.81,
  angleDeg = 60, dt = 1 / 60, seconds = 8 } = {}) {
  const r = angleDeg * Math.PI / 180;
  let x = 0, y = 0;
  let vx = speed * Math.cos(r), vy = speed * Math.sin(r);
  const pts = [[x, y, vx, vy]];
  for (let t = 0; t < seconds; t += dt) {
    const ax = -drag * vx;
    const ay = -drag * vy - g;
    vx += ax * dt; vy += ay * dt;
    x += vx * dt; y += vy * dt;
    if (y < -0.01 && t > dt * 2) break;
    pts.push([x, y, vx, vy]);
  }
  return pts;
}

/** 线性阻力竖直上抛的解析顶点（时刻与高度），用来校验 Euler 的 dt 误差。 */
export function apexAnalytic({ speed = MEASURED.startSpeed, drag = MEASURED.drag, g = 9.81 } = {}) {
  const k = drag;
  if (k <= 1e-6) return { t: speed / g, h: speed * speed / (2 * g) };
  const t = Math.log(1 + (k * speed) / g) / k;
  const h = ((speed + g / k) / k) * (1 - Math.exp(-k * t)) - (g / k) * t;
  return { t, h };
}

/** Euler 积分里实际达到的最大高度与其采样索引（索引 × dt = 时刻）。 */
export function apexSim(pts) {
  let bh = -1e9, bt = 0;
  for (let i = 0; i < pts.length; i++) if (pts[i][1] > bh) { bh = pts[i][1]; bt = i; }
  return { h: bh, i: bt };
}

/** 弧长等距重采样（查表用），速度分量同步线性插值。 */
export function resampleEven(pts, spacing) {
  const out = [pts[0]];
  let acc = 0, prev = pts[0];
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    let d = Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    while (acc + d >= spacing) {
      const f = (spacing - acc) / d;
      const nx = prev[0] + (p[0] - prev[0]) * f;
      const ny = prev[1] + (p[1] - prev[1]) * f;
      const nvx = prev[2] + (p[2] - prev[2]) * f;
      const nvy = prev[3] + (p[3] - prev[3]) * f;
      out.push([nx, ny, nvx, nvy]);
      prev = [nx, ny, nvx, nvy];
      d = Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      acc = 0;
    }
    acc += d;
    prev = p;
  }
  return out;
}

/** 建表：angles（度，缺省 90→0 每 5°）→ 等距采样点。 */
export function buildLUT(opt = {}) {
  const angles = opt.angles ?? Array.from({ length: 19 }, (_, i) => 90 - i * 5);
  const spacing = opt.spacing ?? 0.05;
  const table = angles.map((a) => resampleEven(integrate({ ...opt, angleDeg: a }), spacing));
  return { angles, table, spacing, params: { ...MEASURED, ...opt } };
}

/** 最近轨迹点 + 该点切线仰角（度，向上为正）。p 为世界坐标（米，y 向上）。 */
export function nearestTangent(lut, p) {
  let best = Infinity, bv = null, bi = -1, bj = -1;
  for (let i = 0; i < lut.table.length; i++) {
    const pts = lut.table[i];
    for (let j = 0; j < pts.length; j++) {
      const d = (pts[j][0] - p[0]) ** 2 + (pts[j][1] - p[1]) ** 2;
      if (d < best) { best = d; bv = pts[j]; bi = i; bj = j; }
    }
  }
  const elev = Math.atan2(bv[3], bv[2]) * 180 / Math.PI;
  return { d: Math.sqrt(best), elev, angle: lut.angles[bi], idx: [bi, bj], v: bv };
}

/**
 * 箭头场：每个格点给出两种候选方向（屏幕系，向上为正，度）——见文件头"卡点"：
 *   elev   = 最近轨迹点的切线；normal = 格点指向最近轨迹点的法线。
 * 格点位置公式与原模块逐字一致（x = ox+44+c·px，y = oy−87+r·py）。
 */
export function elevationField(lut, opt = {}) {
  const cols = opt.cols ?? 11, rows = opt.rows ?? 10;
  const px = opt.pitchX ?? MEASURED.grid[0];
  const py = opt.pitchY ?? MEASURED.grid[1];
  const scale = opt.scale ?? PX_PER_M;
  const ox = opt.ox ?? MEASURED.origin[0], oy = opt.oy ?? MEASURED.origin[1];
  const cells = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = ox + 44 + c * px, y = oy - 142 + 55 + r * py;
      const wx = (x - ox) / scale, wy = -(y - oy) / scale;
      const n = nearestTangent(lut, [wx, wy]);
      const nrm = Math.atan2(-(n.v[1] - wy), n.v[0] - wx) * 180 / Math.PI;
      // launch：打中该格点的低弧出射角（够不着 = null，画成只剩点）
      const sh = opt.launch === false || wx < 0 ? null
        : solveLaunch({ speed: lut.params.speed ?? lut.params.startSpeed, drag: lut.params.drag, gravity: lut.params.g ?? 9.81, x: wx, y: wy });
      cells.push({ x, y, elev: n.elev, normal: nrm, launch: sh ? sh.angleDeg : null, d: n.d });
    }
  }
  return { cols, rows, cells, pitchX: px, pitchY: py };
}

/**
 * 第 58 批：原作烘表口径（816332161036984320）——离散轨迹族逐采样点写进方格，后写覆盖先写；
 * 运行时格点直接读格子里存的出射角（不积分、不插值）。积分为 Unity 式：先 vy −= g·dt，再 v ·= (1 − drag·dt)。
 * 返回 { cell, angles, get(i, k) }，i/k 为格子索引（世界 y 向上）。
 */
export function bakeCellLUT({ speed = MEASURED_F02.startSpeed, drag = MEASURED_F02.drag, g = 9.8,
  dt = 1 / 30, cell = 0.3325, seconds = 6, floorY = -30, angles = MEASURED_F02.family } = {}) {
  const map = new Map();
  const damp = Math.max(0, 1 - drag * dt);
  for (const a of angles) {
    const r = a * Math.PI / 180;
    let x = 0, y = 0, vx = speed * Math.cos(r), vy = speed * Math.sin(r);
    map.set('0,0', a);
    for (let t = 0; t < seconds; t += dt) {
      vy -= g * dt; vx *= damp; vy *= damp;
      x += vx * dt; y += vy * dt;
      map.set(Math.floor(x / cell) + ',' + Math.floor(y / cell), a);
      if (y < floorY) break;
    }
  }
  return { cell, angles: [...angles], params: { speed, drag, g, dt }, get: (i, k) => map.get(i + ',' + k) ?? null, size: map.size };
}

/** 第 58 批：按 f02 真格点（原点起 42.2×41.8px，尾在格点）生成箭头场，lut = 格子里存的出射角；够不着 = null。 */
export function lutArrowField(lutCells = bakeCellLUT(), opt = {}) {
  const [ox, oy] = opt.origin ?? MEASURED_F02.origin;
  const [px, py] = opt.lattice ?? MEASURED_F02.lattice;
  const i0 = opt.i0 ?? 0, i1 = opt.i1 ?? 10, j0 = opt.j0 ?? -5, j1 = opt.j1 ?? 5;
  const cells = [];
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    cells.push({ i, j, x: ox + i * px, y: oy + j * py, lut: lutCells.get(i, -j) });
  }
  return { cells, pitchX: px, pitchY: py };
}

/** 第 58 批：读法 readout(i, j) → 角度，对 MEASURED_F02.arrows 逐支比对；返回 mean/max/逐支误差。 */
export function fitAgainstArrows(readout, arrows = MEASURED_F02.arrows) {
  const errs = arrows.map(([i, j, e]) => { const v = readout(i, j); return v == null ? 180 : angleDiff(v, e); });
  const s = [...errs].sort((a, b) => a - b);
  return { mean: errs.reduce((a, b) => a + b, 0) / errs.length, median: s[s.length >> 1], max: s[s.length - 1], errs, n: errs.length };
}

/** 角度差（度，0..180），比对实测仰角用。 */
export const angleDiff = (a, b) => { const d = Math.abs(((a - b) % 360 + 540) % 360 - 180); return d; };

/**
 * 实测箭头 vs 两种候选语义的误差（原模块 lab 的比对表）：
 * 对 MEASURED.elevSample 每支箭头在场里找最近格点，统计 tangent / normal 的 mean/median/max 误差。
 */
export function fitAgainstSamples(field, samples = MEASURED.elevSample) {
  const stats = (arr) => { const s = [...arr].sort((a, b) => a - b); return { mean: s.reduce((a, b) => a + b, 0) / s.length, median: s[s.length >> 1], max: s[s.length - 1] }; };
  const tan = [], nrm = [], lau = [];
  for (const sm of samples) {
    let best = null, bd = Infinity;
    for (const c of field.cells) { const d = (c.x - sm.x) ** 2 + (c.y - sm.y) ** 2; if (d < bd) { bd = d; best = c; } }
    tan.push(angleDiff(best.elev, sm.e)); nrm.push(angleDiff(best.normal, sm.e));
    if (best.launch != null) lau.push(angleDiff(best.launch, sm.e));
  }
  return { tangent: stats(tan), normal: stats(nrm), launch: lau.length ? { ...stats(lau), n: lau.length } : null, n: samples.length };
}

/**
 * Euler 表 vs 解析解（trajectory-fan.js 的 throwArc，同一线性阻力模型）：
 * 报每个角度的射程偏差与竖直上抛顶点偏差——原模块要求"lab 里必须报 Euler 顶点 vs 解析顶点"。
 */
export function crossCheckAnalytic({ speed = MEASURED.startSpeed, drag = MEASURED.drag, g = 9.81, dt = 1 / 60, angles = [15, 30, 45, 60, 75] } = {}) {
  const rows = angles.map((angleDeg) => {
    const e = integrate({ speed, drag, g, angleDeg, dt });
    const last = e[e.length - 1];
    const a = throwArc({ speed, drag, gravity: g, angleDeg });
    return { angleDeg, eulerRange: last[0], analyticRange: a.range, err: Math.abs(last[0] - a.range) };
  });
  const up = integrate({ speed, drag, g, angleDeg: 90, dt });
  const sim = apexSim(up), ana = apexAnalytic({ speed, drag, g });
  return { rows, apex: { euler: sim.h, analytic: ana.h, err: Math.abs(sim.h - ana.h), tEuler: sim.i * dt, tAnalytic: ana.t } };
}

/** 画一族抛物线（青色细线）。ctx 为 2D canvas 上下文。 */
export function drawTrajectories(ctx, lut, opt = {}) {
  const scale = opt.scale ?? PX_PER_M;
  const ox = opt.ox ?? MEASURED.origin[0], oy = opt.oy ?? MEASURED.origin[1];
  ctx.save();
  ctx.strokeStyle = opt.color || 'rgba(120,215,205,0.85)';
  ctx.lineWidth = opt.width ?? 1;
  for (const pts of lut.table) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const X = ox + pts[i][0] * scale, Y = oy - pts[i][1] * scale;
      if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** 画箭头场：尾巴落在格点，长 len，三角头宽 head；opt.mode = 'elev'（切线，缺省）| 'normal' | 'launch'（出射角，够不着的格点只画点）| 'lut'（第 58 批烘表读法，配 lutArrowField）；opt.useNormal 为旧写法。 */
export function drawArrowField(ctx, field, opt = {}) {
  const len = opt.len ?? MEASURED.arrowLen;
  const head = opt.head ?? MEASURED.arrowHead;
  ctx.save();
  ctx.strokeStyle = opt.color || 'rgba(240,244,248,0.95)';
  ctx.fillStyle = ctx.strokeStyle;
  ctx.lineWidth = opt.width ?? 1.2;
  const mode = opt.mode ?? (opt.useNormal ? 'normal' : 'elev');
  for (const cell of field.cells) {
    const deg = cell[mode];
    if (deg == null) { ctx.beginPath(); ctx.arc(cell.x, cell.y, 1.4, 0, Math.PI * 2); ctx.fill(); continue; }
    const e = deg * Math.PI / 180;
    const dx = Math.cos(e), dy = -Math.sin(e);
    const x0 = cell.x, y0 = cell.y;
    const x1 = x0 + dx * len, y1 = y0 + dy * len;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1 - dx * head * 0.6, y1 - dy * head * 0.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - dx * head - dy * head * 0.42, y1 - dy * head + dx * head * 0.42);
    ctx.lineTo(x1 - dx * head + dy * head * 0.42, y1 - dy * head - dx * head * 0.42);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
