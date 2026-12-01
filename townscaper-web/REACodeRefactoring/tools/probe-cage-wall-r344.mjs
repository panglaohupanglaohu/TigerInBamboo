// r344 探针：`c09-terrain-d` 的 0.01557 到底是「判据错」还是「几何差」。
// 对每条被抽到的墙：把 cageWallPoint 的弦位置 与 shape.edgeAt（terrainmesh 真正画的那条）逐点比，
// 并标出该边在整数切面上是否有 edgeMid（=弯边）。只读，不改任何 src。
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
const GRIDS = { quad: () => buildQuadGrid({ radius: 14, hexSize: 1 }), mixed: () => buildMixedGrid({ radius: 22, hexSize: 0.62 }) };
const rep = {};
for (const kind of ['quad', 'mixed']) {
  const w = new World(decorateCells(GRIDS[kind]()));
  generateTerrain(w, { seed: 7 });
  const shape = shapeTerrain(w, {});
  w.terrainCollide = true;
  const m = new MeshWriter(); buildTerrain(m, w, { L, shape });
  const surf = w.terrainSurface;
  const col = terrainCollider(w);
  let nWall = 0, nBent = 0, worstChord = 0, worstCurve = 0, worstBentChord = 0;
  const hist = { bent: { n: 0, d: 0 }, straight: { n: 0, d: 0 } };
  const walls = surf.walls.filter((_, i) => i % 7 === 0).slice(0, 120);
  for (const wq of walls) {
    const c = w.cells[wq.cell], a = c.pts[wq.edge], b = c.pts[(wq.edge + 1) % c.n];
    for (const [u, v] of [[0.5, 0.5], [0.2, 0.3], [0.8, 0.9]]) {
      const s = wq.lv - 1 + v;
      const chord = CG.cageWallPoint(shape, a, b, wq.lv, u, v, L);
      const curve = shape.edgeAt(a.id, b.id, s, u);
      const seg = col.wallSegmentsAt(chord[1], chord[0], chord[2], 0.5).find((x) => x.k === surf.walls.indexOf(wq));
      if (!seg) continue;
      nWall++;
      const dx = seg.q[0] - seg.p[0], dz = seg.q[1] - seg.p[1], l2 = dx * dx + dz * dz;
      const t = Math.max(0, Math.min(1, ((chord[0] - seg.p[0]) * dx + (chord[2] - seg.p[1]) * dz) / l2));
      const dChord = Math.hypot(chord[0] - (seg.p[0] + dx * t), chord[2] - (seg.p[1] + dz * t));
      const t2 = Math.max(0, Math.min(1, ((curve[0] - seg.p[0]) * dx + (curve[2] - seg.p[1]) * dz) / l2));
      const dCurve = Math.hypot(curve[0] - (seg.p[0] + dx * t2), curve[2] - (seg.p[1] + dz * t2));
      const bent = !!shape.edgeMid(a.id, b.id, wq.lv - 1) || !!shape.edgeMid(a.id, b.id, wq.lv);
      if (bent) nBent++;
      hist[bent ? 'bent' : 'straight'].n++;
      hist[bent ? 'bent' : 'straight'].d = Math.max(hist[bent ? 'bent' : 'straight'].d, dChord);
      worstChord = Math.max(worstChord, dChord); worstCurve = Math.max(worstCurve, dCurve);
      if (bent) worstBentChord = Math.max(worstBentChord, dChord);
    }
  }
  rep[kind] = { samples: nWall, bentSamples: nBent, worstChord: +worstChord.toExponential(3), worstBentChord: +worstBentChord.toExponential(3), worstCurve: +worstCurve.toExponential(3), hist: { bent: { n: hist.bent.n, d: +hist.bent.d.toExponential(3) }, straight: { n: hist.straight.n, d: +hist.straight.d.toExponential(3) } } };
}
console.log(JSON.stringify(rep, null, 1));
