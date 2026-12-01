// 第 58 批 terra · floatprobe（1664565063552847873「I don't trust that those will work across platforms」）
// 缺口：core/float-advect.js 只仿真存储格式，运算一律 f64、过滤权重精确、半精度只有就近偶数 ——
//   RTZ 半精度的系统性负偏、mediump 着色器运算、8 位过滤权重都量不出来；f32 路径误差被低估约 3 倍；
//   运行时只报扩展布尔值，不测精度。补后：core/float-precision.js 逐运算仿真 8 条路径 + world/float-gpu-caps.js 实测。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { advectionQuality, roundHalf } from '../src/core/float-advect.js';
import { roundHalfRTZ, STORE, PRECISION_PATHS, advectPath, precisionMatrix, pathFromCaps } from '../src/core/float-precision.js';
import { seedBlob } from '../src/core/float-advect.js';
// RTZ 半精度
for (const [v, h] of [[1 + 0.75 * 2 ** -10, 1], [-(1 + 0.75 * 2 ** -10), -1], [1 / 3, 0.333251953125], [70000, 65504], [2 ** -24 * 1.9, 2 ** -24], [0.1, 0.0999755859375]]) assert.equal(roundHalfRTZ(v), h, `rtz(${v})`);
assert.equal(roundHalf(1 + 0.75 * 2 ** -10), 1 + 2 ** -10);
// 默认参数与旧仿真一致：reference 路径 = 旧 f64 参考
const start = seedBlob(32), old = advectionQuality({ size: 32 });
const m = precisionMatrix({ sizes: [32, 128] }), R = (p, s = 32) => m.rows.find((r) => r.path === p && r.size === s);
console.log(m.rows.map((r) => `${r.size} ${r.path.padEnd(13)} mean ${r.meanAbsError.toExponential(2)} max ${r.maxAbsError.toExponential(2)} bias ${r.meanBias.toExponential(2)} drift ${(r.massDrift * 100).toFixed(2)}% motion ${r.motionKept.toFixed(2)}`).join('\n'));
assert.equal(m.rows.length, 14); assert(m.rows.every((r) => r.nonFinite === 0));
// 误差界（32² / 128²，60 步）
assert(R('fp32').maxAbsError < 2e-6 && R('fp32', 128).maxAbsError < 1e-5, 'fp32 ≈ 参考');
const sw = 3.546e-8; // SwiftShader RGBA32F 实测平均误差（float-precision.html 自报告）
assert(Math.abs(R('fp32').meanAbsError - sw) / sw < 0.05, 'fp32 逐运算仿真与本机 GPU 实测相差 <5%');
const oldF32 = old.rows.find((r) => r.storage === 'f32' && r.filter === 'linear').meanAbsError;
assert(Math.abs(oldF32 - sw) / sw > 0.5, '旧仿真（f64 运算）把 fp32 误差低估一半以上');
assert(R('fp32-filter8').meanAbsError > 1e3 * R('fp32').meanAbsError && R('fp32-filter8').meanAbsError < 2e-3, '8 位过滤权重误差可量、有界');
assert(R('fp16-rte').meanAbsError < 2e-3 && Math.abs(R('fp16-rte').massDrift) < 0.01, 'fp16 RTE 有界、近守恒');
assert(R('fp16-rtz').meanBias < -1e-3 && R('fp16-rtz').massDrift < -0.015 && R('fp16-rtz', 128).massDrift < R('fp16-rtz').massDrift, 'fp16 RTZ 系统性负偏且随分辨率加剧');
assert(R('fp16-rtz').meanAbsError > 2.5 * R('fp16-rte').meanAbsError, 'RTZ 误差显著高于 RTE');
assert(R('unorm8').motionKept < 0.3 && R('unorm8').meanAbsError < 1e-2, 'UNORM8 就近：慢流停滞');
assert(R('unorm8-rtz').massDrift < -0.3, 'UNORM8 截断：60 步丢掉三成以上质量');
assert(R('mediump').meanAbsError > 2 * R('fp16-rte').meanAbsError, 'mediump 运算在 32² 上误差 > fp16 存储');
assert(R('mediump', 128).maxAbsError > 3 * R('fp16-rte', 128).maxAbsError, 'mediump 坐标量化在 128² 上最大误差远超 fp16 存储');
// 能力 → 路径
const swCaps = { measured: { mediumpBits: 23, highpBits: 23, halfRounding: 'rte', unorm8Rounding: 'rte', filterBits: null } };
assert.deepEqual([pathFromCaps(swCaps, { target: 'RGBA32F' })].map((p) => [p.store, p.arith, p.filterBits])[0], ['f32', 'highp', null]);
const mobile = { measured: { mediumpBits: 10, halfRounding: 'rtz', unorm8Rounding: 'rtz', filterBits: 8 } };
const mp = pathFromCaps(mobile, { target: 'RGBA16F' }); assert.deepEqual([mp.store, mp.arith, mp.filterBits], ['f16-rtz', 'mediump', 8]);
const e = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length, ref = advectPath(start, { size: 32, path: 'reference' });
const mobileErr = e(advectPath(start, { size: 32, path: mp }), ref); console.log('mobile', mobileErr); assert(mobileErr > 2 * R('fp16-rte').meanAbsError, '假想移动端路径的预测误差显著更大');
// 运行时探测覆盖四类实测
const src = readFileSync(new URL('../src/world/float-gpu-caps.js', import.meta.url), 'utf8');
for (const k of ['getShaderPrecisionFormat', "prec + 'Bits'", 'halfRounding', 'unorm8Rounding', 'filterBits', 'WEBGL_debug_renderer_info']) assert(src.includes(k), k);
assert(readFileSync(new URL('../float-precision.html', import.meta.url), 'utf8').includes('selfReport'));
console.log(JSON.stringify({ before: { paths: old.rows.length, oldF32MeanErr: oldF32, swiftshaderF32: sw }, after: { paths: Object.keys(PRECISION_PATHS).length - 1, fp32MeanErr: R('fp32').meanAbsError } }));
console.log('PASS r58-terra-floatprobe');

// 第 59 批：跨设备真机矩阵汇总（mergeDeviceReports）—— 本机 SwiftShader 实报告 + 别的设备粘进来的 JSON
{
  const { mergeDeviceReports } = await import('../src/core/float-precision.js');
  const mk = (renderer, measured, pred, gpu) => ({ device: { renderer, version: 'WebGL 2.0' }, caps: { measured },
    predicted: Object.fromEntries(['RGBA32F', 'RGBA16F', 'RGBA8'].map((t) => [t, { path: pathFromCaps({ measured }, { target: t }), predictedVsReference: { meanAbsError: pred[t] }, gpuVsReference: gpu?.[t] == null ? undefined : { meanAbsError: gpu[t] } }])) });
  const swR = mk('SwiftShader', swCaps.measured, { RGBA32F: 3.5e-8, RGBA16F: 2e-4, RGBA8: 4e-3 }, { RGBA32F: 3.546e-8, RGBA16F: 2.1e-4, RGBA8: 4.2e-3 });
  const mobR = mk('Mali-G78', { ...mobile.measured, mediumpBits: 23, highpBits: 23 }, { RGBA32F: 4e-5, RGBA16F: 9e-4, RGBA8: 5e-2 }, { RGBA32F: 4.4e-5, RGBA16F: 3e-2, RGBA8: null });
  const halfR = mk('Adreno-mediump', mobile.measured, { RGBA32F: 1e-3, RGBA16F: 2e-3, RGBA8: 6e-2 }, null);
  const M = mergeDeviceReports([swR, mobR, swR, halfR, null, { junk: 1 }]);
  assert.equal(M.n, 3, '同渲染器去重、坏 JSON 丢弃');
  assert.deepEqual(M.claimed.fp32, ['SwiftShader'], 'SwiftShader RGBA32F 精确权重认领 fp32');
  assert.ok(M.claimed['fp16-rte'].includes('SwiftShader') && M.claimed.unorm8.includes('SwiftShader'), '精确权重退回 store+arith 认领 fp16-rte / unorm8');
  assert.ok(M.claimed['fp32-filter8']?.includes('Mali-G78') && !M.unclaimed.includes('unorm8-rtz'), '移动端报告认领 8 位权重与 RTZ 路径');
  assert.deepEqual(M.mismatches.map((x) => [x.device, x.target]), [['Mali-G78', 'RGBA16F']], 'GPU 实跑与预测差 >3 倍的格子被标出');
  assert.deepEqual(Object.keys(M.novel).sort(), ['f16-rtz·mediump·w8', 'f32·mediump·w8', 'u8-rtz·mediump·w8'], 'mediump 运算 + RTZ 等目录外组合单列为新路径');
  assert.equal(mergeDeviceReports([swR]).unclaimed.length, 4, '只有本机时 4 条路径仍只是仿真');
  console.log('✓ floatprobe 跨设备汇总：', JSON.stringify({ claimed: Object.keys(M.claimed), unclaimed: M.unclaimed, novel: Object.keys(M.novel), mismatches: M.mismatches.length }));
}
