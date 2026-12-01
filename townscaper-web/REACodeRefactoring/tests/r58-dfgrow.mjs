// 第 58 批 c2：原版 dfgrow.js（1105131621391495176 "Squiggly distance fields, now with animation!"；
// 1104771432440049664 "Distance field cutoff can be tweaked separately for borders and center"）→ R src/core/df-grow.js。
import * as R from '../src/core/df-grow.js';
import { orig, sameAsOriginal, ok, eq, done } from './r58-c2-helpers.mjs';
const O = await orig('dfgrow');

for (const k of ['sdRoundRect', 'sdCircle', 'sdCapsule', 'buildOrnament', 'makeTimeline', 'pieceAlpha', 'renderFrame', 'inkCoverage', 'audit']) ok(typeof R[k] === 'function', 'R 缺导出 ' + k);
for (const [px, py] of [[0, 0], [10, 5], [260, 160], [-3, 40]]) {
  eq(R.sdRoundRect(px, py, 20, 10, 30, 12, 4), O.sdRoundRect(px, py, 20, 10, 30, 12, 4), 'sdRoundRect');
  eq(R.sdCircle(px, py, 5, 5, 9), O.sdCircle(px, py, 5, 5, 9), 'sdCircle');
  eq(R.sdCapsule(px, py, 0, 0, 40, 10, 3), O.sdCapsule(px, py, 0, 0, 40, 10, 3), 'sdCapsule');
}
const orn = R.buildOrnament(), oo = O.buildOrnament();
sameAsOriginal(orn, oo, '装饰件（不含 sdf 函数）');
const tl = R.makeTimeline(orn), ot = O.makeTimeline(oo);
for (const p of orn.pieces) sameAsOriginal(tl.pieceTiming(p), ot.pieceTiming(oo.pieces[orn.pieces.indexOf(p)]), '件起止 ' + p.id);
for (const t of [0, 300, 900, 1100, 1350, 1520]) {
  const img = R.renderFrame(orn, tl, t), ref = O.renderFrame(oo, ot, t);
  ok(Buffer.compare(Buffer.from(img.data.buffer), Buffer.from(ref.data.buffer)) === 0, '逐像素一致 t=' + t);
}
const a = R.audit(), b = O.audit();
sameAsOriginal(a, b, 'audit 全量一致');
eq(a.totalMs, b.totalMs, '时间线总长');
// MEASURED：擦 220ms / 长 900ms（4.09:1），满格墨量≈15.5%，停留期谷底 0（这里停留期是满的）
ok(a.eraseOverGrow > 4 && a.eraseOverGrow < 4.2, '擦除比生长快 ~4 倍: ' + a.eraseOverGrow);
ok(a.peakInk > 10 && a.peakInk < 25, '峰值墨量与参考片 15.5% 同量级: ' + a.peakInk);
ok(a.curve[0].ink === 0 && a.curve.at(-1).ink === 0, '首尾无墨');
ok(a.layers >= 4, '逐件分层出现（≥4 层）: ' + a.layers);
// 阈值从 −radius 走到 0：生长中途墨量单调增
const mid = [100, 300, 500, 700, 899].map((t) => R.inkCoverage(R.renderFrame(orn, tl, t)));
ok(mid.every((v, i) => i === 0 || v >= mid[i - 1]), '生长期墨量单调: ' + mid.map((v) => v.toFixed(1)).join(','));
done('r58-dfgrow');
