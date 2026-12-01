// 第 58 批 c2：原版 mandala.js（1490068909042642944 "Late night cryptic graph tweet"）→ R src/core/mandala.js。
import * as R from '../src/core/mandala.js';
import { orig, sameAsOriginal, ok, eq, done } from './r58-c2-helpers.mjs';
const O = await orig('mandala');

for (const k of ['makeRng', 'buildMandala', 'drawMandala']) ok(typeof R[k] === 'function', 'R 缺导出 ' + k);
const r1 = R.makeRng(3), o1 = O.makeRng(3);
eq(Array.from({ length: 20 }, r1), Array.from({ length: 20 }, o1), 'makeRng 序列');
for (const opt of [{}, { seed: 11 }, { symmetry: 6, rings: 5 }, { growth: 2.2, clusters: 3 }]) sameAsOriginal(R.buildMandala(opt), O.buildMandala(opt), '花纹一致 ' + JSON.stringify(opt));
const m = R.buildMandala();
// MEASURED：7 环、外/内环间距比 1.73、4 重对称、节点大小差约 4 倍
eq(m.stats.rings, 7, '7 个同心环');
// 注意：原版 growth=1.73 是半径的 pow 底数，实测环间距比是 1.57（帖子画面 45/26≈1.73）——忠实保留原版，差异记为缺口
eq(m.stats.ringRatio, 1.57, '外/内环间距比（原版实算 1.57）');
ok(m.stats.ringSpacing.every((v, i, a) => i === 0 || v > a[i - 1]), '越往外越疏');
eq(m.stats.totalNodes, m.stats.baseNodes * 4, '4 重对称复制');
ok(m.stats.sizeRange[1] / m.stats.sizeRange[0] > 3, '节点大小差 >3 倍: ' + m.stats.sizeRange);
// 对称份之间抖动不同（"一朵花而不是一块瓷砖"）
const b = m.stats.baseNodes;
ok(m.nodes.slice(0, b).some((n, i) => Math.abs(n.r - m.nodes[b + i].r) > 1e-6), '每份抖动重新抽');
// drawMandala：记录调用，progress 只画已长到的环（从中心往外长）
const calls = (p) => { const log = []; const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (...a) => log.push([k, ...a])), set: (t, k, v) => ((t[k] = v), true) }); R.drawMandala(ctx, { w: 400, h: 400, mandala: m, progress: p }); return log; };
const arcs = (p) => calls(p).filter((c) => c[0] === 'arc').length;
ok(arcs(0.3) < arcs(0.7) && arcs(0.7) < arcs(1), '进度越大画的圆越多（中心往外长）');
eq(arcs(1), m.nodes.filter((n) => n.r <= m.stats.rMax).length + m.ringR.length, '满进度 = 全部节点 + 7 条引导圆');
done('r58-mandala');
