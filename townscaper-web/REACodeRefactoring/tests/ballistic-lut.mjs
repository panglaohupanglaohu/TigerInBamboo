// 弹道查找表（ballistic-lut.js）纯算法测试。来源：816332161036984320（f008 抛物线族 + 箭头场）。
import assert from 'node:assert/strict';
import { solveLaunch } from '../src/core/trajectory-fan.js';
import { MEASURED, MEASURED_F02, bakeCellLUT, lutArrowField, fitAgainstArrows, PX_PER_M, integrate, apexAnalytic, apexSim, resampleEven, buildLUT, nearestTangent, elevationField, fitAgainstSamples, crossCheckAnalytic, angleDiff } from '../src/core/ballistic-lut.js';

// 建表：缺省 90→0 每 5° 共 19 条，每条按弧长等距重采样
const lut = buildLUT();
assert.equal(lut.angles.length, 19);
assert.equal(lut.angles[0], 90); assert.equal(lut.angles[18], 0);
// （90° 竖直上抛在顶点折返，弦长会塌，跳过；其余各条取弦长中位数）
for (let i = 1; i < lut.table.length; i++) {
  const pts = lut.table[i], ds = [];
  for (let j = 1; j < pts.length; j++) ds.push(Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]));
  ds.sort((a, b) => a - b);
  const med = ds[ds.length >> 1];
  assert.ok(Math.abs(med - lut.spacing) < lut.spacing * 0.1, `${lut.angles[i]}° 等距重采样中位间距 ${med.toFixed(4)}`);
}

// 45° 附近射程最大（线性阻力会把最佳角压到 45° 以下一点）
const range = (a) => { const p = integrate({ angleDeg: a, dt: 1 / 600 }); return p[p.length - 1][0]; };
assert.ok(range(40) > range(20) && range(40) > range(70), '40° 射程大于 20° 与 70°');

// 顶点：细步长 Euler 收敛到解析解；PX_PER_M 反解 apexRise=201
const ana = apexAnalytic();
const sim = apexSim(integrate({ angleDeg: 90, dt: 1 / 1200 }));
assert.ok(Math.abs(sim.h - ana.h) < 0.01, `顶点 Euler ${sim.h.toFixed(4)} vs 解析 ${ana.h.toFixed(4)}`);
// 原 lab 用"201px / 1.70m"取整得 118；解析顶点 1.677m → 197.9px，差 1.5%（取整带来的，不是模型错）
assert.ok(Math.abs(ana.h * PX_PER_M - MEASURED.apexRise) / MEASURED.apexRise < 0.02, `顶点像素高 ${(ana.h * PX_PER_M).toFixed(1)} ≈ 201`);

// 与 trajectory-fan.js 的解析 throwArc 交叉核对（1/60 步长下偏差在一成以内）
const cc = crossCheckAnalytic();
for (const r of cc.rows) assert.ok(r.err / r.analyticRange < 0.1, `${r.angleDeg}° 射程偏差 ${r.err.toFixed(3)}`);
assert.ok(cc.apex.err < 0.1);

// 最近切线：落在某条轨迹上的点距离≈0，切线仰角与该点速度方向一致
const p = lut.table[6][10];
const nt = nearestTangent(lut, [p[0], p[1]]);
assert.ok(nt.d < 1e-9);
assert.ok(angleDiff(nt.elev, Math.atan2(p[3], p[2]) * 180 / Math.PI) < 1e-9);

// 箭头场 11×10；原作结论：最近切线 / 法线两种语义都对不上实测（平均误差 > 40°）——如实保留为未通过
const f = elevationField(lut);
assert.equal(f.cells.length, 110);
const fit = fitAgainstSamples(f);
assert.equal(fit.n, MEASURED.elevSample.length);
assert.ok(fit.tangent.mean > 40 && fit.normal.mean > 40, '最近切线规则未通过（与原模块结论一致）');
// 第三种候选（本次补）：格点存"打中它的低弧出射角"——取最近格点平均误差 ≈10°，比切线/法线（≈57°）好一个量级
assert.ok(fit.launch && fit.launch.n >= 8, '大部分样本格点够得着');
assert.ok(fit.launch.mean < 12 && fit.launch.mean * 4 < fit.tangent.mean, `launch 平均误差 ${fit.launch.mean.toFixed(1)}° vs 切线 ${fit.tangent.mean.toFixed(1)}°`);

// 第 58 批：烘表读法（离散 23 条轨迹 90−8k，逐采样点写格子、后写覆盖）vs f02 逐支实测 77 支
assert.equal(MEASURED_F02.arrows.length, 77);
// 实测角确实聚在 90−8k 上（不是连续量）：≥90% 的箭头离最近档 <1.5°
const offQ = MEASURED_F02.arrows.map(([, , e]) => Math.abs(e - (90 - 8 * Math.round((90 - e) / 8))));
assert.ok(offQ.filter((d) => d < 1.5).length >= 70, '实测角量化于 90−8k');
const cellLut = bakeCellLUT();
const after = fitAgainstArrows((i, j) => cellLut.get(i, -j));
// 补正前：第 57 批连续出射角读法（solveLaunch，PX_PER_M 换算）在同 77 支上 —— 缺口重现时下面的断言必失败
const wpt = (i, j) => [i * MEASURED_F02.lattice[0] / PX_PER_M, -j * MEASURED_F02.lattice[1] / PX_PER_M];
const before = fitAgainstArrows((i, j) => { const [x, y] = wpt(i, j); if (x <= 0) return null; const s = solveLaunch({ speed: MEASURED_F02.startSpeed, drag: MEASURED_F02.drag, gravity: 9.81, x, y }); return s ? s.angleDeg : null; });
assert.ok(before.mean > 10, `补正前 77 支平均 ${before.mean.toFixed(1)}°`);
assert.ok(after.mean < 3, `烘表读法平均 ${after.mean.toFixed(2)}° < 3°`);
assert.ok(after.median < 1, `烘表读法中位 ${after.median.toFixed(2)}° < 1°`);
// 单支：≥90% 在 1.5° 内；其余只允许"恰差一档"（8°±2，分界格子），不允许任何其他量级的残差
assert.ok(after.errs.filter((e) => e <= 1.5).length >= 69, `≤1.5° 的 ${after.errs.filter((e) => e <= 1.5).length}/77`);
for (const e of after.errs) assert.ok(e <= 2.5 || Math.abs(e - 8) <= 2, `单支残差 ${e.toFixed(1)}° 只能是 ≈0 或恰差一档`);
// 旧格点（79+43c / 154+44r）、反向箭头都会把它打回原形：方向反 180° 时平均误差 > 90°
assert.ok(fitAgainstArrows((i, j) => { const v = cellLut.get(i, -j); return v == null ? null : v + 180; }).mean > 90);
const lf = lutArrowField(cellLut);
assert.equal(lf.cells.length, 11 * 11);
assert.ok(lf.cells.every((c) => c.lut == null || MEASURED_F02.family.includes(c.lut)), '格点只取离散族角度');

// resampleEven 不丢首尾
const raw = integrate({ angleDeg: 30 });
const ev = resampleEven(raw, 0.1);
assert.deepEqual(ev[0].slice(0, 2), raw[0].slice(0, 2));
console.log(`✓ ballistic-lut：建表 / 顶点 / 解析交叉 / 最近切线 / 箭头场三语义（切线 ${fit.tangent.mean.toFixed(1)}° · 法线 ${fit.normal.mean.toFixed(1)}° · 出射角 ${fit.launch.mean.toFixed(1)}°）· 烘表读法 f02×77 平均 ${before.mean.toFixed(1)}°→${after.mean.toFixed(2)}°、中位 ${after.median.toFixed(2)}°`);
