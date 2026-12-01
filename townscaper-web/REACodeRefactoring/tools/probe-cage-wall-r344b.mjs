// r344 探针 v2：把 0.01557 拆成两项 —— ① 平面内（弦 vs 弯边）② 竖向（at() 层间 Catmull-Rom vs 墙的 edgeAt 线性）。
// 同时验证修法：cageWallPoint 改用 edgeAt 后是否与 cut() 的墙段重合。
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));

const { World } = await import('../src/core/world.js');
const { buildQuadGrid, buildMixedGrid } = await import('../src/core/grid.js');
const { decorateCells } = await import('../src/core/spatial.js');
const { generateTerrain } = await import('../src/terrain/generate.js');
const { buildTerrain } = await import('../src/terrain/terrainmesh.js');
const { shapeTerrain } = await import('../src/terrain/shape.js');
const { MeshWriter } = await import('../src/core/meshwriter.js');
const { terrainCollider } = await import('../src/terrain/terrain-collide.js');
const CG = await import('../src/terrain/cage-c09.js');

const L = 0.5;
const lerp = (a, b, t) => a + (b - a) * t;
const distSeg = (p, x, z, q) => { const dx = q[0] - p[0], dz = q[1] - p[1], l2 = dx * dx + dz * dz; const t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / l2)); return Math.hypot(x - (p[0] + dx * t), z - (p[1] + dz * t)); };
const GRIDS = { quad: () => buildQuadGrid({ radius: 14, hexSize: 1 }), mixed: () => buildMixedGrid({ radius: 22, hexSize: 0.62 }) };
const rep = {};
for (const kind of ['quad', 'mixed']) {
  const w = new World(decorateCells(GRIDS[kind]()));
  generateTerrain(w, { seed: 7 });
  const shape = shapeTerrain(w, {});
  w.terrainCollide = true;
  const m = new MeshWriter(); buildTerrain(m, w, { L, shape });
  const surf = w.terrainSurface, col = terrainCollider(w);
  let n = 0, wAt = 0, wEdge = 0, wPlanOnly = 0;
  const walls = surf.walls.filter((_, i) => i % 7 === 0).slice(0, 120);
  for (const wq of walls) {
    const c = w.cells[wq.cell], a = c.pts[wq.edge], b = c.pts[(wq.edge + 1) % c.n];
    for (const [u, v] of [[0.5, 0.5], [0.2, 0.3], [0.8, 0.9]]) {
      const s = wq.lv - 1 + v;
      const P = CG.cageWallPoint(shape, a, b, wq.lv, u, v, L);
      const seg = col.wallSegmentsAt(P[1], P[0], P[2], 0.5).find((x) => x.k === surf.walls.indexOf(wq));
      if (!seg) continue;
      n++;
      // ① 现状：at() 两端再在平面内取 u
      const [ax, az] = shape.at(a, s), [bx, bz] = shape.at(b, s);
      const dAt = distSeg(seg.p, lerp(ax, bx, u), lerp(az, bz, u), seg.q);
      // ② 只用 edgeAt（= 墙四角的位置），平面内仍按 u 直线取
      const e0 = shape.edgeAt(a.id, b.id, s, 0), e1 = shape.edgeAt(a.id, b.id, s, 1);
      const dEdge = distSeg(seg.p, lerp(e0[0], e1[0], u), lerp(e0[1], e1[1], u), seg.q);
      // ③ 只差「竖向」：在整数切面 lv-1 上比（s 为整数时 at() 与 edgeAt 应当逐位相同）
      const p0 = shape.at(a, wq.lv - 1), q0 = shape.edgeAt(a.id, b.id, wq.lv - 1, 0);
      const planOnly = Math.hypot(p0[0] - q0[0], p0[1] - q0[1]);
      wAt = Math.max(wAt, dAt); wEdge = Math.max(wEdge, dEdge); wPlanOnly = Math.max(wPlanOnly, planOnly);
    }
  }
  // 竖向项单独量：同一 (u) 上 at() 与 edgeAt 在小数 s 的差
  let wVert = 0;
  for (const wq of walls) {
    const c = w.cells[wq.cell], a = c.pts[wq.edge], b = c.pts[(wq.edge + 1) % c.n];
    for (const v of [0.15, 0.3, 0.5, 0.7, 0.85]) {
      const s = wq.lv - 1 + v;
      for (const [A, B] of [[a, b], [b, a]]) {
        const pa = shape.at(A, s), pe = shape.edgeAt(A.id, B.id, s, 0);
        wVert = Math.max(wVert, Math.hypot(pa[0] - pe[0], pa[1] - pe[1]));
      }
    }
  }
  rep[kind] = { samples: n, maxDevAt: +wAt.toExponential(3), maxDevEdge: +wEdge.toExponential(3), maxPlanChordVsEdgeAtIntSlice: +wPlanOnly.toExponential(3), maxVertAtVsEdgeAt: +wVert.toExponential(3) };
}
console.log(JSON.stringify(rep, null, 1));
