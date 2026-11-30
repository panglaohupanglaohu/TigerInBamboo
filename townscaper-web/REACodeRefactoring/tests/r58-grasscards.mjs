// 第 58 批 c2：原版 grasscards.js（Oskar：草/灌木是沿边撒的双面卡片，边缘密、面内疏；卡片朝向 = 边线切线，
// 侧对相机时按 |sin| 淡出，但留 0.22 的地板防整片消失；风摆）→ R src/core/grass-cards.js（纯数据，不依赖 three）。
// R life/vegetation.js 是另一套 3D 植被实现；core/grassedge.js 的 scatterEdgeCards 是 grassedge 帖子的口径。
import * as R from '../src/core/grass-cards.js';
import { World } from '../src/core/world.js';
import { testWorld } from './r57-build-helpers.mjs';
import { orig, ORIG, sameAsOriginal, ok, eq, done } from './r58-c2-helpers.mjs';
const O = await orig('grasscards');
const { buildQuadGrid } = await import(ORIG + '/quadgrid.js');
const { Town } = await import(ORIG + '/town.js');

for (const k of ['pointInPoly', 'edgeInfo', 'placeCards', 'viewAlphaRaw', 'viewAlpha', 'swayAngle', 'audit']) ok(typeof R[k] === 'function', 'R 缺导出 ' + k);
// 原版实验页（alivelab）同一座岛：原版网格 + 原版 Town vs R World
const grid = buildQuadGrid({ radius: 9, hexSize: 1, seed: 20261101 });
const town = new Town(grid), world = new World(grid);
for (const c of grid.cells) {
  const n = Math.sin(c.cx * 0.62) * Math.cos(c.cz * 0.55) * 0.5 + 0.5;
  const h = Math.max(1, Math.min(4, Math.round(1 + n * 3.2)));
  town.fill(c, h); world.fill(c, h);
}
sameAsOriginal(R.edgeInfo(world, grid), O.edgeInfo(town, grid), 'edgeInfo');
for (const o of [{ seed: 1590669 }, { seed: 1590669, perEdge: 4, perInner: 2 }, { seed: 1590674, perEdge: 5, perInner: 3, levelHeight: 0.8 }])
  sameAsOriginal(R.placeCards(world, grid, o), O.placeCards(town, grid, o), 'placeCards ' + JSON.stringify(o));
const A = R.audit({ town: world, grid, seed: 1590669 });
sameAsOriginal(A, O.audit({ town, grid, seed: 1590669 }), 'audit');
// 关键性质
const P = R.placeCards(world, grid);

ok(P.cards.length > 0, '有卡片 ' + P.cards.length);
ok(A.alphaSpread < A.rawSpread, '地板 0.22 让各方位平均透明度更稳：' + A.alphaSpread.toFixed(3) + ' < ' + A.rawSpread.toFixed(3));
ok(P.cards.every((c) => R.viewAlpha(c, { x: Math.cos(c.rot), z: Math.sin(c.rot) }) >= 0.22 - 1e-9), 'viewAlpha ≥ 0.22');
eq(A.triangles, P.cards.length * 2, '每卡 2 三角');
const c0 = P.cards[0];
for (const t of [0, 0.7, 3.1]) eq(R.swayAngle(c0, t), O.swayAngle(c0, t), 'swayAngle t=' + t);
ok(R.pointInPoly(grid.cells[0].pts, grid.cells[0].cx, grid.cells[0].cz), 'pointInPoly 中心在格内');
// R 世界（r57 测试岛，带水/空格）也能直接用
const w = testWorld();
const Q = R.placeCards(w, w.grid);
ok(Q.cards.length > 0 && Q.cards.every((c) => Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.z)), 'R testWorld 上卡片坐标有限: ' + Q.cards.length);
done('r58-grasscards');
