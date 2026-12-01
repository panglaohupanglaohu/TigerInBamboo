// 第 58 批 c2：原版 looptown.js（Oskar：闭合的一圈房子可以悬空——环自己撑住自己，不需要往下长柱子；
// 断开一格就得长腿）→ R src/build/loop-support.js（Town 换成 R World）。R 的 loop-lift.js / flying-town-c06.js
// 是「网格直线闭合」另一口径，这里补的是原版「悬空连通块是否空心成环」的支撑分析。
import * as R from '../src/build/loop-support.js';
import { World } from '../src/core/world.js';
import { buildQuadGrid as rQuad } from '../src/core/grid.js';
import { orig, ORIG, sameAsOriginal, ok, eq, done } from './r58-c2-helpers.mjs';
const O = await orig('looptown');
const { buildQuadGrid } = await import(ORIG + '/quadgrid.js');
const { Town } = await import(ORIG + '/town.js');

for (const k of ['findEnclosed', 'analyse', 'makeDemoTown', 'audit']) ok(typeof R[k] === 'function', 'R 缺导出 ' + k);
// 原版实验页口径：radius 8 seed 99
const grid = buildQuadGrid({ radius: 8, hexSize: 1, seed: 99 });
for (const level of [2, 3, 4]) sameAsOriginal(R.audit({ grid, level }), O.audit({ grid, level }), 'audit level ' + level);
for (const gap of [false, true]) {
  const r = R.makeDemoTown(grid, { gap, level: 3 }), o = O.makeDemoTown(grid, { gap, level: 3 });
  ok(r.town instanceof World, 'R 用 World');
  sameAsOriginal(r.ring, o.ring, 'ring gap=' + gap);
  sameAsOriginal(Array.from(r.town.solid), Array.from(o.town.solid), 'solid gap=' + gap);
  for (const loopRule of [true, false]) sameAsOriginal(R.analyse(r.town, grid, { loopRule }), O.analyse(o.town, grid, { loopRule }), `analyse gap=${gap} rule=${loopRule}`);
  sameAsOriginal(R.findEnclosed(r.town, grid, 3), O.findEnclosed(o.town, grid, 3), 'findEnclosed gap=' + gap);
}
const A = R.audit({ grid, level: 3 });
// 关键性质：闭环 0 腿；同一环关掉环规则要长腿；断开一格的开环要长腿；闭环围出空区
ok(A.ring > 6, '环格数 ' + A.ring);
eq(A.closed.loops, 1, '闭环识别为 1 个环'); eq(A.closed.legs, 0, '闭环 0 腿');
ok(A.closedNoRule.legs > 0, '无环规则时闭环要 ' + A.closedNoRule.legs + ' 条腿');
eq(A.open.loops, 0, '开环不是环'); ok(A.open.legs > 0, '开环要 ' + A.open.legs + ' 条腿');
ok(A.enclosedRegions >= 1 && A.enclosedCells > 0, '闭环围出空区 ' + A.enclosedCells + ' 格');
// R 自己的四边形网格（同样以原点为中心）也能跑
const rg = rQuad({ radius: 8, seed: 99 });
const B = R.audit({ grid: rg, level: 3 });
ok(B.closed.legs === 0 && B.open.legs > 0, 'R 网格：闭环 0 腿、开环 ' + B.open.legs + ' 腿');
done('r58-looptown');
