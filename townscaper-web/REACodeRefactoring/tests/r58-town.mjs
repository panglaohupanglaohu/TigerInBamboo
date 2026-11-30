// 第 58 批 c3：原版 REACode/src/town.js → src/core/town-graph.js（Town 落在共享 World 上）+ core/palette.js / spatial.js 实跑对照。
import assert from 'node:assert/strict';
import { buildQuadGrid } from '../src/core/grid.js';
import { Town, MAX_HEIGHT, TOWN_TERRAIN, decorateCellsTown, buildCellIndexTown } from '../src/core/town-graph.js';
import { PALETTES } from '../src/core/palette.js';
import { pointInQuad } from '../src/core/spatial.js';
import * as O from '../../REACode/src/town.js';

let n = 0;
assert.equal(MAX_HEIGHT, O.MAX_HEIGHT); n++;
for (const k of Object.keys(O.PALETTES)) { assert.deepEqual(PALETTES[k].colors, O.PALETTES[k].colors); n++; }
assert.deepEqual(TOWN_TERRAIN, O.TERRAIN); n++;

const gA = buildQuadGrid({ radius: 8, seed: 5, relaxPasses: 30 }), gB = buildQuadGrid({ radius: 8, seed: 5, relaxPasses: 30 });
decorateCellsTown(gA); O.decorateCells(gB);
for (let i = 0; i < gA.cells.length; i++) {
  const a = gA.cells[i], b = gB.cells[i];
  assert.deepEqual([a.size, a.minX, a.maxX, a.minZ, a.maxZ], [b.size, b.minX, b.maxX, b.minZ, b.maxZ]);
  for (let e = 0; e < 4; e++) assert.equal(a.edgeLength(e), b.edgeLength(e));
}
n++;
const iA = buildCellIndexTown(gA), iB = O.buildCellIndex(gB);
for (const [x, z] of [[0, 0], [3.3, -2.1], [-7, 5.5], [20, 20]]) { assert.deepEqual(iA.at(x, z).map((c) => c.id), iB.at(x, z).map((c) => c.id)); n++; }
for (let k = 0; k < 400; k++) {
  const x = Math.sin(k * 12.9898) * 9, z = Math.cos(k * 78.233) * 9;
  for (const c of gA.cells.slice(0, 60)) assert.equal(pointInQuad(c.pts, x, z), O.pointInQuad(gB.cells[c.id].pts, x, z));
}
n++;

// 同一串编辑在两边执行：体素、top/bottom/isFloating/neighborTop、regions、快照
const tR = new Town(gA), tO = new O.Town(gB);
let s = 99; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
for (let step = 0; step < 900; step++) {
  const id = Math.floor(rnd() * gA.cells.length), op = rnd();
  const a = gA.cells[id], b = gB.cells[id];
  if (op < 0.4) { const h = Math.floor(rnd() * 11) - 1; assert.equal(tR.fill(a, h), tO.fill(b, h)); }
  const lv = 1 + Math.floor(rnd() * 10), on = rnd() < 0.6;
  assert.equal(tR.setSolid(a, lv, on), tO.setSolid(b, lv, on));
  const c = Math.floor(rnd() * 15);
  assert.equal(tR.setColor(a, c), tO.setColor(b, c));
  assert.equal(tR.top(a), tO.top(b));
}
n++;
// 再用确定的高度场铺一遍，造出走道 / 楼 / 悬空柱
for (const c of gA.cells) { const h = (c.id * 7) % 6; tR.fill(c, h); tO.fill(gB.cells[c.id], h); if (c.id % 5 === 0) { tR.setSolid(c, 1, false); tO.setSolid(gB.cells[c.id], 1, false); } }
for (const c of gA.cells) {
  const b = gB.cells[c.id];
  assert.deepEqual([tR.top(c), tR.bottom(c), tR.isFloating(c), tR.color(c)], [tO.top(b), tO.bottom(b), tO.isFloating(b), tO.color(b)]);
  for (let e = 0; e < 4; e++) assert.equal(tR.neighborTop(c, e), tO.neighborTop(b, e));
  for (let l = 0; l <= 10; l++) assert.equal(tR.isSolid(c, l), tO.isSolid(b, l));
}
n++;
const rA = tR.regions(), rB = tO.regions();
assert.deepEqual([...rA.regionOf], [...rB.regionOf]); n++;
assert.deepEqual(rA.regions.map((r) => [r.h, r.isWalkway, r.cells.map((c) => c.id)]), rB.regions.map((r) => [r.h, r.isWalkway, r.cells.map((c) => c.id)])); n++;
assert.ok(rA.regions.length > 10 && rA.regions.some((r) => r.isWalkway)); n++;
const snap = tR.snapshot(); tR.fill(gA.cells[0], 9); tR.restore(snap);
assert.equal(tR.top(gA.cells[0]), tO.top(gB.cells[0])); n++;
console.log(`r58-town: ${n} 项断言通过`);
