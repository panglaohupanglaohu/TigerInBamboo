// 模块件数普查（1189109278361165825 "378 ... enough modules to cover all possible cases"；1279107097108635649 "545 of them"）
import assert from 'node:assert/strict';
import { RING, EDGE, N, E, S, W, D4, transformMask, canonMask, maskOrbits, census, maskLabel, sampleTowns, censusWorld, MEASURED } from '../src/build/module-census.js';
import { buildQuadGrid } from '../src/core/grid.js';
import { decorateCells } from '../src/core/spatial.js';
import { World } from '../src/core/world.js';
assert.equal(MEASURED.modules, 378); assert.equal(MEASURED.pieces, 545);
// RING 偶数下标是斜角、EDGE 是 4 邻
for (const b of EDGE) assert.equal(Math.abs(RING[b][0]) + Math.abs(RING[b][1]), 1);
assert.equal(D4.length, 8);
const o = maskOrbits(); assert.equal(o.total, 51, '256 种掩码在 D4 下 51 类');
assert.equal([...o.orbits.values()].reduce((a, b) => a + b, 0), 256);
for (let m = 0; m < 256; m++) for (const f of D4) assert.equal(canonMask(transformMask(m, f)), canonMask(m));
assert.equal(maskLabel(0), '独格'); assert.equal(maskLabel(N), '尽头'); assert.equal(maskLabel(N | S), '直通 N-S');
assert.equal(maskLabel(E | W), '直通 E-W'); assert.equal(maskLabel(N | E), '拐角'); assert.equal(maskLabel(N | E | S), 'T 字'); assert.equal(maskLabel(N | E | S | W), '四通');
const T = sampleTowns();
const sq = census(T['2×2']); assert.equal(sq.pieces, 4); assert.equal(sq.pieceCases, 1); assert.equal(sq.hist[0].label, '拐角', '2×2 每格都是拐角（第一版错标成尽头）');
assert.equal(census(T['单格']).hist[0].label, '独格');
const bar = census(T['长条 1×5']); assert.equal(bar.pieceCases, 2);
const lake = census(T['5×5 带湖']); assert.equal(lake.clusters, 1); assert.equal(lake.pieces, 24);
// 规则 ③：换一座城，类数应变化（可证伪）
assert.notEqual(census(T['L 形']).pieceCases, census(T['5×5 带湖']).pieceCases);
// 共享 World：手工搭一个 2×2 建筑块 → 全部"拐角"
const grid = decorateCells(buildQuadGrid({ radius: 6, hexSize: 1 }));
const w = new World(grid);
const c0 = grid.cells.find((c) => c.n === 4 && c.edgeNeighbors.every((j) => j >= 0 && grid.cells[j].n === 4));
const a = c0.edgeNeighbors[0], b = c0.edgeNeighbors[1];
const common = grid.cells[a].edgeNeighbors.find((j) => j >= 0 && j !== c0.id && grid.cells[b].edgeNeighbors.includes(j));
assert.ok(common >= 0, '找到 2×2');
for (const id of [c0.id, a, b, common]) w.setSolid(grid.cells[id], 1, true);
const r = censusWorld(w);
assert.equal(r.pieces, 4); assert.equal(r.clusters, 1);
assert.equal(r.hist.length, 1); assert.equal(r.hist[0].label, '拐角');
assert.equal(r.fourNbrOrbits, 6);
console.log('PASS module-census', { orbits: o.total, world: { pieces: r.pieces, cases: r.pieceCases } });
