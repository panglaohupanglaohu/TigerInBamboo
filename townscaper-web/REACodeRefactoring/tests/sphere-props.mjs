/**
 * 1768627849529893109 · 附属层贴球（r286）
 * 纯逻辑口径锁：实例矩阵贴球后「平移严格落在 R+y 上、实例的上轴与该点径向同向、
 * 反复贴球不累积漂移（幂等）、还原得到逐位一致的平面矩阵」。
 */
import assert from 'node:assert/strict';
import { makeWrapPatch } from '../src/sphere/sphere-wrap.js';
import { bendInstanceMatrices, bendVertexGeometry } from '../src/sphere/sphere-props.js';

const R = 8, patch = makeWrapPatch({ R }), center = [0, -R, 0];
const rad = (m, o) => Math.hypot(m[o] - center[0], m[o + 1] - center[1], m[o + 2] - center[2]);

/** 造一批平面实例矩阵：位置在 (x, y, z)，带一个绕 Y 的旋转和不等比缩放。 */
function planarInstances(cases) {
  const a = new Float32Array(cases.length * 16);
  cases.forEach(([x, y, z, ry, s], i) => {
    const o = i * 16, c = Math.cos(ry), sn = Math.sin(ry);
    a[o + 0] = c * s; a[o + 1] = 0; a[o + 2] = -sn * s; a[o + 3] = 0;
    a[o + 4] = 0; a[o + 5] = s * 1.3; a[o + 6] = 0; a[o + 7] = 0;
    a[o + 8] = sn * s; a[o + 9] = 0; a[o + 10] = c * s; a[o + 11] = 0;
    a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1;
  });
  return a;
}

// A. 平移落在 R+y、上轴与径向同向
{
  const cases = [[0, 0, 0, 0, 1], [2.4, 0, 1.1, 0.7, 1], [5.2, 0.5, -2.7, 2.1, 0.8], [-4.4, 0, 3.3, -1.2, 1.4]];
  const src = planarInstances(cases);
  const r = bendInstanceMatrices(src, patch);
  assert.ok(r.instances === cases.length, '实例数');
  assert.ok(r.maxRadialError < 1e-6, '径向恒等式，最大偏差 ' + r.maxRadialError);
  assert.ok(r.maxUpDotError < 1e-6, '实例上轴与径向同向，最大 1-dot = ' + r.maxUpDotError);
  // 缩放不变：线性块每一列的模长与原矩阵同列一致
  for (let i = 0; i < cases.length; i++) {
    const o = i * 16;
    for (const j of [0, 1, 2]) {
      const a = Math.hypot(src[o + j * 4], src[o + j * 4 + 1], src[o + j * 4 + 2]);
      const b = Math.hypot(r.matrices[o + j * 4], r.matrices[o + j * 4 + 1], r.matrices[o + j * 4 + 2]);
      assert.ok(Math.abs(a - b) < 1e-6, `第 ${i} 个实例第 ${j} 轴模长应保持：${a} vs ${b}`);
    }
  }
  console.log(`PASS A 实例矩阵贴球：${r.instances} 个实例 maxΔ径向=${r.maxRadialError.toExponential(2)}、max(1−dot)=${r.maxUpDotError.toExponential(2)}、高差 ${r.radialMin.toFixed(3)}…${r.radialMax.toFixed(3)}`);
}

// B. 幂等：从同一份平面快照连弯 3 次 ⇒ 逐位相同（"反复包不累积漂移"）
{
  const src = planarInstances([[2.4, 0, 1.1, 0.7, 1], [-4.4, 0.3, 3.3, -1.2, 1.4]]);
  const a = bendInstanceMatrices(src, patch).matrices;
  const b = bendInstanceMatrices(src, patch).matrices;
  const c = bendInstanceMatrices(src, patch).matrices;
  let maxDiff = 0;
  for (let i = 0; i < a.length; i++) maxDiff = Math.max(maxDiff, Math.abs(a[i] - b[i]), Math.abs(b[i] - c[i]));
  assert.equal(maxDiff, 0, '同快照反复弯必须逐位相同，实际差 ' + maxDiff);
  // 反向对照：拿弯过的结果当源再弯一次 ⇒ 位置必然漂走（这正是快照存在的理由）
  const twice = bendInstanceMatrices(a, patch).matrices;
  let drift = 0;
  for (let i = 12; i < a.length; i += 16) drift = Math.max(drift, Math.abs(twice[i] - a[i]) + Math.abs(twice[i + 1] - a[i + 1]) + Math.abs(twice[i + 2] - a[i + 2]));
  assert.ok(drift > 1e-3, '二次弯必须真的漂（否则这个幂等测试是空转），实际 ' + drift);
  console.log(`PASS B 幂等：三次同快照 maxΔ=0；二次弯漂移 ${drift.toFixed(4)}（如实：所以必须从平面快照弯）`);
}

// C. 极点与侧壁：x=z=0 落在球北极 (0,0,0)，离极 90° 的实例落在赤道高度
{
  const src = planarInstances([[0, 0, 0, 0, 1], [R * Math.PI / 2, 0, 0, 0, 1]]);
  const r = bendInstanceMatrices(src, patch);
  assert.ok(Math.abs(r.matrices[12]) + Math.abs(r.matrices[13]) + Math.abs(r.matrices[14]) < 1e-9, '平面原点 = 球北极 (0,0,0)');
  const q = [r.matrices[28], r.matrices[29], r.matrices[30]];
  assert.ok(Math.abs(rad(r.matrices, 28) - R) < 1e-6, 'σ=90° 的实例仍在半径 R 上');
  // 锚点基 e1 = +Z（tangentBasis 对 up=+Y 的取值）⇒ σ=90° 落在 (0, −R, R)：高度 = 球心高度
  assert.ok(Math.abs(q[1] + R) < 1e-6, 'σ=90° 落在「球心同一高度」（y = ' + q[1].toFixed(4) + '）');
  console.log(`PASS C 端点：北极 (0,0,0)、σ=90° 处 (${q.map((v) => v.toFixed(3)).join(', ')})，|p−c|=${rad(r.matrices, 28).toFixed(3)}`);
}

// D. 合并几何（无自身 transform 的 Mesh）：位置贴球、法线换基且仍是单位长
{
  const pos = new Float32Array([0, 0, 0, 2.4, 0, 1.1, 2.4, 0.4, 1.1]);
  const nrm = new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]);
  const r = bendVertexGeometry(pos, nrm, patch);
  assert.ok(r.vertices === 3, '顶点数');
  assert.ok(r.maxRadialError < 1e-6, '合并几何径向恒等式 ' + r.maxRadialError);
  for (let i = 0; i < nrm.length; i += 3) {
    const l = Math.hypot(r.normal[i], r.normal[i + 1], r.normal[i + 2]);
    assert.ok(Math.abs(l - 1) < 1e-6, '法线必须单位长，实际 ' + l);
  }
  // 北极那点：法线 +Y 就是径向，贴球后必须还是 +Y
  assert.ok(Math.abs(r.normal[1] - 1) < 1e-9, '北极的朝上法线贴球后仍 +Y');
  console.log(`PASS D 合并几何：${r.vertices} 顶点 maxΔ=${r.maxRadialError.toExponential(2)}、法线单位长、北极法线仍 +Y`);
}

// E. 大半径退化：R 从 1e6 拉到 1e9 时贴球结果不再变化（→ 平面口径的极限）
{
  const src = planarInstances([[2.4, 0, 1.1, 0, 1]]);
  const a = bendInstanceMatrices(src, makeWrapPatch({ R: 1e6 })).matrices;
  const b = bendInstanceMatrices(src, makeWrapPatch({ R: 1e9 })).matrices;
  let d = 0;
  for (let i = 0; i < a.length; i++) d = Math.max(d, Math.abs(a[i] - b[i]));
  assert.ok(d < 1e-4, 'R=1e6→1e9 应已退化（位移 < 1e-4），实际 ' + d);
  // 与球面档对照：R=8 时同样的实例位移是「一个格子量级」，两组差必须远大于退化差
  const s = bendInstanceMatrices(src, patch).matrices;
  let moved8 = 0;
  for (let i = 12; i < a.length; i += 16) moved8 = Math.max(moved8, Math.abs(s[i] - a[i]) + Math.abs(s[i + 1] - a[i + 1]) + Math.abs(s[i + 2] - a[i + 2]));
  assert.ok(moved8 > 0.3, 'R=8 与 R=1e6 的落点必须明显不同（该点沉降 ≈ d²/2R = 0.44），实际 ' + moved8);
  console.log(`PASS E 退化：R=1e6↔1e9 差 ${d.toExponential(2)}；R=8↔1e6 差 ${moved8.toFixed(3)}（球面确实是弯的）`);
}

console.log('ALL PASS · 5 组');
