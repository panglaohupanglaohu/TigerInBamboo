// r342 只读诊断 3：把 M 反解成「哪四个顶点、什么权重」的组合。
import { World } from '../src/core/world.js';
import { buildMixedGrid } from '../src/core/grid.js';
import { generateTerrain } from '../src/terrain/generate.js';
import { shapeTerrain } from '../src/terrain/shape.js';

const grid = buildMixedGrid({ radius: 7, seed: 7 });
const world = new World(grid);
generateTerrain(world, { seed: 7, softSlopes: true, drainage: true });
const shape = shapeTerrain(world, { enabled: true, taper: 0, wobble: 0, twist: 0, footBulge: 0, guardCells: false, contourAreaFloor: 0 });
const { A, B, E } = shape.edgeTable;

// 自建邻接（与 shape.js 同一算法）
const nb = new Map();
for (const c of grid.cells) for (let i = 0; i < c.n; i++) {
  const a = c.pts[i].id, b = c.pts[(i + 1) % c.n].id;
  if (!nb.has(a)) nb.set(a, new Set()); if (!nb.has(b)) nb.set(b, new Set());
  nb.get(a).add(b); nb.get(b).add(a);
}
const J = (id, s) => shape.at({ id }, s);

const rows = [];
for (let s = 2; s < shape.slices && rows.length < 5; s++) {
  for (let e = 0; e < E && rows.length < 5; e++) {
    const a = A[e], b = B[e];
    const M = shape.edgeMid(a, b, s);
    if (!M) continue;
    const pA = J(a, s), pB = J(b, s);
    const dx = pB[0] - pA[0], dz = pB[1] - pA[1], len2 = dx * dx + dz * dz;
    if (len2 < 1e-9) continue;
    const proj = ((M[0] - pA[0]) * dx + (M[1] - pA[1]) * dz) / len2;
    if (proj >= 0.35 && proj <= 0.65) continue;
    const cands = [];
    for (const u of nb.get(a) || []) for (const w of nb.get(b) || []) {
      const Ju = J(u, s), Jw = J(w, s);
      const combos = {
        '23a23b_u_w': [0, 1].map(k => (Ju[k] + 23 * pA[k] + 23 * pB[k] + Jw[k]) / 48),
        '23u23w_a_b': [0, 1].map(k => (pA[k] + 23 * Ju[k] + 23 * Jw[k] + pB[k]) / 48),
        'u_23w_23b_a': [0, 1].map(k => (pA[k] + 23 * Ju[k] + 23 * pB[k] + Jw[k]) / 48),
        'u_23a_23w_b': [0, 1].map(k => (Ju[k] + 23 * pA[k] + 23 * Jw[k] + pB[k]) / 48),
      };
      for (const [name, C] of Object.entries(combos)) {
        const d = Math.hypot(M[0] - C[0], M[1] - C[1]);
        cands.push({ name, u, w, d: +d.toFixed(6) });
      }
    }
    cands.sort((x, y) => x.d - y.d);
    rows.push({ s, e, a, b, proj: +proj.toFixed(3), best: cands[0], top: cands.slice(0, 3), nbrA: [...(nb.get(a) || [])], nbrB: [...(nb.get(b) || [])] });
  }
}
for (const r of rows) console.log(JSON.stringify(r));
// 判定：主要命中哪种组合
const tally = {};
for (const r of rows) tally[r.best.name] = (tally[r.best.name] || 0) + 1;
console.log('tally:', JSON.stringify(tally));
