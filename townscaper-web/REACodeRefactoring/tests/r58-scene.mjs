// 第 58 批 c3：原版 REACode/src/scene.js 的调试视图（halfedge 风车 / 边界环 / 混合格线框 / 体素壳 / 直线追踪）
// → src/core/halfedge-debug.js + src/core/trace-runs.js 实跑对照（view.js 不改，显示层在 r58-c3-layers.js）。
import assert from 'node:assert/strict';
import { buildQuadGrid } from '../src/core/grid.js';
import * as R from '../src/core/halfedge-debug.js';
import * as O from '../../REACode/src/halfedge.js';
import { Town } from '../../REACode/src/town.js';

let n = 0;
const same = (a, b, m) => { assert.equal(a.length, b.length, m); for (let i = 0; i < a.length; i++) assert.equal(a[i], b[i], m + ' @' + i); n++; };
for (const seed of [1337, 9]) {
  const grid = buildQuadGrid({ radius: 8, seed, relaxPasses: 30 });
  const a = R.buildHalfEdgeDebug(grid.cells), b = O.buildHalfEdge(grid.cells);
  assert.deepEqual(R.halfEdgeReport(a), O.halfEdgeReport(b)); n++;
  const rep = R.halfEdgeReport(a);
  assert.ok(rep.ok && rep.euler === 1 && rep.ringsBroken === 0, '四边网格是圆盘：V−E+F = 1'); n++;
  assert.deepEqual(a.loops, b.loops); n++;
  const ra = R.ringArrows(a, grid.verts), rb = O.ringArrows(b, grid.verts);
  assert.ok(ra.arrows > 100 && ra.arrows === rb.arrows && ra.verts === rb.verts); n++;
  same(ra.positions, rb.positions, 'ringArrows');
  same(R.boundaryLines(a, grid.verts), O.boundaryLines(b, grid.verts), 'boundaryLines');
  for (const s of [1, 7, 31]) {
    assert.deepEqual(R.mixedTopologyCheck(grid.cells, { seed: s }), O.mixedTopologyCheck(grid.cells, { seed: s })); n++;
    assert.ok(R.mixedTopologyCheck(grid.cells, { seed: s }).mixedOk); n++;
  }
  const wa = R.mixedWire(grid.cells), wb = O.mixedWire(grid.cells);
  assert.deepEqual([wa.cells, wa.tris, wa.quads, wa.edges], [wb.cells, wb.tris, wb.quads, wb.edges]); n++;
  same(wa.positions, wb.positions, 'mixedWire');

  // 体素壳：按原版 scene.#buildVoxelView 复算
  const town = new Town(grid);
  for (const c of grid.cells) { const h = Math.round(Math.abs(Math.sin(c.cx * 0.7) * Math.cos(c.cz * 0.5)) * 5); if (Math.hypot(c.cx, c.cz) < 6 && h) town.fill(c, h); }
  const L = 0.5, expect = [];
  for (const cell of grid.cells) {
    const top = town.top(cell); if (!top) continue;
    let e = 0; for (let i = 0; i < 4; i++) { const p = cell.pts[i], q = cell.pts[(i + 1) % 4]; e += Math.hypot(q.x - p.x, q.z - p.z); }
    const s = (e / 4) * 1.14;
    for (let lv = 1; lv <= Math.min(top, 3); lv++) {
      if (!town.isSolid(cell, lv)) continue;
      let shell = !town.isSolid(cell, lv + 1);
      if (!shell) for (let i = 0; i < 4 && !shell; i++) { const nb = cell.edgeNeighbors[i] >= 0 ? grid.cells[cell.edgeNeighbors[i]] : null; if (!nb || !town.isSolid(nb, lv)) shell = true; }
      if (shell) expect.push([cell.cx, (lv - 0.5) * L, cell.cz, s]);
    }
  }
  const got = R.voxelShellBoxes(grid.cells, { isSolid: (c, l) => town.isSolid(c, l), top: (c) => town.top(c) }, { L });
  assert.ok(expect.length > 20); n++;
  assert.deepEqual(got.map((b) => [b.x, b.y, b.z, b.s]), expect); n++;
}
console.log(`r58-scene: ${n} 项断言通过`);
