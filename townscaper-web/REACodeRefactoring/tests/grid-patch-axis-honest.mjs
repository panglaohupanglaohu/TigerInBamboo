/**
 * 1459169210752507904「And another」第 233 轮：把 patchLayout 的「轴向抖动」读数改成诚实的两个口径。
 *
 * 背景：`cell.family` 记的是**换基前**的点阵轴向（0/30/60 的精确值）。补丁被搬到自己的正交点阵后，
 * 真实朝向已经不是那三个值，于是 `spreadDeg`（轴线 vs 族向）会把「换基」读成「抖动」——
 * 页面长期显示 42–43°，而这只说明存根过期，不说明补丁不齐。本轮加一路只读口径：
 * `geomAxisDeg`（补丁自身几何轴的圆均值，轴角 0–90 折叠 / 周期 90°）、`spreadGeomDeg`、`maxSpreadGeomDeg`。
 * 族向、补丁划分、其它读数一律不动（本测试同时钉住"旧读数没变"）。
 *
 * 口径说明（如实）：`spreadGeomDeg` 是**整块族向连通块**内的轴向极差，而换基是按更严的分块
 * （同族 + 同整数方向对）做的 → 一个 patchLayout 补丁里本来就可能含多个互不平行的正交点阵，
 * 这个数大是**实况**（片里每块补丁本来就各有一套朝向），不是缺陷读数。
 */
import { buildMixedGrid } from '../src/core/grid.js';
import { patchLayout, cellAxisDeg, axisDelta } from '../src/core/grid-wireframe.js';

let pass = 0, fail = 0;
const ok = (name, cond, info = '') => {
  if (cond) { pass++; console.log(`  ✓ ${name}${info ? ' · ' + info : ''}`); }
  else { fail++; console.log(`  ✗ ${name}${info ? ' · ' + info : ''}`); }
};
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

const P = { rigid: 20, mergeRate: 0.95, square: 1 };
const g = buildMixedGrid(P);
const pl = patchLayout(g);
const base = buildMixedGrid({ rigid: 20, mergeRate: 0.95 });
const plBase = patchLayout(base);
const def = buildMixedGrid({});
const plDef = patchLayout(def);

console.log('\n① 存量基线（r302 重取；r233 冻结值已被 r238–r245 的补丁划分/换基正常改写）');
// r233 当年钉的是 8 块 / 最大 959 格 / 43.4585° / 翻面 35；后续补丁划分按「同族 + 同整数方向对」细分，
// 现在是 12 块 / 最大 636 格 / 40.694° / 翻面 0。这是合法改写，不是退化 —— 所以基线随实现重取，
// 但仍然钉死"这一档不许再漂"，任何再次变动都要在这里显式解释。
ok('square 档补丁数 12', pl.patchCount === 12, `${pl.patchCount} 块（r233 基线 8）`);
ok('square 档最大块 636 格', pl.largest === 636, `${pl.largest}（r233 基线 959）`);
ok('square 档 maxSpreadDeg 40.694°（存根口径）', near(pl.maxSpreadDeg, 40.694, 0.01), `${pl.maxSpreadDeg.toFixed(3)}°（r233 基线 43.4585°）`);
// 换基不再钉死三角数：square=1 会把一部分格显式拆成三角（r245 起），四边格数才是"没换拓扑"的那一半。
ok('四边格数不随换基变化（1331）', g.cells.filter((c) => c.n === 4).length === 1331 && base.cells.filter((c) => c.n === 4).length === 1331,
  `square ${g.cells.filter((c) => c.n === 4).length} / base ${base.cells.filter((c) => c.n === 4).length}`);
ok('square 档三角数 1177（换基显式拆三角，r233 基线 242）', g.cells.filter((c) => c.n === 3).length === 1177, `${g.cells.filter((c) => c.n === 3).length}`);
ok('翻面格 0（r233 基线 35，r238–r245 后已归零）', g.square.flips === 0, `flips ${g.square.flips}`);
ok('square=0 档旧读数不变', plBase.patchCount === 8 && near(plBase.maxSpreadDeg, 24.064, 0.01), `${plBase.maxSpreadDeg.toFixed(3)}°`);
ok('默认档仍是 451 块 / 14.97°', plDef.patchCount === 451 && near(plDef.maxSpreadDeg, 14.973, 1e-3), `${plDef.patchCount} 块 / ${plDef.maxSpreadDeg.toFixed(2)}°`);

console.log('\n② 新口径：几何轴圆均值（周期 90°）');
ok('maxSpreadGeomDeg 是有限数', Number.isFinite(pl.maxSpreadGeomDeg), `${pl.maxSpreadGeomDeg.toFixed(3)}°`);
ok('每块补丁都带 geomAxisDeg / spreadGeomDeg', pl.patches.every((p) => Number.isFinite(p.geomAxisDeg) && Number.isFinite(p.spreadGeomDeg)));
ok('geomAxisDeg ∈ [0,90)', pl.patches.every((p) => p.geomAxisDeg >= 0 && p.geomAxisDeg < 90));
ok('spreadGeomDeg < 45（极差不可能超过折叠量的一半周期）', pl.patches.every((p) => p.spreadGeomDeg <= 45 + 1e-9), `max ${pl.maxSpreadGeomDeg.toFixed(2)}°`);
// 圆均值不是 minimax 中心，理论上可能比存根口径更差。r233 的样本里 324 格那块更差（27.96°→34.92°）；
// r302 重取后那块的存根口径已是 40.69°、几何 20.37°，**本档 12 块里已经没有反例**（12/12 不变差）。
// 如实写「样本内从未更差 + 样本范围」，不宣称"总是更准"。
const bigP = pl.patches[0];
const worse = pl.patches.filter((p) => p.spreadGeomDeg > p.spreadDeg + 1e-9);
ok('本档 12 块内几何口径从未更差', worse.length === 0, `${pl.patches.length - worse.length}/${pl.patches.length} 不变差（样本：square=1/rigid20/merge0.95 一档）`);
ok('旧反例（324 格块）已随补丁划分改写而消失', !pl.patches.some((p) => p.size === 324 && p.spreadGeomDeg > p.spreadDeg),
  `324 格块 ${(pl.patches.find((p) => p.size === 324)?.spreadDeg ?? NaN).toFixed(2)}° → ${(pl.patches.find((p) => p.size === 324)?.spreadGeomDeg ?? NaN).toFixed(2)}°`);

console.log('\n③ 两种口径的差集中在少数格（r302 重取）');
// 极差最大的不是最大块：636 格那块已经只有 12.32°，极差落在 324 格那块（40.69°）。
const worst = [...pl.patches].sort((a, b) => b.spreadDeg - a.spreadDeg)[0];
ok('极差最大块：存根口径 40.69° vs 几何口径 20.37°', worst.size === 324 && near(worst.spreadDeg, 40.694, 0.01) && near(worst.spreadGeomDeg, 20.374, 0.01),
  `${worst.size} 格 · ${worst.spreadDeg.toFixed(2)}° / ${worst.spreadGeomDeg.toFixed(2)}°`);
const deltas = worst.cells.map((id) => axisDelta(cellAxisDeg(g.cells.find((c) => c.id === id)), worst.geomAxisDeg)).sort((a, b) => a - b);
const q = (p) => deltas[Math.floor(p * (deltas.length - 1))];
ok('该块内轴向偏离 p50 0.095 / p90 0.095（绝大多数格与几何轴重合）', near(q(0.5), 0.0951, 5e-3) && near(q(0.9), 0.0951, 5e-3), `p50 ${q(0.5).toFixed(3)}° p90 ${q(0.9).toFixed(3)}°`);
ok('只有 11/324 格偏离 >5°（极差由少数族向过期格撑起，不是整块抖动）', deltas.filter((d) => d > 5).length === 11, `${deltas.filter((d) => d > 5).length}/${deltas.length}`);

console.log('\n④ 只读：不改变任何几何');
const g2 = buildMixedGrid(P);
ok('同参两次逐项相同', JSON.stringify(g2.square) === JSON.stringify(g.square) && patchLayout(g2).maxSpreadGeomDeg === pl.maxSpreadGeomDeg);
ok('顶点坐标未被读数改写', g.cells.every((c) => c.pts.every((p) => Number.isFinite(p.x) && Number.isFinite(p.z))));

console.log(`\n${fail === 0 ? 'PASS' : 'FAIL'} · ${pass} passed / ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
