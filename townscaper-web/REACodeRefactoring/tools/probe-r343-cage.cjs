// r343 临时只读探针：定位
//  (A) terrace-final-bevel 的 maxErr 0.335 —— finalSegments 与顶面扇形端点为什么对不上
//  (B) soft-tops-collide 的「等高空中共角 xz 不一致」
// 只读，不写任何仓内状态。
const { register } = require('node:module');
const { pathToFileURL } = require('node:url');
const { dirname, join } = require('node:path');
const root = join(__dirname, '..');
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`
));

(async () => {
  const { World } = await import(pathToFileURL(join(root, 'src/core/world.js')).href);
  const { buildQuadGrid } = await import(pathToFileURL(join(root, 'src/core/grid.js')).href);
  const { decorateCells } = await import(pathToFileURL(join(root, 'src/core/spatial.js')).href);
  const { generateTerrain } = await import(pathToFileURL(join(root, 'src/terrain/generate.js')).href);
  const { buildTerrain } = await import(pathToFileURL(join(root, 'src/terrain/terrainmesh.js')).href);
  const { shapeTerrain } = await import(pathToFileURL(join(root, 'src/terrain/shape.js')).href);
  const { MeshWriter } = await import(pathToFileURL(join(root, 'src/core/meshwriter.js')).href);
  const { terraceEdges, finalSegments } = await import(pathToFileURL(join(root, 'src/core/terrace-edges.js')).href);
  const { softCorners } = await import(pathToFileURL(join(root, 'src/terrain/soft-tops.js')).href);

  const L = 0.5;
  const w = new World(decorateCells(buildQuadGrid({ radius: 14, hexSize: 1 })));
  generateTerrain(w, { seed: 7, softSlopes: true });

  // ---- (A) steps pass, soft off, hierarchical ----
  {
    const mode = 'hierarchical', soft = false;
    const shape = shapeTerrain(w, { mode });
    w.softTops = soft; w.terrainCollide = true;
    buildTerrain(new MeshWriter(), w, { L, shape });
    const top = new Map(); for (const t of w.terrainSurface.tops) { const k = t.cell * 64 + t.edge; if (!top.has(k)) top.set(k, []); top.get(k).push(t); }
    const sc = soft ? softCorners(w, { L }) : null;
    const E = terraceEdges(w);
    const fin = finalSegments(w, E.steps, { at: (p, s) => shape.at(p, s), L, soft: sc });
    let worst = [];
    for (const g of fin.segments) {
      const c = w.cells[g.s.cell]; if (w.river[c.id] || w.isSolid(c, w.ground(c) + 1)) continue;
      const arr = top.get(g.s.cell * 64 + g.s.edge); if (!arr) continue;
      let best = Infinity, bi = -1;
      arr.forEach((t, i) => { const d = Math.max(...[0,1,2].map(k => Math.abs(t.t[1][k] - g.a[k])), ...[0,1,2].map(k => Math.abs(t.t[2][k] - g.b[k]))); if (d < best) { best = d; bi = i; } });
      if (best > 1e-9) worst.push({ cell: c.id, edge: g.s.edge, level: g.s.level, other: g.s.otherLevel, gnd: w.ground(c), best: +best.toFixed(6), a: g.a.map(v=>+v.toFixed(4)), b: g.b.map(v=>+v.toFixed(4)), topA: arr[bi].t[1].map(v=>+v.toFixed(4)), nTop: arr.length });
    }
    worst.sort((x, y) => y.best - x.best);
    console.log('(A) mismatching segments:', worst.length, '/', fin.segments.length);
    console.log(JSON.stringify(worst.slice(0, 6), null, 1));
  }

  // ---- (B) soft-tops shared-corner xz ----
  {
    const shape = shapeTerrain(w, {});
    w.softTops = true; w.terrainCollide = true;
    buildTerrain(new MeshWriter(), w, { L, shape });
    const surf = w.terrainSurface;
    const top = new Map(); for (const t of surf.tops) { const k = t.cell * 64 + t.edge; if (!top.has(k)) top.set(k, []); top.get(k).push(t); }
    const sc = softCorners(w, { L });
    const hits = [];
    for (const c of w.cells) for (let i = 0; i < c.n; i++) {
      const oid = c.edgeNeighbors[i]; if (oid < 0 || oid < c.id) continue; const o = w.cells[oid];
      if (w.river[c.id] || w.river[oid]) continue;
      const full = (x) => { const g = w.ground(x), m = (1 << g) - 1; return w.solid[x.id] === m && w.rock[x.id] === m; };
      if (!full(c) || !full(o)) continue;
      const k = o.edgeNeighbors.indexOf(c.id), tc = top.get(c.id * 64 + i), to = top.get(oid * 64 + k); if (!tc || !to) continue;
      const ends = [[tc[0].t[1], to[0].t[2]], [tc[0].t[2], to[0].t[1]]];
      for (const [pc, po] of ends) {
        const lo = Math.min(pc[1], po[1]), hi = Math.max(pc[1], po[1]);
        if (hi - lo > 1e-9) continue;
        if (Math.abs(pc[0]-po[0]) < 1e-9 && Math.abs(pc[2]-po[2]) < 1e-9) continue;
        // which vertex? 找 xz 最近的原顶点
        let vid = -1, bd = Infinity;
        for (const p of c.pts) { const d = Math.hypot(p.x - pc[0], p.z - pc[2]); if (d < bd) { bd = d; vid = p.id; } }
        hits.push({
          c: c.id, o: oid, edge: i, g: w.ground(c), go: w.ground(o),
          pc: pc.map(v=>+v.toFixed(4)), po: po.map(v=>+v.toFixed(4)),
          dxz: +Math.hypot(pc[0]-po[0], pc[2]-po[2]).toFixed(6),
          softC: sc.has(c.id, vid), softO: sc.has(o.id, vid),
          yC: sc.y(c.id, vid), yO: sc.y(o.id, vid),
          sliceC: (sc.y(c.id, vid) ?? w.ground(c) * L) / L, sliceO: (sc.y(o.id, vid) ?? w.ground(o) * L) / L,
          atC: shape.at({ id: vid, x: 0, z: 0 }, (sc.y(c.id, vid) ?? w.ground(c) * L) / L).map(v=>+v.toFixed(4)),
          atO: shape.at({ id: vid, x: 0, z: 0 }, (sc.y(o.id, vid) ?? w.ground(o) * L) / L).map(v=>+v.toFixed(4)),
        });
      }
    }
    hits.sort((x, y) => y.dxz - x.dxz);
    console.log('(B) equal-height corner xz mismatches:', hits.length);
    console.log(JSON.stringify(hits.slice(0, 6), null, 1));
  }
})();
