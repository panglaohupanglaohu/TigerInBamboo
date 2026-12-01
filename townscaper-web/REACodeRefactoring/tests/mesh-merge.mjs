// 自己写的 mesh merger（1401145625572425728 "I wrote a mesh merger to do my own batching... tripling the rendering speed"）
import assert from 'node:assert/strict';
import { mergeGeometries, expandTriangles, moduleArrays, townLayout, worldModules, wireSegments, MEASURED } from '../src/core/meshmerge.js';
import { buildQuadGrid } from '../src/core/grid.js';
import { decorateCells } from '../src/core/spatial.js';
import { World } from '../src/core/world.js';
import { generateTerrain } from '../src/terrain/generate.js';
assert.equal(MEASURED.claimedSpeedup, 3);
// 两个相邻模块：焊接后顶点少于拼接，但三角形数与顺序完全一致（零像素差的几何前提）
const list = townLayout(3, 2).map(({ x, z }) => moduleArrays({ at: [x, 0, z] }));
const raw = mergeGeometries(list, { weld: false }), welded = mergeGeometries(list);
assert.equal(raw.stats.vertsOut, raw.stats.vertsIn);
assert.ok(welded.stats.vertsOut < raw.stats.vertsOut, '焊接应减少顶点');
assert.equal(welded.stats.drawsAfter, 1); assert.equal(welded.stats.drawsBefore, list.length);
assert.deepEqual(expandTriangles(welded), expandTriangles(raw), '三角形顺序 = 输入顺序');
// 规则 ①：屋脊两侧法线不同，同位置也不得焊成一个点
const one = mergeGeometries([moduleArrays()]);
const key = (g, i) => [0, 1, 2].map((k) => g.position[i * 3 + k].toFixed(4)).join(',');
const groups = new Map();
for (let i = 0; i < one.position.length / 3; i++) { const k = key(one, i); groups.set(k, (groups.get(k) || 0) + 1); }
assert.ok([...groups.values()].some((n) => n > 1), '硬边位置应保留多份顶点');
// 规则 ②：1e-7 级浮点差也能焊上
const a = moduleArrays(), b = moduleArrays(); b.position = b.position.map((v) => v + 1e-7);
assert.equal(mergeGeometries([a, b]).stats.vertsOut, mergeGeometries([a]).stats.vertsOut);
// 共享 World：一格一层一个模块，上下层共墙边可焊
const grid = decorateCells(buildQuadGrid({ radius: 10, hexSize: 1 }));
const w = new World(grid); generateTerrain(w, { seed: 3 });
let n = 0; for (const c of grid.cells) { const t = w.top(c); if (t >= 1 && t <= 2 && c.id % 5 === 0 && n < 20) { w.setSolid(c, t + 1, true); w.setSolid(c, t + 2, true); n++; } }
const mods = worldModules(w);
assert.equal(mods.length, n * 2, '每个建筑体素一个模块');
const m = mergeGeometries(mods), r = mergeGeometries(mods, { weld: false });
assert.ok(m.stats.welded > 0 && m.stats.vertsOut < r.stats.vertsOut);
assert.deepEqual(expandTriangles(m), expandTriangles(r));
// 外露面朝外：侧面法线与（面心 - 格心）同向
for (const g of mods.slice(0, 5)) for (let i = 0; i < g.normal.length / 3; i++) if (g.normal[i * 3 + 1] === 0) {
  const c = grid.cells[g.cell]; const d = (g.position[i * 3] - c.cx) * g.normal[i * 3] + (g.position[i * 3 + 2] - c.cz) * g.normal[i * 3 + 2];
  assert.ok(d > -1e-6, '侧面法线朝外');
}
assert.ok(wireSegments(m).length % 6 === 0 && wireSegments(m).length > 0);
console.log('PASS mesh-merge', { modules: mods.length, vertsIn: m.stats.vertsIn, vertsOut: m.stats.vertsOut, weldRatio: m.stats.weldRatio });
