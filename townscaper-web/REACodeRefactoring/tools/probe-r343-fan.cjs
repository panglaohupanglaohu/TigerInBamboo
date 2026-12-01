// r343 分段验证：把「一条记录 = 一条边（t[1]=A, t[2]=B）」换成「该格该边的全部扇顶点集合」后，
// 两条红是否都消失。只读探针。
const { register } = require('node:module');
const { pathToFileURL } = require('node:url');
const { dirname, join } = require('node:path');
const root = join(__dirname, '..');
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`
));
const imp = (p) => import(pathToFileURL(join(root, p)).href);

(async () => {
  const { World } = await imp('src/core/world.js');
  const { buildQuadGrid, buildMixedGrid } = await imp('src/core/grid.js');
  const { decorateCells } = await imp('src/core/spatial.js');
  const { generateTerrain } = await imp('src/terrain/generate.js');
  const { buildTerrain } = await imp('src/terrain/terrainmesh.js');
  const { shapeTerrain } = await imp('src/terrain/shape.js');
  const { MeshWriter } = await imp('src/core/meshwriter.js');
  const { terraceEdges, finalSegments } = await imp('src/core/terrace-edges.js');
  const { softCorners } = await imp('src/terrain/soft-tops.js');
  const L = 0.5;

  for (const [kind, build] of [['quad', () => buildQuadGrid({ radius: 14, hexSize: 1 })], ['mixed', () => buildMixedGrid({ radius: 22, hexSize: 0.62 })]]) {
    const w = new World(decorateCells(build()));
    generateTerrain(w, { seed: 7, softSlopes: true });
    for (const mode of ['hierarchical', 'dumb', 'none']) for (const soft of [false, true]) {
      const shape = shapeTerrain(w, { mode });
      w.softTops = soft; w.terrainCollide = true;
      buildTerrain(new MeshWriter(), w, { L, shape });
      const verts = new Map();   // cell*64+edge → 所有扇顶点
      for (const t of w.terrainSurface.tops) { const k = t.cell * 64 + t.edge; if (!verts.has(k)) verts.set(k, []); const a = verts.get(k); for (const q of t.t) a.push(q); }
      const E = terraceEdges(w);
      const sc = soft ? softCorners(w, { L }) : null;
      const out = {};
      for (const pass of ['steps', 'shore']) {
        const fin = finalSegments(w, E[pass], { at: (p, s) => shape.at(p, s), L, soft: sc });
        let checked = 0, missed = 0, worst = 0, dupRecordEdges = 0, splitEdges = 0;
        const seen = new Set();
        for (const g of fin.segments) {
          const c = w.cells[g.s.cell]; if (w.river[c.id] || w.isSolid(c, w.ground(c) + 1)) continue;
          const k = g.s.cell * 64 + g.s.edge, arr = verts.get(k); if (!arr) { missed++; continue; }
          const hit = (p) => arr.some((q) => Math.abs(q[0] - p[0]) < 1e-9 && Math.abs(q[1] - p[1]) < 1e-9 && Math.abs(q[2] - p[2]) < 1e-9);
          for (const p of [g.a, g.b]) if (!hit(p)) { missed++; let d = Infinity; for (const q of arr) d = Math.min(d, Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2])); worst = Math.max(worst, d); }
          const cnt = w.terrainSurface.tops.filter((t) => t.cell === g.s.cell && t.edge === g.s.edge).length;
          if (cnt > 1) splitEdges++; if (!seen.has(k)) { seen.add(k); if (cnt > 1) dupRecordEdges++; }
          checked++;
        }
        out[pass] = { segs: fin.segments.length, checked, missed, worst: +worst.toFixed(6), splitEdges };
      }
      console.log(kind, mode, soft ? 'soft' : 'plain', JSON.stringify(out));
    }
  }
})();
