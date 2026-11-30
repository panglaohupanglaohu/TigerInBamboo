// 第 58 批 c3：原版 REACode/src/triisland.js → src/terrain/tri-island.js（+ src/core/delaunay-2d.js）实跑对照
// （1654401054828638214 / 1447483550257799171 / 1258005604066627586：三角形地块岛——泊松采样 + Delaunay + Lloyd 松弛 + 三棱柱挤出 + 60°/120° 塔）。
import assert from 'node:assert/strict';
import * as R from '../src/terrain/tri-island.js';
import * as O from '../../REACode/src/triisland.js';
import { delaunay2D as dR, circumcircle as ccR } from '../src/core/delaunay-2d.js';
import { delaunay2D as dO } from '../../REACode/engine/sphere.js';
import { deepSame } from './r58-port-helpers.mjs';

let n = 0;
const rnd = R.makeRng(3), rO = O.makeRng(3);
for (let i = 0; i < 20; i++) assert.equal(rnd(), rO()); n++;
for (const a of [0, 1, 2.5, 5]) assert.equal(R.footprintRadius(a), O.footprintRadius(a)); n++;
for (const [x, y] of [[0, 0], [1.2, -2], [3, 1]]) assert.equal(R.heightOf(x, y), O.heightOf(x, y)); n++;
assert.equal(R.minAngle([0, 0], [1, 0], [0, 1]), O.minAngle([0, 0], [1, 0], [0, 1])); n++;
const pts = R.sampleFootprint({ seed: 4 }); deepSame(pts, O.sampleFootprint({ seed: 4 })); n++;
deepSame(dR(pts), dO(pts)); n++; { const c = ccR(...pts.slice(0, 3)); assert.ok(c && Number.isFinite(c.r ?? c[2] ?? c.r2)); n++; }
deepSame(R.lloydStep(pts, dR(pts)), O.lloydStep(pts, dO(pts))); n++;
for (const opt of [{}, { seed: 11, relaxPasses: 5, levels: 4 }]) {
  const a = R.buildTriIsland(opt), b = O.buildTriIsland(opt);
  deepSame(a, b); n++;
  assert.ok(a.stats.minAngleMedian > 40, `松弛后最小角中位数 ${a.stats.minAngleMedian}°`); n++;
  assert.ok(a.cells.every((c) => c.nb.every((j) => j < 0 || a.cells[j].nb.includes(c.id))), '邻接互反'); n++;
  const pR = R.extrudePrisms(a.pts, a.cells), pO = O.extrudePrisms(b.pts, b.cells);
  deepSame(pR, pO); n++;
  assert.ok(pR.topTris === a.cells.length && pR.sideTris > 0); n++;
  deepSame(R.planHouses(a.cells, opt.seed ?? 7), O.planHouses(b.cells, opt.seed ?? 7)); n++;
}
const isl = R.buildTriIsland();
console.log(`r58-triisland: ${n} 项断言通过（${isl.stats.verts} 点 / ${isl.stats.tris} 三角，最小角中位数 ${isl.stats.minAngleMedian}°，塔 ${R.planHouses(isl.cells).length ?? '-'}）`);
