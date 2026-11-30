// 第 58 批 c1：原版 engine/relax.js → R src/core/cell-area-relax.js（平面网格防"蘑菇化"）。
// 1769641473895432220「all module-containing cells try to achieve their desired shape and size」。
import assert from 'node:assert/strict';
import { classicWorld, testWorld } from './r58-c1-helpers.mjs';
import { relaxCellAreas as REF } from '../../REACode/engine/relax.js';
import { relaxCellAreas } from '../src/core/cell-area-relax.js';
import { generateMesaClassic } from '../src/terrain/mesa-classic.js';

const area = (pts) => { let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p.x * q.z - q.x * p.z; } return Math.abs(a) / 2; };
const O = { radius: 19, hexSize: 0.46, jitter: 0.2 };
const A = classicWorld(O), B = classicWorld(O);
generateMesaClassic(A.world, O); generateMesaClassic(B.world, O);
const before = A.grid.cells.map((c) => area(c.pts));
for (const opts of [{ passes: 3, strength: 0.18 }, { passes: 2, strength: 0.3, shrinkPerLevel: 0.1, maxStep: 0.05, minHeight: 3 }]) {
  const ra = REF(A.grid, (c) => A.world.top(c), opts), rb = relaxCellAreas(B.grid, (c) => B.world.top(c), opts);
  assert.deepEqual(rb, ra, '移动统计一致');
  for (let i = 0; i < A.grid.cells.length; i++) {
    const ca = A.grid.cells[i], cb = B.grid.cells[i];
    for (let k = 0; k < ca.pts.length; k++) assert.ok(ca.pts[k].x === cb.pts[k].x && ca.pts[k].z === cb.pts[k].z, '顶点逐位一致');
    assert.equal(cb.cx, ca.cx); assert.equal(cb.maxZ, ca.maxZ);
  }
}
// 行为：高柱格面积变小，矮格基本不动（"Note the cells on the top left contracting"）
let tall = 0, tallShrink = 0;
A.grid.cells.forEach((c, i) => { if (A.world.top(c) >= 6) { tall++; if (area(c.pts) < before[i]) tallShrink++; } });
assert.ok(tall > 5 && tallShrink / tall > 0.6, `高柱大多收缩 ${tallShrink}/${tall}`);
// R 自己的四边形网格（共享顶点对象）上同样可用
const w = testWorld(); const r = relaxCellAreas(w.grid, (c) => w.top(c) + 2, { passes: 2 });
assert.ok(r.moved > 0, 'R 网格上也能跑');
console.log('r58-relax ok', r);
