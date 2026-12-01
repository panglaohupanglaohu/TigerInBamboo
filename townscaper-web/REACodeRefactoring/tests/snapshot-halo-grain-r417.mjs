/**
 * r417 / 911913981731885056 f0008：贴片外那圈雾**不是光滑渐变**，是带颗粒的。
 * 片内读数（原尺寸 536×422，44 条跨缘剖面）：外带 5 px 亮度均值 156–169、逐像素残差 σ≈45、
 * 相邻像素平均 |Δ| **15.5**；同样振幅的 5 px 平滑斜坡只有 ≈7。
 * 门禁：`grain=0` 与 r415 逐位相同；`grain>0` 必须① 残差 σ 明显变大 ② 相邻 |Δ| 变大 ③ 能量守恒 ④ 实心轮廓内不动。
 */
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const { blurAlphaField, haloGrainField, haloGrainStats, snapshotGlowStats } = await import('../src/world/island-snapshot.js');

const S = 64;
// 受控夹具：中央 24×24 实心方块（与 r415 同一支），外面是空气
const alpha = new Float32Array(S * S);
for (let y = 20; y < 44; y++) for (let x = 20; x < 44; x++) alpha[y * S + x] = 1;
const field = blurAlphaField(alpha, S, { radius: 3, passes: 2 });

// ① grain=0 逐位相同
const g0 = haloGrainField(field, S, { grain: 0 });
assert.deepEqual([...g0], [...field], 'grain=0 必须与 r415 的模糊场逐位相同');

// ② 颗粒把残差与相邻差都放大
const g = haloGrainField(field, S, { grain: .7, mask: alpha });
const st0 = haloGrainStats(field, field, S);
const st1 = haloGrainStats(field, g, S);
assert(st1.pixels > 300, `外带像素数应足够（实测 ${st1.pixels}）`);
assert(st1.residualSigma > st0.residualSigma * 6, `颗粒必须显著抬高残差：${st1.residualSigma.toFixed(4)} vs ${st0.residualSigma.toFixed(4)}`);
assert(st1.lag1 > st0.lag1 * 2.0, `颗粒必须抬高相邻像素差：${st1.lag1.toFixed(4)} vs ${st0.lag1.toFixed(4)}`);

// ③ 能量守恒（±12%），且不出现负值/超界
assert(Math.abs(st1.energy - st0.energy) / st0.energy < .12, `颗粒不许改总能量：${st1.energy.toFixed(2)} vs ${st0.energy.toFixed(2)}`);
let bad = 0;
for (let i = 0; i < g.length; i++) if (!(g[i] >= 0 && g[i] <= 1)) bad++;
assert.equal(bad, 0, '颗粒场必须落在 0..1');

// ④ 实心轮廓内不动（口径：颗粒只属于光圈边缘）
let moved = 0;
for (let i = 0; i < g.length; i++) if (alpha[i] >= .5 && Math.abs(g[i] - field[i]) > 1e-9) moved++;
assert.equal(moved, 0, `实心轮廓内的 ${moved} 个像素不许被撒颗粒`);

// ⑤ 光圈仍然在轮廓外（r415 的判据不许被颗粒破坏）
const glow0 = snapshotGlowStats(alpha, field, S), glow1 = snapshotGlowStats(alpha, g, S);
assert(glow1.outside > glow0.outside * .7, `外晕像素数不许被颗粒削掉一半以上：${glow1.outside} vs ${glow0.outside}`);

// ⑥ 确定性 + 种子可分
assert.deepEqual([...haloGrainField(field, S, { grain: .7, mask: alpha })], [...g], '同参数必须可复现');
const g2 = haloGrainField(field, S, { grain: .7, seed: 42, mask: alpha });
let diff = 0;
for (let i = 0; i < g.length; i++) if (Math.abs(g[i] - g2[i]) > 1e-9) diff++;
assert(diff > 50, '换种子必须换图案');

// ⑦ 颗粒幅度单调
const mid = haloGrainStats(field, haloGrainField(field, S, { grain: .3, mask: alpha }), S);
assert(st1.residualSigma > mid.residualSigma && mid.residualSigma > st0.residualSigma * 2, 'grain 越大残差越大');

// ⑧ 非法参数
for (const bad of [{ grain: -.1 }, { grain: 1.5 }, { cell: 0 }, { cell: 9 }, { seed: -1 }, { seed: 1.5 }]) {
  assert.throws(() => haloGrainField(field, S, { grain: .3, ...bad }), RangeError, `${JSON.stringify(bad)} 应抛`);
}
assert.throws(() => haloGrainField(new Float32Array(10), S), RangeError);
assert.throws(() => haloGrainField(field, S, { mask: new Float32Array(10) }), RangeError, 'mask 长度不符应抛');

console.log('snapshot-halo-grain-r417 PASS', JSON.stringify({
  smooth: { sigma: +st0.residualSigma.toFixed(4), lag1: +st0.lag1.toFixed(4), energy: +st0.energy.toFixed(1) },
  grain: { sigma: +st1.residualSigma.toFixed(4), lag1: +st1.lag1.toFixed(4), energy: +st1.energy.toFixed(1), pixels: st1.pixels },
  outside: [glow0.outside, glow1.outside],
}));
