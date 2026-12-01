// 第 58 批 c1：原版 engine/normalsmooth.js → R src/core/normal-smooth.js，在 R 的真实世界网格（WorldMesh）上逐位对照。
// 1062374549407350790「adding some extra smoothing to the island using my voxel normals」；
// 929417420921556993「a blend between smooth and hard normals in the final lighting」。
import assert from 'node:assert/strict';
import { loadThree, worldGeometry } from './r58-c1-helpers.mjs';
const THREE = await loadThree();
const { smoothTerrainNormals: REF } = await import('../../REACode/engine/normalsmooth.js');
const { smoothTerrainNormals } = await import('../src/core/normal-smooth.js');

const wm = { geometry: await worldGeometry() };
const box = new THREE.BoxGeometry(1, 0.5, 1, 3, 2, 3).toNonIndexed(); box.computeVertexNormals();
for (const [name, src] of [['WorldMesh', wm.geometry], ['Box', box]]) {
  for (const opts of [{}, { radius: 0.7, blend: 0.95, hardLo: 0.28, hardHi: 0.72 }, { radius: 0.03, blend: 1, hardLo: 0.95, hardHi: 1 }]) {
    const a = src.clone(), b = src.clone();
    const ra = REF(a, opts), rb = smoothTerrainNormals(b, opts);
    assert.deepEqual(rb, ra, `${name} 统计一致 ${JSON.stringify(opts)}`);
    const na = a.getAttribute('normal').array, nb = b.getAttribute('normal').array;
    for (let i = 0; i < na.length; i++) if (na[i] !== nb[i]) assert.fail(`${name} 法线第 ${i} 位不同`);
    assert.ok(b.getAttribute('aFlatNormal'), '原硬法线存为 aFlatNormal');
    assert.deepEqual([...b.getAttribute('aFlatNormal').array.slice(0, 30)], [...src.getAttribute('normal').array.slice(0, 30)]);
  }
}
// 行为：盒子顶面中心的顶点法线保持向上（平面内平滑不改），棱上的顶点被拉向两面的平均
const g = box.clone(); const r = smoothTerrainNormals(g, { radius: 0.3, blend: 1, hardLo: 0, hardHi: 0.01 });
assert.ok(r.smoothed > 0 && r.welded > 0, '同位置顶点被焊接并平滑');
const p = g.getAttribute('position'), n = g.getAttribute('normal');
let edge = 0;
for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - 0.25) < 1e-6 && Math.abs(Math.abs(p.getX(i)) - 0.5) < 1e-6 && n.getY(i) > 0.2 && n.getY(i) < 0.99) edge++;
assert.ok(edge > 0, '棱上法线被平滑（介于顶面与侧面之间）');
console.log('r58-normalsmooth ok', r);
