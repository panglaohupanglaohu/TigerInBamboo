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

/** 画箭头场：尾巴落在格点，长 len，三角头宽 head；opt.mode = 'elev'（切线，缺省）| 'normal' | 'launch'（出射角，够不着的格点只画点）；opt.useNormal 为旧写法。 */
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
