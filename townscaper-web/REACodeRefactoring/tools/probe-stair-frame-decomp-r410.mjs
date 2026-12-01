// r410 探针补：把「绘制帧 vs 逻辑帧」的锚点位移**分解**成沿墙（along）与法向（normal）两个分量。
// 沿墙分量只会让台阶横移（仍贴在墙脚里侧），法向分量才会决定「按逻辑帧画会不会埋进形变后的墙」。
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const { World } = await import('../src/core/world.js');
const { buildQuadGrid, buildMixedGrid } = await import('../src/core/grid.js');
const { decorateCells } = await import('../src/core/spatial.js');
const { generateTerrain } = await import('../src/terrain/generate.js');
const { shapeTerrain } = await import('../src/terrain/shape.js');
const { buildNav } = await import('../src/world/navgraph.js');
const { ladderAnchors } = await import('../src/core/ladder-profile.js');
const L = .5, rows = [];
for (const [kind, build, radius] of [['quad', buildQuadGrid, 8], ['mixed', buildMixedGrid, 9]]) {
  for (const seed of [1, 7, 19]) {
    const grid = build({ radius, seed }); decorateCells(grid);
    const w = new World(grid); generateTerrain(w, { seed });
    const shape = shapeTerrain(w), at = (p, s) => shape.at(p, s), nav = buildNav(w);
    let n = 0, maxAlong = 0, maxNormal = 0, normalOver1cm = 0, alongOverDepth = 0;
    for (const s of nav.stairs) {
      const c = s.low, i = s.edge, h = nav.hgt[c.id], p = c.pts[i], q = c.pts[(i + 1) % c.n];
      const ux = q.x - p.x, uz = q.z - p.z, len = Math.hypot(ux, uz); if (len < .2) continue;
      const an = ladderAnchors(s, h, { at, L }); if (!an) continue; n++;
      const dx = an.mx - (p.x + q.x) / 2, dz = an.mz - (p.z + q.z) / 2;
      const along = Math.abs(dx * ux / len + dz * uz / len);
      const normal = Math.abs(dx * an.vx + dz * an.vz);
      maxAlong = Math.max(maxAlong, along); maxNormal = Math.max(maxNormal, normal);
      if (normal > .01) normalOver1cm++;
      if (along > .11) alongOverDepth++;
    }
    rows.push({ kind, seed, stairs: n, maxAlong: +maxAlong.toFixed(4), maxNormal: +maxNormal.toFixed(4), normalOver1cm, alongOverDepth });
  }
}
for (const r of rows) console.log(JSON.stringify(r));
const t = rows.reduce((a, r) => ({ stairs: a.stairs + r.stairs, normalOver1cm: a.normalOver1cm + r.normalOver1cm, alongOverDepth: a.alongOverDepth + r.alongOverDepth }), { stairs: 0, normalOver1cm: 0, alongOverDepth: 0 });
console.log(JSON.stringify(t));
