// r342 只读诊断 4：换档（guardCells / maxShift / contourAreaFloor / interior）看「中点跑到弦外」是否随某一步消失。
import { World } from '../src/core/world.js';
import { buildMixedGrid } from '../src/core/grid.js';
import { generateTerrain } from '../src/terrain/generate.js';
import { shapeTerrain } from '../src/terrain/shape.js';

const grid = buildMixedGrid({ radius: 7, seed: 7 });
const world = new World(grid);
generateTerrain(world, { seed: 7, softSlopes: true, drainage: true });

function measure(opts) {
  const shape = shapeTerrain(world, opts);
  const { A, B, E } = shape.edgeTable;
  let curved = 0, bad = 0, worst = 0;
  for (let s = 2; s < shape.slices; s++) {
    for (let e = 0; e < E; e++) {
      const a = A[e], b = B[e];
      const M = shape.edgeMid(a, b, s); if (!M) continue;
      curved++;
      const pA = shape.at({ id: a }, s), pB = shape.at({ id: b }, s);
      const dx = pB[0] - pA[0], dz = pB[1] - pA[1], l2 = dx * dx + dz * dz;
      if (l2 < 1e-9) continue;
      const proj = ((M[0] - pA[0]) * dx + (M[1] - pA[1]) * dz) / l2;
      if (proj < 0.35 || proj > 0.65) { bad++; worst = Math.max(worst, Math.abs(proj - 0.5)); }
    }
  }
  return { opts: JSON.stringify(opts), curved, bad, worstProjDev: +worst.toFixed(3), guard: shape.guard, floor: shape.contourFloor };
}
for (const opts of [
  { enabled: true },
  { enabled: true, guardCells: false },
  { enabled: true, guardCells: false, contourAreaFloor: 0 },
  { enabled: true, guardCells: false, contourAreaFloor: 0, taper: 0, wobble: 0, twist: 0, footBulge: 0 },
  { enabled: true, contourAreaFloor: 0, taper: 0, wobble: 0, twist: 0, footBulge: 0 },
  { enabled: true, maxShift: 5 },
  { enabled: true, contourAreaFloor: 0 },
  { enabled: true, interior: 0 },
  { enabled: true, interiorPasses: 0 },
  { enabled: true, taper: 0, wobble: 0, twist: 0, footBulge: 0 },
]) {const m=measure(opts);delete m.guard;delete m.floor;console.log(JSON.stringify(m))}
