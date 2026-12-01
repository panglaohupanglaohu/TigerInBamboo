// r411 · next[6]「rec.walls.q 与绘制曲面不再同形」量具（只读，不改任何东西）
//
// 背景：terrainmesh 的**陡崖支路**每层发 4 个 quad（2 列 × 2 行，沿 shape.edgeAt 的 3 列弯边），
// 但记录的 `q` 只是「角列两点 × 上下两行」的弦包围 quad（r356 起另记 `rq = [r0, r1]` 两行三点折线）。
// 碰撞 cut() 与 terrace-profile 的面积账都吃 `q` ⇒ 面积账量的是弦，不是画出来的弯面。
//
// 本量具把两边都独立算出来：chord = 记录的 q；drawn = 用 rq 两行 + 按同一公式重建的中行（shape.edgeAt(lv-.5)）
// 拼 4 个 quad 的三角形面积和。输出逐条分布 + 总量偏差 + 弯出量（中列到角列弦的横向偏离）。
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
const L = 0.5;
const GRIDS = { quad: () => buildQuadGrid({ radius: 14, hexSize: 1 }), mixed: () => buildMixedGrid({ radius: 22, hexSize: 0.62 }) };

const a3 = (A, B, C) => {
  const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  return { a: Math.hypot(...n) / 2, ny: (n[1] || 0) / (Math.hypot(...n) || 1) };
};
const quadArea = (A, B, C, D) => a3(A, B, C).a + a3(A, C, D).a;
const pct = (arr, p) => { if (!arr.length) return 0; const s = [...arr].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))]; };

const out = {};
for (const kind of ['quad', 'mixed']) for (const seed of [7, 11]) {
  const w = new World(decorateCells(GRIDS[kind]()));
  generateTerrain(w, { seed, softSlopes: true });
  const shape = shapeTerrain(w, {});
  w.terrainCollide = true;
  const m = new MeshWriter();
  buildTerrain(m, w, { L, shape });
  const surf = w.terrainSurface;
  let chord = 0, drawn = 0, bend = [], rel = [];
  let cliff = 0, plain = 0, drawnLtChord = 0;
  for (const rec of surf.walls) {
    const [A, B, C, D] = rec.q;
    const ca = quadArea(A, B, C, D);
    chord += ca;
    if (!rec.rq) { plain++; drawn += ca; continue; }   // 软坡支路 / fill：q 就是画出去的那个 quad
    cliff++;
    const [r0, r1] = rec.rq;
    // 中行 = 与 terrainmesh 同一个公式（edgeAt(a,b, s=lv-0.5, t)）；不读 mesh 缓冲，走另一条代码路径
    const rm = [0, 0.5, 1].map((t) => {
      const c = w.cells[rec.cell], a = c.pts[rec.edge], b = c.pts[(rec.edge + 1) % c.n];
      const [x, z] = shape.edgeAt(a.id, b.id, rec.lv - 0.5, t);
      return [x, (rec.lv - 0.5) * L, z];
    });
    let da = 0;
    for (let cc = 0; cc < 2; cc++) {
      da += quadArea(r0[cc], r0[cc + 1], rm[cc + 1], rm[cc]);
      da += quadArea(rm[cc], rm[cc + 1], r1[cc + 1], r1[cc]);
    }
    drawn += da;
    if (da < ca - 1e-12) drawnLtChord++;
    if (ca > 1e-12) rel.push((da - ca) / ca);
    // 弯出量 = 中列中点到「q 四角双线性面」的距离（真弓形，不含笼在层间的倾斜）
    const bil = (t, s) => {
      const [A, B, C, D] = rec.q;
      const lo = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t];
      const hi = [D[0] + (C[0] - D[0]) * t, D[1] + (C[1] - D[1]) * t, D[2] + (C[2] - D[2]) * t];
      return [lo[0] + (hi[0] - lo[0]) * s, lo[1] + (hi[1] - lo[1]) * s, lo[2] + (hi[2] - lo[2]) * s];
    };
    // 中行中点的 s 位置：r0 = s0 行、r1 = s1 行，中行在 (lv-0.5)
    const p = rm[1], e = bil(0.5, 0.5);
    bend.push(Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2]));
  }
  out[kind + '-' + seed] = {
    walls: surf.walls.length, cliff, plain,
    chordArea: +chord.toFixed(3), drawnArea: +drawn.toFixed(3),
    bias: +(((drawn - chord) / chord) * 100).toFixed(3) + '%',
    relP50: +(pct(rel, 0.5) * 100).toFixed(3), relP90: +(pct(rel, 0.9) * 100).toFixed(3),
    relMax: +(pct(rel, 1) * 100).toFixed(3), drawnLtChord,
    bendP50: +pct(bend, 0.5).toFixed(4), bendP90: +pct(bend, 0.9).toFixed(4), bendMax: +pct(bend, 1).toFixed(4),
    edgeLenP50: +(function () { const e = []; for (const c of w.cells) for (let i = 0; i < c.n; i++) { const a = c.pts[i], b = c.pts[(i + 1) % c.n]; e.push(Math.hypot(a.x - b.x, a.z - b.z)); } return pct(e, 0.5); })().toFixed(3),
  };
}
console.log(JSON.stringify(out, null, 1));
