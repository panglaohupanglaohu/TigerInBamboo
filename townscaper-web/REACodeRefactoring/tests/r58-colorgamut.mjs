// 第 58 批 c2：原版 colorgamut.js（1710031224838771027 "properly define the whole color possibility space for each feature"）
// → R src/core/color-gamut.js。逐值对照原版 + 色容体的关键性质。
import * as R from '../src/core/color-gamut.js';
import { orig, sameAsOriginal, ok, eq, done } from './r58-c2-helpers.mjs';
const O = await orig('colorgamut');

for (const k of ['FEATURES', 'rgbToLab', 'deltaE', 'hsvToRgb', 'sample', 'grid', 'stats', 'separation', 'flatPalette', 'audit']) ok(k in R, 'R 缺导出 ' + k);
sameAsOriginal(R.FEATURES, O.FEATURES, 'FEATURES 盒子');
eq(R.rgbToLab(255, 255, 255).map((x) => +x.toFixed(3)), O.rgbToLab(255, 255, 255).map((x) => +x.toFixed(3)), '白 → Lab');
ok(Math.abs(R.rgbToLab(255, 255, 255)[0] - 100) < 0.01, 'D65 白 L≈100');
for (const [h, s, v] of [[0, 1, 1], [120, .5, .5], [359, .2, .9], [200, .7, .4]]) sameAsOriginal(R.hsvToRgb(h, s, v), O.hsvToRgb(h, s, v), `hsv ${h}`);
for (const f of R.FEATURES) sameAsOriginal(R.grid(f, 8, 4), O.grid(f, 8, 4), 'grid ' + f.key);
const a = R.audit(), b = O.audit();
sameAsOriginal(a, b, 'audit 全量一致');
// 性质：体内变化量（extentDE 均值）远大于平面调色板各特征的最小差距无关项；分离度由"收窄盒子"保证
ok(a.meanExtent > 10, '每特征色容体内部有可见变化（ΔE>10）: ' + a.meanExtent.toFixed(1));
ok(a.flat.minDE >= a.separation.minDE, '平面调色板的最小差距 ≥ 色容体最近对（体不提高分离度）');
ok(a.rows.every((r) => r.distinct > 1 && r.samples === 18), '6×3 取色、每特征多于一种可分辨色');
done('r58-colorgamut');
