// 弹道查找表（ballistic-lut.js）纯算法测试。来源：816332161036984320（f008 抛物线族 + 箭头场）。
import assert from 'node:assert/strict';
import { MEASURED, PX_PER_M, integrate, apexAnalytic, apexSim, resampleEven, buildLUT, nearestTangent, elevationField, fitAgainstSamples, crossCheckAnalytic, angleDiff } from '../src/core/ballistic-lut.js';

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

// resampleEven 不丢首尾
const raw = integrate({ angleDeg: 30 });
const ev = resampleEven(raw, 0.1);
assert.deepEqual(ev[0].slice(0, 2), raw[0].slice(0, 2));
console.log(`✓ ballistic-lut：建表 / 顶点 / 解析交叉 / 最近切线 / 箭头场三语义（切线 ${fit.tangent.mean.toFixed(1)}° · 法线 ${fit.normal.mean.toFixed(1)}° · 出射角 ${fit.launch.mean.toFixed(1)}°）`);
