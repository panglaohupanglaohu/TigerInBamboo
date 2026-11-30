// 不规则四边形格上的 surface nets（1163836000688365571 "marching cubes over a squircle grid"）
import assert from 'node:assert/strict';
import { MEASURED, lcg, makeLattice, islandField, surfaceNets, fanTriangles, faceNormal, shadeColor, makeCam, worldLattice, worldSurfaceNets } from '../src/core/quadmc.js';
import { buildQuadGrid } from '../src/core/grid.js';
import { decorateCells } from '../src/core/spatial.js';
import { World } from '../src/core/world.js';
assert.equal(MEASURED.vertexPerCell, 1); assert.equal(MEASURED.shadeSteps, 4);
const r = lcg(5); const a = r(), b = r(); assert.ok(a >= 0 && a < 1 && a !== b);
const lat = makeLattice({ n: 11, h: 6 });
assert.deepEqual(lat.pos(0, 0, 0), [0, 0, 0], '边界不抖');
const p = lat.pos(5, 5, 2); assert.ok(Math.abs(p[0] - 5) <= MEASURED.jitter && p[2] === 2, '只抖水平');
const sn = surfaceNets(lat, (x, y, z) => islandField(x, y, z, lat));
assert.ok(sn.verts.length > 50 && sn.polys.length > 50);
assert.ok(sn.polys.every((q) => q.length === 4 && q.every((i) => i >= 0 && i < sn.verts.length)));
// 顶点在格心附近（surface nets 口径）：每个顶点都落在某格的包围盒里
for (const v of sn.verts) assert.ok(v[0] >= -0.3 && v[0] <= 11.3 && v[2] >= 0 && v[2] <= 6);
const tris = fanTriangles(sn.polys); assert.equal(tris.length, sn.polys.length * 2);
// 法线分档：最多 shadeSteps+1 种颜色
const shades = new Set(tris.map((t) => shadeColor([222, 42, 38], faceNormal(...t.map((i) => sn.verts[i]))).join(',')));
assert.ok(shades.size >= 2 && shades.size <= MEASURED.shadeSteps + 1);
assert.equal(makeCam({ cx: 0, cy: 0 }).p(0, 0, 1)[1], -18);
// 共享 World：单柱 3 层 → 网格封闭在柱子周围，顶点高度 ≤ 3 层
const grid = decorateCells(buildQuadGrid({ radius: 5, hexSize: 1 }));
const w = new World(grid);
const c = grid.cells[Math.floor(grid.cells.length / 2)];
const block = [c.id, ...c.edgeNeighbors.filter((j) => j >= 0)];
for (const id of block) for (let lv = 1; lv <= 3; lv++) w.setSolid(grid.cells[id], lv, true);
const { verts, tris: t2 } = worldSurfaceNets(w, { step: 0.25 });
assert.ok(verts.length > 0 && t2.length > 0);
const ys = verts.map((v) => v[1]); assert.ok(Math.max(...ys) <= 3 * 0.5 + 1e-9 && Math.max(...ys) >= 2 * 0.5 && Math.min(...ys) >= 0, '顶在第 3 层、底在 0');
const xs = verts.filter((v) => v[1] > 0.1);
for (const v of verts) assert.ok(Math.hypot(v[0] - c.cx, v[2] - c.cz) < 3, '面贴着体块，海面没有假地板');
assert.equal(worldLattice(w).lat.h, 4);
console.log('PASS quad-mc', { verts: sn.verts.length, quads: sn.polys.length, worldVerts: verts.length, shades: shades.size });
