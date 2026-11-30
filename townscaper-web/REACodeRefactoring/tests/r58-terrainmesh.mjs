// 第 58 批 c3：原版 REACode/src/terrainmesh.js → src/terrain/stepped-terrain.js（纯数据）+ src/world/stepped-terrain-mesh.js（three 包装）实跑对照
// （1447488323845509121 软坡 + 硬崖、无局部极小；1063115611289645057 坡面长草）。
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const O = await import('../../REACode/src/terrainmesh.js');
const { Town, decorateCells } = await import('../../REACode/src/town.js');
const { buildQuadGrid } = await import('../../REACode/src/quadgrid.js');
const W = await import('../src/world/stepped-terrain-mesh.js');
const D = await import('../src/terrain/stepped-terrain.js');
const { World } = await import('../src/core/world.js');
const { buildQuadGrid: buildR } = await import('../src/core/grid.js');

let n = 0;
const grid = buildQuadGrid({ radius: 8, seed: 5 });
decorateCells(grid);
const town = new Town(grid);
// 同心台地：中心 4 层、外圈逐层降，外缘留水；再挖一个 2 层深的豁口造硬崖
for (const c of grid.cells) {
  const r = Math.hypot(c.cx, c.cz);
  let h = r < 2 ? 4 : r < 3.4 ? 3 : r < 4.8 ? 2 : r < 6.5 ? 1 : 0;
  if (c.cx > 1.5 && Math.abs(c.cz) < 1.2 && h >= 3) h = 1;
  if (h) town.fill(c, h);
}
const arr = (g, k) => Array.from(g.getAttribute(k).array);
for (const softSlopes of [true, false]) {
  const a = W.buildTerrainMesh({ town, grid, softSlopes }), b = O.buildTerrainMesh({ town, grid, softSlopes });
  for (const k of ['position', 'color', 'aGlow', 'normal']) { assert.deepEqual(arr(a.geometry, k), arr(b.geometry, k), k); n++; }
  for (const k of ['triangles', 'faces', 'cliffs', 'slopes']) assert.equal(a.stats[k], b.stats[k], k);
  n++;
  for (let x = -6; x <= 6; x += 0.37) for (let z = -6; z <= 6; z += 0.41) assert.equal(a.surfaceAt(x, z), b.surfaceAt(x, z));
  n++;
  if (softSlopes) assert.ok(a.stats.slopes > 20 && a.stats.cliffs > 10, `软坡 ${a.stats.slopes} / 硬崖 ${a.stats.cliffs}`);
  else assert.equal(a.stats.slopes, 0);
  n++;
}
const soft = O.buildTerrainMesh({ town, grid }).stats, hard = O.buildTerrainMesh({ town, grid, softSlopes: false }).stats;
// 纯数据版默认色（自带 sRGB→线性）与 three 色一致
const dd = D.buildSteppedTerrain({ town, grid });
const ww = W.buildTerrainMesh({ town, grid });
const ca = arr(ww.geometry, 'color');
assert.ok(dd.color.every((v, i) => Math.abs(v - ca[i]) < 1e-6)); n++;
// 无裂缝：每个顶点只有一个高度（同一位置出现的 y 都来自 vertY）
const seen = new Map();
for (const c of grid.cells) if (town.top(c)) for (const p of c.pts) { const y = dd.vertY.get(p); assert.ok(y !== undefined); seen.set(p, y); }
assert.ok([...seen].every(([p, y]) => y <= Math.max(...grid.cells.filter((c) => c.pts.includes(p)).map((c) => town.top(c))) ), '角点最多抬到相邻最高格'); n++;
// R 的 World + topOf 也能直接用（地形岛只看岩石层）
const rg = buildR({ radius: 6, seed: 3 });
const world = new World(rg);
for (const c of rg.cells) { const r = Math.hypot(c.cx, c.cz); const h = r < 2 ? 3 : r < 3.5 ? 2 : r < 5 ? 1 : 0; if (h) world.fill(c, h, { rock: true }); }
const rw = D.buildSteppedTerrain({ topOf: (c) => world.ground(c), grid: rg });
assert.ok(rw.stats.faces > 0 && rw.stats.slopes > 0, `R World 上 ${rw.stats.faces} 面 / ${rw.stats.slopes} 坡`); n++;
assert.ok(rw.surfaceAt(0, 0) > 1.0); n++;
console.log(`r58-terrainmesh: ${n} 项断言通过（软坡开：${soft.triangles} 三角 坡 ${soft.slopes} 崖 ${soft.cliffs}；关：${hard.triangles} 三角 崖 ${hard.cliffs}）`);
