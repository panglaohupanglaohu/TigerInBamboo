// r62 floatprobe 真机多后端矩阵：tools/float-backends.cjs 在本机让 Chrome 走 SwiftShader / ANGLE-Metal（Apple M5 Max 真 GPU）/ ANGLE-GL / 有头默认，
// 各跑 float-precision.html 自报告，存 artifacts/coverage/floatprobe-devices/*.json。这里对存档的真实报告重新汇总并核对：
// ① ≥2 个不同渲染器（含真 GPU）；② 每台设备 × 3 种目标，CPU 预测与 GPU 实跑全部一致；③ Metal 的两条真机发现被探针正确记录。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mergeDeviceReports, pathFromCaps } from '../src/core/float-precision.js';
const dir = new URL('../artifacts/coverage/floatprobe-devices/', import.meta.url);
const reps = fs.readdirSync(dir).filter((f) => f.endsWith('.json') && !/summary|matrix/.test(f)).map((f) => JSON.parse(fs.readFileSync(new URL(f, dir))));
const M = mergeDeviceReports(reps);
assert.ok(M.n >= 2, 'devices ' + M.n);
const gpu = M.devices.find((d) => /Metal|Apple/.test(d.renderer));
assert.ok(gpu, 'real Apple GPU report present');
for (const d of M.devices) for (const r of d.rows) assert.equal(r.agree, true, `${d.renderer} ${r.target}: pred ${r.pred} gpu ${r.gpu}`);
const metal = reps.find((r) => /Metal/.test(r.device.renderer)).caps.measured;
assert.equal(metal.highpBits, 23, 'Metal fast-math no longer folds (a+b)-a');
assert.equal(metal.halfRounding, 'rtz', 'Metal shader → RGBA16F write truncates');
assert.equal(metal.halfFilterRounding, 'rte', 'Metal RGBA16F filter unit outputs RTE half');
assert.equal(metal.filterBits, 8);
// 路径选择：过滤输出舍入优先于写入舍入；没有该字段（旧报告）时退回写入舍入
assert.equal(pathFromCaps({ measured: { halfRounding: 'rtz', halfFilterRounding: 'rte' } }).store, 'f16-rte');
assert.equal(pathFromCaps({ measured: { halfRounding: 'rtz' } }).store, 'f16-rtz');
assert.equal(pathFromCaps({ measured: { halfRounding: 'rte', halfFilterRounding: 'none' } }).store, 'f16-rte');
assert.equal(pathFromCaps({ measured: { halfRounding: 'rtz', halfFilterRounding: 'rtz' } }).store, 'f16-rtz');
console.log('PASS r62-floatprobe-devices:', M.n, 'renderers', M.devices.map((d) => d.renderer.replace(/^ANGLE \((.*?),.*$/, '$1')).join(' / '), '· rows agree', M.devices.reduce((s, d) => s + d.rows.length, 0), '· claimed', Object.keys(M.claimed).join(','));
