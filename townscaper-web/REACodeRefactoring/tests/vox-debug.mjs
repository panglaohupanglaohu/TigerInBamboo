// 体素编辑器调试覆盖层（1151152046055272449 "Having a look around"：暗格 alpha 0.19、亮面 #f2f2f2、环 = 画幅 29.7%）
import assert from 'node:assert/strict';
import { VOXHUD, iso, drawLattice, drawSurfaceWire, drawHUD, measureCanvas, VoxGrid, worldVoxEdges, voxGridFromWorld } from '../src/render/voxdebug.js';
import { buildQuadGrid } from '../src/core/grid.js';
import { decorateCells } from '../src/core/spatial.js';
import { World } from '../src/core/world.js';
import { generateTerrain } from '../src/terrain/generate.js';
assert.ok(Math.abs(88 + 0.19 * (255 - 88) - 120) < 0.5, 'alpha 0.19 由 +32 级反推');
assert.equal(VOXHUD.ringR, 0.297); assert.deepEqual(VOXHUD.cellBox, [22, 20]);
assert.deepEqual(iso(0, 1, 0, 10, 0, 0), [0, -10]);
// mock ctx：记录 moveTo / lineTo / arc
const mock = () => { const log = { moves: 0, arcs: [], fills: 0 }; return Object.assign(log, { save() {}, restore() {}, beginPath() {}, stroke() {}, closePath() {}, fill() { log.fills++; }, moveTo() { log.moves++; }, lineTo() {}, arc(x, y, r) { log.arcs.push(r); }, fillRect() { log.fills++; } }); };
const g = new VoxGrid(8, 8, 8); g.sphere(4, 3, 4, 3);
assert.ok(g.get(4, 3, 4) && !g.get(0, 7, 0) && g.get(-1, 0, 0) === 0);
const c1 = mock(); const nl = drawLattice(c1, g, 10, 200, 200); assert.equal(c1.moves, nl, '暗格每条屏幕线只描一次');
const c2 = mock(); const ns = drawSurfaceWire(c2, g, 10, 200, 200); assert.equal(c2.moves, ns);
const solidEdges = 12 * [...g.d].filter(Boolean).length; assert.ok(ns < solidEdges, '只画暴露面（不画内部棱）');
const c3 = mock(); const r = drawHUD(c3, 210, 210, 420, { x: 100, y: 100 }); assert.ok(Math.abs(r - 124.74) < 0.01 && c3.arcs[0] === r);
// measureCanvas：合成一张 420² 图，画一圈 r=125 白环 + 一块黄格
const W = 420, data = new Uint8ClampedArray(W * W * 4).fill(88);
for (let i = 3; i < data.length; i += 4) data[i] = 255;
for (let a = 0; a < 2000; a++) { const x = Math.round(210 + 125 * Math.cos(a / 318)), y = Math.round(210 + 125 * Math.sin(a / 318)); const i = (y * W + x) * 4; data[i] = data[i + 1] = data[i + 2] = 255; }
for (let y = 150; y < 170; y++) for (let x = 150; x < 172; x++) { const i = (y * W + x) * 4; data[i] = 232; data[i + 1] = 249; data[i + 2] = 90; }
const m = measureCanvas({ width: W, height: W, data });
assert.ok(Math.abs(m.ringRadius - 125) <= 1 && Math.abs(m.ringRatio - 0.297) < 0.005);
assert.equal(m.accentBlobs, 22 * 20);
// 共享 World：线段去重、亮线只在实心暴露面上
const grid = decorateCells(buildQuadGrid({ radius: 8, hexSize: 1 }));
const w = new World(grid); generateTerrain(w, { seed: 3 });
const e = worldVoxEdges(w);
const key = ([a, b]) => [a, b].map((p) => p.map((v) => v.toFixed(3)).join(',')).sort().join('|');
assert.equal(new Set(e.surface.map(key)).size, e.surface.length);
assert.equal(new Set(e.lattice.map(key)).size, e.lattice.length);
const maxY = Math.max(...grid.cells.map((c) => w.top(c))) * 0.5;
assert.ok(e.surface.every(([a, b]) => a[1] <= maxY + 1e-9 && b[1] <= maxY + 1e-9));
const sea = grid.cells.find((c) => w.top(c) === 0);
if (sea) assert.ok(e.lattice.some(([a]) => a[1] === 0), '海格的空壳在 y=0');
const v = voxGridFromWorld(w); let cnt = 0; for (const x of v.grid.d) cnt += x; assert.ok(cnt > 0);
const c4 = mock(); drawSurfaceWire(c4, v.grid, 6, 300, 300); assert.ok(c4.moves > 0);
console.log('PASS vox-debug', { lattice: e.lattice.length, surface: e.surface.length, ring: m.ringRadius });
