/**
 * r418 / 911913981731885056 f0008–f0010：颗粒**只长在贴片边缘的环带里**，而且是一粒一粒的圆点，
 * 不是整片外晕处处抖。片内读数（原尺寸 536×422，3× 最近邻裁切 f0006）：
 *  - 环带宽度 ≈ 5 px，正好是 64² 贴图 1 纹素在 320 px 显示上的放大当量（320/64 = 5）；
 *  - 5 px 之外立刻回到平滑渐变（雾带外侧的相邻像素差回落到 ≈7）；
 *  - 颗粒是**离散暗点**（点与点之间是干净的雾），不是均匀乘性噪声。
 * 门禁：band 之外 0 像素被动；band=0 时与 r417 逐位相同；blotch 让点数变少、单点幅度变大。
 */
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const { blurAlphaField, haloGrainField, haloGrainStats, haloGrainBandStats, snapshotGlowStats } = await import('../src/world/island-snapshot.js');

const S = 64;
const alpha = new Float32Array(S * S);
for (let y = 20; y < 44; y++) for (let x = 20; x < 44; x++) alpha[y * S + x] = 1;
const field = blurAlphaField(alpha, S, { radius: 3, passes: 2 });

// ① band=0 仍是 r417 的老口径（逐位相同 ⇒ 老测试不被打断）
const legacy = haloGrainField(field, S, { grain: .7, mask: alpha, band: 0, blotch: 0 });
assert.deepEqual([...haloGrainField(field, S, { grain: .7, mask: alpha })], [...legacy], 'band=0/blotch=0 必须与 r417 默认档逐位相同');

// ② band=2：环带之外一个像素都不许动
const banded = haloGrainField(field, S, { grain: .7, mask: alpha, band: 2 });
const bs = haloGrainBandStats(field, banded, S, { band: 2, mask: alpha });
assert(bs.changed > 40, `环带里应该真的撒了颗粒（实测 ${bs.changed} 像素）`);
assert.equal(bs.outBand, 0, `band=2 之外不许有颗粒，实测越界 ${bs.outBand} 像素`);
assert.equal(bs.inBand, bs.changed, '所有变动像素都必须落在 band 内');
// 越界必被截断：band 越大动的像素越多（单调）
const bs1 = haloGrainBandStats(field, haloGrainField(field, S, { grain: .7, mask: alpha, band: 1 }), S, { band: 1, mask: alpha });
assert(bs.changed > bs1.changed, `band 2 必须比 band 1 覆盖更多像素：${bs.changed} vs ${bs1.changed}`);

// ③ 远处（离轮廓 > band）逐位不变 —— 直接按坐标硬核一遍，不依赖上面的统计
let farMoved = 0;
for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
  const inside = x >= 20 && x < 44 && y >= 20 && y < 44;
  const d = Math.max(20 - x, x - 43, 20 - y, y - 43, inside ? -1 : 0); // 离方块几个纹素（4-邻接）
  if (inside || d > 2) { const i = y * S + x; if (Math.abs(banded[i] - field[i]) > 1e-9) farMoved++; }
}
assert.equal(farMoved, 0, `离轮廓 2 纹素外/方块内共有 ${farMoved} 个像素被动过`);

// ④ blotch：点数变少、单点幅度变大（圆点而不是处处抖）
const dotted = haloGrainField(field, S, { grain: .7, mask: alpha, band: 2, blotch: .45 });
const ds = haloGrainBandStats(field, dotted, S, { band: 2, mask: alpha });
assert(ds.changed < bs.changed * .85, `blotch 应让点数变少：${ds.changed} vs ${bs.changed}`);
assert(ds.peak > bs.peak * .95, `blotch 的单点幅度不该变小：${ds.peak} vs ${bs.peak}`);
assert.equal(ds.outBand, 0, 'blotch 档也不许越出环带');

// ⑤ 外晕本体不许被环带遮罩搞没：能量与轮廓外像素数保持同量级
const glow0 = snapshotGlowStats(alpha, field, S), glow1 = snapshotGlowStats(alpha, dotted, S);
assert(glow1.outside > glow0.outside * .7, `外晕像素数不许被削掉：${glow1.outside} vs ${glow0.outside}`);
assert(Math.abs(glow1.outsideEnergy - glow0.outsideEnergy) / glow0.outsideEnergy < .2, `外晕能量必须同量级：${glow1.outsideEnergy.toFixed(2)} vs ${glow0.outsideEnergy.toFixed(2)}`);

// ⑥ 颗粒仍然抬高残差与相邻差（r417 的核心判据不许被环带改坏）
const st0 = haloGrainStats(field, field, S), st1 = haloGrainStats(field, dotted, S);
assert(st1.residualSigma > st0.residualSigma * 5, `环带颗粒仍须抬高残差：${st1.residualSigma.toFixed(4)} vs ${st0.residualSigma.toFixed(4)}`);

// ⑦ 确定性 & 非法参数
assert.deepEqual([...haloGrainField(field, S, { grain: .7, mask: alpha, band: 2, blotch: .45 })], [...dotted], '同参数必须可复现');
for (const bad of [{ band: -1 }, { band: 9 }, { band: 1.5 }, { blotch: -0.1 }, { blotch: 1.5 }, { blotch: NaN }]) {
  assert.throws(() => haloGrainField(field, S, { grain: .3, ...bad }), RangeError, `${JSON.stringify(bad)} 应抛`);
}

console.log('snapshot-halo-band-r418 PASS', JSON.stringify({
  band1: bs1.changed, band2: bs.changed, dotted: ds.changed, peak: [bs.peak, ds.peak],
  outside: [glow0.outside, glow1.outside],
  sigma: [+st0.residualSigma.toFixed(4), +st1.residualSigma.toFixed(4)],
}));
