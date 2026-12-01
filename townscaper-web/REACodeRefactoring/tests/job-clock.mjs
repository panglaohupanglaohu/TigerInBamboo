// 共享时钟 job 调度（job-clock.js）纯算法测试。来源：1670064751181791233（static NativeArray 时钟 + 增量细分线框）。
import assert from 'node:assert/strict';
import { MEASURED, ClockCell, Pace, Refiner, simulate, convexHull, deriveStepsPerSecond } from '../src/core/job-clock.js';

// 拟合值 2.2 步/秒（原模块明说"覆盖率无法唯一反推"，这里保持显式）
assert.equal(deriveStepsPerSecond(), 2.2);

// 时钟驱动：10 秒内步数只取决于时长，不取决于帧率；帧驱动差 4 倍
const stamps = (fps, sec) => Array.from({ length: fps * sec + 1 }, (_, i) => i / fps);
const a = simulate(stamps(30, 10)), b = simulate(stamps(120, 10));
assert.ok(Math.abs(a.clocked - 22) <= 1 && Math.abs(b.clocked - 22) <= 1, `时钟驱动 ${a.clocked} / ${b.clocked} ≈ 22`);
assert.equal(a.clocked, a.clockSteps, 'ClockCell 记的步数 = 实际执行步数');
assert.equal(b.framed - 1, (a.framed - 1) * 4, '帧驱动步数随帧率翻倍');
// 抖动帧时间（真实浏览器）总步数依旧
const jit = [0]; for (let i = 0; jit[jit.length - 1] < 10; i++) jit.push(jit[jit.length - 1] + (i % 3 === 0 ? 0.05 : 0.008));
assert.ok(Math.abs(simulate(jit).clocked - 2.2 * jit[jit.length - 1]) <= 1);

// Pace：小数结转；长卡顿（dt>1s）丢弃结转并受 maxPerFrame 限制
const cell = new ClockCell();
const pace = new Pace(cell, { stepPerSec: 2, maxPerFrame: 5 });
cell.write(0.3); assert.equal(pace.advance(), 0);
cell.write(0.6); assert.equal(pace.advance(), 1, '0.6s × 2 = 1.2 → 1 步，结转 0.2');
cell.write(10); assert.equal(pace.advance(), 5, '卡顿受 maxPerFrame 截断');
assert.equal(pace.carry, 0);
cell.bumpStep(); cell.bumpStep(); assert.equal(cell.steps(), 2);
cell.reset(3); assert.equal(cell.steps(), 0); assert.equal(cell.generation(), 1); assert.equal(cell.now(), 3);
// shared 模式在 Node 有 SharedArrayBuffer：crossThread 为真，读写同一块内存
const sh = new ClockCell({ shared: true });
sh.write(1.25); assert.equal(sh.now(), 1.25);
assert.equal(sh.crossThread, typeof SharedArrayBuffer !== 'undefined');

// Refiner：每步拆最大三角为 3 个，面积守恒、边数递增、唯一边集无重复
const poly = [[0, 0], [100, 0], [100, 60], [0, 60]];
const r = new Refiner(poly);
const area = () => r.tris.reduce((s, t) => s + Refiner.area(r.verts[t[0]], r.verts[t[1]], r.verts[t[2]]), 0);
assert.equal(r.edges().length, 5);
let prevLen = r.totalLength();
for (let i = 0; i < 40; i++) { assert.equal(r.splitOnce(), 3); const L = r.totalLength(); assert.ok(L > prevLen); prevLen = L; }
assert.ok(Math.abs(area() - 6000) < 1e-6, '面积守恒');
assert.equal(r.tris.length, 2 + 40 * 2);
assert.equal(r.edges().length, 5 + 40 * 3, '每步净增 3 条唯一边');
assert.equal(r.step, 40);

// 凸包：方阵 + 内点 → 4 角，逆时针
const pts = [[0, 0], [2, 0], [2, 2], [0, 2], [1, 1], [0.5, 1.5]];
const hull = convexHull(pts);
assert.equal(hull.length, 4);
let s2 = 0; for (let i = 0; i < hull.length; i++) { const p = hull[i], q = hull[(i + 1) % hull.length]; s2 += p[0] * q[1] - q[0] * p[1]; }
assert.ok(s2 > 0, '逆时针');
assert.deepEqual(MEASURED.line, [174, 181, 115]);
console.log('✓ job-clock：时钟驱动帧率无关 / Pace 结转与截断 / ClockCell / Refiner 守恒 / 凸包');
