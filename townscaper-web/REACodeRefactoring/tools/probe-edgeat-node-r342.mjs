// r342 只读诊断（node 版）：不对的边中点，到底落在「哪条边」的弦上。
import { World } from '../src/core/world.js';
import { buildMixedGrid } from '../src/core/grid.js';
import { generateTerrain } from '../src/terrain/generate.js';
import { shapeTerrain } from '../src/terrain/shape.js';

const grid = buildMixedGrid({ radius: 7, seed: 7 });
const world = new World(grid);
generateTerrain(world, { seed: 7, softSlopes: true, drainage: true });
const shape = shapeTerrain(world, { enabled: true });
const { A, B, E, cellEdge, off } = shape.edgeTable;

// 顶点 → 所属格
const vcell = new Map();
for (const c of grid.cells) for (const p of c.pts) { if (!vcell.has(p.id)) vcell.set(p.id, []); vcell.get(p.id).push(c); }

const rows = [];
for (let s = 2; s < shape.slices; s++) {
  for (let e = 0; e < E; e++) {
    const a = A[e], b = B[e];
    if (a === b) continue;
    const M = shape.edgeMid(a, b, s);
    if (!M) continue;
    const pA = shape.at({ id: a }, s), pB = shape.at({ id: b }, s);
    const dx = pB[0] - pA[0], dz = pB[1] - pA[1];
    const len2 = dx * dx + dz * dz;
    if (len2 < 1e-9) continue;
    const proj = ((M[0] - pA[0]) * dx + (M[1] - pA[1]) * dz) / len2;
    if (proj >= 0.35 && proj <= 0.65) continue;
    // 找到 M 真正靠近的边（四条：本格其余边 + 邻格边）
    const cs = [...new Set([...(vcell.get(a) || []), ...(vcell.get(b) || [])])];
    const cands = [];
    for (const c of cs) {
      for (let i = 0; i < c.n; i++) {
        const e2 = cellEdge[off[c.id] + i];
        if (e2 === e) continue;
        const a2 = A[e2], b2 = B[e2];
        const qA = shape.at({ id: a2 }, s), qB = shape.at({ id: b2 }, s);
        const mid = [(qA[0] + qB[0]) / 2, (qA[1] + qB[1]) / 2];
        cands.push({ e2, pair: [a2, b2], d: +Math.hypot(M[0] - mid[0], M[1] - mid[1]).toFixed(4), cell: c.id, i });
      }
    }
    cands.sort((x, y) => x.d - y.d);
    rows.push({ s, e, a, b, proj: +proj.toFixed(3), chord: +Math.sqrt(len2).toFixed(3), cells: cs.map(c => c.id), best: cands[0], cands: cands.slice(0, 3) });
  }
}
console.log('bad edges:', rows.length);
for (const r of rows.slice(0, 10)) console.log(JSON.stringify(r));
// 统计：最靠近的候选边与本边的关系（同格第 i+2 条？）
const rel = {};
for (const r of rows) { const k = `e2-e=${r.best.e2 - r.e} sameCell=${r.cells.includes(r.best.cell) ? (r.best.i - 0) : 'x'}`; rel[k] = (rel[k] || 0) + 1; }
console.log('relations:', JSON.stringify(rel));
