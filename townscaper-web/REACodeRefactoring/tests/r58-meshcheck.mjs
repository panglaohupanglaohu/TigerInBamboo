// 第 58 批 c1：原版 engine/meshcheck.js → R src/core/meshcheck.js；对 R 真实世界网格与人为坏网格逐项对照。
// 1677242779162877952「making sure the graph stays manifold and delauney-ish along the way」。
import assert from 'node:assert/strict';
import { loadThree, worldGeometry } from './r58-c1-helpers.mjs';
const THREE = await loadThree();
const REF = await import('../../REACode/engine/meshcheck.js');
const { checkMesh, formatMeshReport } = await import('../src/core/meshcheck.js');

const geo = (arr) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); return g; };
const wm = { geometry: await worldGeometry() };
const cases = {
  world: wm.geometry,
  box: new THREE.BoxGeometry(1, 1, 1).toNonIndexed(),
  // 三个三角共一条边（非流形）+ 零面积 + 针状
  bad: geo([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1,
    2, 0, 0, 3, 0, 0, 4, 0, 0, 5, 0, 0, 6, 0, 0, 5.5, 0.01, 0]),
  empty: new THREE.BufferGeometry(),
};
for (const [k, g] of Object.entries(cases)) {
  for (const o of [{}, { minAngleDeg: 10, quantum: 1e-3 }]) {
    const a = REF.checkMesh(g, o), b = checkMesh(g, o);
    assert.deepEqual(b, a, `${k} 报告一致`);
    assert.equal(formatMeshReport(b), REF.formatMeshReport(a));
  }
}
const bad = checkMesh(cases.bad);
assert.equal(bad.ok, false); assert.ok(bad.nonManifoldEdges >= 1, '查出非流形边'); assert.ok(bad.degenerateTriangles >= 1, '查出零面积'); assert.ok(bad.needleTriangles >= 1, '查出针状');
const box = checkMesh(cases.box); assert.equal(box.ok, true); assert.equal(box.boundaryEdges, 0); assert.equal(box.nonManifoldEdges, 0);
const w = checkMesh(wm.geometry); assert.ok(w.triangles > 10000, 'R 世界网格可检');
console.log('r58-meshcheck ok', formatMeshReport(w));
