// 第 58 批 c3：原版 REACode/src/quadgrid.js → src/core/grid.js buildQuadGrid 实跑对照
// （1147881669350891521 / 1151770831619534848 / 1332410042784641026：三角格合并成四边、细分、松弛）。
import assert from 'node:assert/strict';
import * as R from '../src/core/grid.js';
import * as O from '../../REACode/src/quadgrid.js';

let n = 0;
for (const opt of [{}, { radius: 6, seed: 7, relaxPasses: 20 }, { radius: 10, seed: 42, mergeRate: 0.6 }]) {
  const a = R.buildQuadGrid(opt), b = O.buildQuadGrid(opt);
  assert.equal(a.cells.length, b.cells.length); n++;
  assert.equal(a.verts.length, b.verts.length); n++;
  for (const k of Object.keys(b)) if (typeof b[k] === 'number') { assert.equal(a[k], b[k], k); n++; }
  for (let i = 0; i < b.verts.length; i++) {
    const u = a.verts[i], v = b.verts[i];
    assert.ok(Math.abs(u.x - v.x) < 1e-12 && Math.abs(u.z - v.z) < 1e-12, 'vertex ' + i);
  }
  n++;
  for (let i = 0; i < b.cells.length; i++) {
    const u = a.cells[i], v = b.cells[i];
    assert.deepEqual(u.pts.map((p) => p.id), v.pts.map((p) => p.id));
    assert.deepEqual([...u.edgeNeighbors], [...v.edgeNeighbors]);
    if (v.edgeTwins) assert.deepEqual([...u.edgeTwins], [...v.edgeTwins]);
    assert.ok(Math.abs(u.cx - v.cx) < 1e-12 && Math.abs(u.cz - v.cz) < 1e-12);
  }
  n++;
  // 合并后全是四边形、相邻关系互反
  assert.ok(a.cells.every((c) => c.pts.length === 4)); n++;
  for (const c of a.cells) c.edgeNeighbors.forEach((nb, i) => { if (nb >= 0) assert.ok(a.cells[nb].edgeNeighbors.includes(c.id)); });
  n++;
}
assert.equal(R.signedArea([{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 1, z: 1 }]), O.signedArea([{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 1, z: 1 }])); n++;
console.log(`r58-quadgrid: ${n} 项断言通过`);
