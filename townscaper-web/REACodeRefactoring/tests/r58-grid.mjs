// 第 58 批 c2：原版 grid.js（Placemaker.GridGenerator：六边形→每块切 6 个 kite 四边形→顶点抖动+松弛；
// 体检反转/凹/塌/掐的格子并修复或丢弃）→ R src/core/kite-grid.js。R 的 core/grid.js 是 Oskar 合并三角形
// 的随机四边形网格（不同算法），两者并存。
import * as R from '../src/core/kite-grid.js';
import { orig, sameAsOriginal, ok, eq, done } from './r58-c2-helpers.mjs';
const O = await orig('grid');

for (const k of ['buildGrid', 'repairInvertedCells', 'signedArea', 'isConvex', 'minEdge', 'sanitizeCells', 'auditCells', 'cellIsBad']) ok(typeof R[k] === 'function', 'R 缺导出 ' + k);
const cases = [{}, { radius: 6 }, { radius: 8, jitter: 0.4, relaxPasses: 2 }, { radius: 7, sanitize: false }, { radius: 5, hexSize: 2 }];
for (const c of cases) sameAsOriginal(R.buildGrid(c), O.buildGrid(c), 'buildGrid ' + JSON.stringify(c));

const g = R.buildGrid();
// 每个六边形切 6 个 kite（边中点-角-边中点-中心）：radius 11 → 6·(3·11·12+1) = 2382 格
const hexes = 3 * 11 * 12 + 1;
eq(g.cellCount, 6 * hexes, '格数 = 6×六边形数');
ok(g.cells.every((c) => c.pts.length === 4), '全是四边形');
// 体检后剩下的格子全健康
const live = g.cells.filter((c) => !c.dropped);
eq(R.auditCells(live).caught, 0, 'sanitize 后无坏格');
// 邻接对称
const sym = g.cells.every((c) => c.edgeNeighbors.every((n) => n < 0 || g.cells[n].edgeNeighbors.includes(c.id)));
ok(sym, '边邻接对称');
// repairInvertedCells：故意翻转一格（交换两个对角顶点 → 绕向反了），体检要能抓到；与原版一致
function broken(m) { const G = m.buildGrid({ radius: 6 }); const c = G.cells[10]; [c.pts[1], c.pts[3]] = [c.pts[3], c.pts[1]]; const k = G.cells[20]; k.pts[2] = { ...k.pts[0] }; return G; }
const rb = broken(R), ob = broken(O);
const rr = R.repairInvertedCells(rb), or = O.repairInvertedCells(ob);
sameAsOriginal(rr, or, 'repairInvertedCells 结果');
sameAsOriginal(rb.cells, ob.cells, '修复后格子');
ok(rr.caught >= 2, '抓到 2 个坏格: ' + JSON.stringify(rr.kinds));
// 坑：repair 不动好格子的中心
const before = R.buildGrid({ radius: 6 }); const cxs = before.cells.map((c) => [c.cx, c.cz]);
R.repairInvertedCells(before);
ok(before.cells.every((c, i) => c.cx === cxs[i][0] && c.cz === cxs[i][1]), '好格子 cx/cz 不变');
done('r58-grid');
