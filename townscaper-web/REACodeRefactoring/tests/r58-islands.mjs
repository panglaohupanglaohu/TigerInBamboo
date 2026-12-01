// 第 58 批 c1：原版 engine/islands.js（Bad North 岛场）→ R src/terrain/bn-island-field.js 全部导出逐位对照。
// 1579474420749725696「I'm back on the island generation」：高度场→台地量化→材质→可走→A*→几何。
import assert from 'node:assert/strict';
const REF = await import('../../REACode/engine/islands.js');
const R = await import('../src/terrain/bn-island-field.js');

for (const k of Object.keys(REF)) assert.ok(k in R, `原版导出 ${k} 在 R 中可用`);
assert.deepEqual(R.MATERIAL, REF.MATERIAL, '材质表一致');
for (const id of Object.values(REF.MATERIAL)) assert.deepEqual(R.materialColor(id), REF.materialColor(id), `材质 ${id} 颜色一致`);
const same = (a, b, n) => { assert.equal(a.length, b.length, n); for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) assert.fail(`${n} 第 ${i} 位不同`); };
for (const o of [{}, { size: 96, seed: 7, terraces: 7, roughness: 0.22, coast: 0.72 }, { size: 40, seed: 5, waterLevel: 0.2 }]) {
  const a = REF.buildIsland(o), b = R.buildIsland(o);
  for (const k of ['h', 'mat', 'slope', 'walkable']) same(b[k], a[k], `${k} ${JSON.stringify(o)}`);
  // A*：可走格的首尾两点
  const w = []; for (let j = 0; j < a.n; j++) for (let i = 0; i < a.n; i++) if (a.walkable[j * a.n + i]) w.push([i, j]);
  assert.ok(w.length > 10, '有可走格');
  const p0 = REF.findPath(a, w[0], w[w.length - 1]), p1 = R.findPath(b, w[0], w[w.length - 1]);
  assert.deepEqual(p1, p0, 'A* 路径一致');
  const g0 = REF.buildIslandGeometry(a), g1 = R.buildIslandGeometry(b);
  same(g1.pos, g0.pos, '几何顶点'); same(g1.col, g0.col, '几何颜色');
  assert.ok(g1.pos.length > 1000);
}
console.log('r58-islands ok');
