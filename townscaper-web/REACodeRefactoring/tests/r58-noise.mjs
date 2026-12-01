// 第 58 批 c1：原版 engine/noise.js → R src/core/noise.js（超集）逐位对照。
// 原版是地形/岛/台地共用的值噪声：hash2 → 双线性 smoothstep 插值的 valueNoise → fbm / ridged，makeRng 是 mulberry32。
import assert from 'node:assert/strict';
const REF = await import('../../REACode/engine/noise.js');
const R = await import('../src/core/noise.js');

for (const k of Object.keys(REF)) assert.ok(typeof R[k] === typeof REF[k], `原版导出 ${k} 在 R 中可用`);
let n = 0;
for (let i = 0; i < 400; i++) {
  const x = (i * 0.731) % 17 - 3, y = (i * 1.379) % 23 - 7, seed = i % 13;
  assert.equal(R.valueNoise(x, y, seed), REF.valueNoise(x, y, seed));
  const o = { octaves: 1 + (i % 5), freq: 1 + (i % 7) * 0.5, gain: 0.4 + (i % 3) * 0.1, lacunarity: 2 + (i % 2) * 0.3, seed };
  assert.equal(R.fbm(x, y, o), REF.fbm(x, y, o));
  assert.equal(R.ridged(x, y, o), REF.ridged(x, y, o));
  assert.equal(R.clamp01(x / 5), REF.clamp01(x / 5));
  assert.equal(R.smoothstep(-1, 2, x / 5), REF.smoothstep(-1, 2, x / 5));
  n++;
}
for (const s of [0, 1, 7, 12345, -3]) { const a = REF.makeRng(s), b = R.makeRng(s); for (let i = 0; i < 50; i++) assert.equal(b(), a()); }
const v = R.fbm(0.3, 0.7); assert.ok(v >= 0 && v <= 1, 'fbm 在 [0,1]');
console.log('r58-noise ok', n);
