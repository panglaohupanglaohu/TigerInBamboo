// r410 探针：楼梯「高度场帧」与「绘制帧」是不是同一个坐标系。
// stairAt（battle-navigation）用**未变形**格多边形算 mx/mz/vx/vz/len；
// navlayer 画台阶用 ladderAnchors（吃 cage 形变 at()）。若两帧不同，则「脚高 = 画出来的面」无法成立。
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
const L = .5;

const rows = [];
for (const [kind, build, radius] of [['quad', buildQuadGrid, 8], ['mixed', buildMixedGrid, 9]]) {
  for (const seed of [1, 7, 19]) {
    const grid = build({ radius, seed }); decorateCells(grid);
    const w = new World(grid); generateTerrain(w, { seed });
    const shape = shapeTerrain(w), at = (p, s) => shape.at(p, s), nav = buildNav(w);
    let n = 0, shift = 0, widthDiff = 0, maxShift = 0, maxWidthDiff = 0, dirDot = 1, maxAng = 0;
    const worst = [];
    for (const s of nav.stairs) {
      const c = s.low, i = s.edge, h = nav.hgt[c.id];
      // —— 高度场帧（stairAt 原样复算）——
      const p = c.pts[i], q = c.pts[(i + 1) % c.n], ux = q.x - p.x, uz = q.z - p.z, len0 = Math.hypot(ux, uz);
      if (len0 < .2) continue;
      let vx0 = -uz / len0, vz0 = ux / len0; const mx0 = (p.x + q.x) / 2, mz0 = (p.z + q.z) / 2;
      if ((c.cx - mx0) * vx0 + (c.cz - mz0) * vz0 < 0) { vx0 = -vx0; vz0 = -vz0; }
      const width0 = Math.min(.36, len0 * .6);
      // —— 绘制帧（navlayer / ladderAnchors）——
      const an = ladderAnchors(s, h, { at, L }); if (!an) continue;
      const width1 = Math.min(.36, an.len * .6);
      n++;
      const d = Math.hypot(an.mx - mx0, an.mz - mz0);
      maxShift = Math.max(maxShift, d); if (d > .01) shift++;
      const dw = Math.abs(width1 - width0); maxWidthDiff = Math.max(maxWidthDiff, dw); if (dw > .005) widthDiff++;
      const dot = an.vx * vx0 + an.vz * vz0, ang = Math.acos(Math.max(-1, Math.min(1, dot))) * 180 / Math.PI;
      dirDot = Math.min(dirDot, dot); maxAng = Math.max(maxAng, ang);
      if (d > .01 || dw > .005) worst.push({ cell: c.id, edge: i, rise: s.rise || 1, dShift: +d.toFixed(4), wHF: +width0.toFixed(4), wDraw: +width1.toFixed(4), ang: +ang.toFixed(2) });
    }
    worst.sort((a, b) => b.dShift - a.dShift);
    rows.push({ kind, seed, stairs: n, anchorShiftOver1cm: shift, maxAnchorShift: +maxShift.toFixed(4), widthDiffOver5mm: widthDiff, maxWidthDiff: +maxWidthDiff.toFixed(4), maxAngleDeg: +maxAng.toFixed(2), top: worst.slice(0, 4) });
  }
}
for (const r of rows) console.log(JSON.stringify(r));
const tot = rows.reduce((a, r) => a + r.stairs, 0), bad = rows.reduce((a, r) => a + r.anchorShiftOver1cm, 0), wbad = rows.reduce((a, r) => a + r.widthDiffOver5mm, 0);
console.log(JSON.stringify({ totalStairs: tot, anchorShiftOver1cm: bad, widthDiffOver5mm: wbad }));
