// 第 58 批 c2：原版 mixedwfc.js（Oskar：混合网格里「方格切成 4 个三角面」后整张图只剩三角边一种 socket，
// WFC 不需要任何方/三角特殊兼容规则）→ R src/core/mixed-wfc.js（测量模块）；R 的 core/wfc.js
// jointSubtileCatalog + core/grid.js buildTriangularSubgrid 是同一思路的生产实现。
import * as R from '../src/core/mixed-wfc.js';
import { buildMixedGrid, buildTriangularSubgrid } from '../src/core/grid.js';
import { orig, sameAsOriginal, ok, eq, done } from './r58-c2-helpers.mjs';
const O = await orig('mixedwfc');

for (const k of ['CFG', 'TILE_LABELS', 'TILES', 'MODULES', 'moduleQuad', 'grid', 'solve', 'solveFaces', 'measure']) ok(k in R, 'R 缺导出 ' + k);
sameAsOriginal(R.CFG, O.CFG, 'CFG'); sameAsOriginal(R.TILES, O.TILES, 'TILES'); eq(R.TILES.length, 27, '27 种三角 tile（3 标签^3 边）');
for (const cfg of [R.CFG, { W: 10, H: 8, seed: 3, mixBias: 0.3 }, { W: 20, H: 12, seed: 21, mixBias: 0.6 }]) {
  sameAsOriginal(R.measure(cfg), O.measure(cfg), 'measure ' + JSON.stringify(cfg));
  const G = R.grid(cfg), oG = O.grid(cfg);
  sameAsOriginal(G, oG, 'grid ' + cfg.seed);
  sameAsOriginal(R.solve(G, { grouped: false }), O.solve(oG, { grouped: false }), 'solve 不分组');
  sameAsOriginal(R.solveFaces(G), O.solveFaces(oG), 'solveFaces');
}
for (let m = 0; m < 4; m++) for (let q = 0; q < 4; q++) eq(R.moduleQuad(m, q), O.moduleQuad(m, q), 'moduleQuad');
const M = R.measure();
// 论点：切成三角面 → 0 死路 0 违约 0 特殊规则、可复现；方格当刚性 4 边模块 → 有死路和违约
eq(M.cutDeadEnds, 0, '切法 0 死路'); eq(M.cutViolations, 0, '切法 0 违约'); eq(M.specialRules, 0, '0 条特殊规则');
eq(M.cutDeterministic, M.cutTotal, '切法确定性');
ok(M.solidDeadEnds > 0 && M.solidViolations > 0, '不切：死路 ' + M.solidDeadEnds + ' / 违约 ' + M.solidViolations);
eq(M.faces, M.sqCells * 4 + M.trCells * 2, '方格 4 面、菱形三角对 2 面') ;
// R 生产路径同样把方格切三角：buildTriangularSubgrid 的面全是 3 边
const mg = buildMixedGrid({ radius: 6 });
const sub = buildTriangularSubgrid(mg);
const subCells = sub.cells || sub.faces || sub;
ok(Array.isArray(subCells) && subCells.length > mg.cells.length && subCells.every((c) => (c.pts || c.verts || c).length === 3), 'R buildTriangularSubgrid 全是三角面');
done('r58-mixedwfc');
