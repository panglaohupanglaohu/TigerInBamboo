// r343 只读量具：at() 是 Catmull-Rom（非层间直线），量「小数切面样本相对弦」的偏移，
// 用来把 cage-sample 的判据换成尺度无关的走廊上限。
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
  const { buildMixedGrid, buildQuadGrid } = await imp('src/core/grid.js');
  const { shapeTerrain } = await imp('src/terrain/shape.js');
  for (const [name, build] of [['mixed', buildMixedGrid], ['quad', buildQuadGrid]]) {
    const g = build({ radius: 4, hexSize: 1, mergeRate: 0.55, seed: 19 }), w = new World(g);
    for (const c of g.cells) if (Math.hypot(c.cx, c.cz) < 3.7) w.fill(c, Math.hypot(c.cx, c.cz) < 1.5 ? 6 : 2, { rock: true });
    const shape = shapeTerrain(w);
    const rows = [];
    let maxRatio = 0, maxProj = 0, maxChordDev = 0, n = 0;
    for (const p of g.verts) for (let l = 0; l + 1 < shape.slices; l++) {
      const a = shape.at(p, l), b = shape.at(p, l + 1);
      const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ref = Math.max(seg, 1e-9);
      for (const t of [.01, .125, .25, .5, .75, .875, .99]) {
        const q = shape.at(p, l + t);
        const dx = b[0] - a[0], dz = b[1] - a[1];
        const u = ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / (dx * dx + dz * dz || 1);
        const px = a[0] + dx * u, pz = a[1] + dz * u;
        const dev = Math.hypot(q[0] - px, q[1] - pz) / ref;
        const chordDev = Math.abs(u - t);
        maxRatio = Math.max(maxRatio, dev); maxProj = Math.max(maxProj, chordDev); n++;
        rows.push({ dev, u, t, seg, slice: l, vid: p.id });
      }
    }
    rows.sort((x, y) => y.dev - x.dev);
    console.log(name, 'samples', n, 'maxPerp/seg', maxRatio.toFixed(4), 'max|u-t|', maxProj.toFixed(4));
    console.log(' top5', JSON.stringify(rows.slice(0, 5).map(r => ({ dev: +r.dev.toFixed(4), u: +r.u.toFixed(3), t: r.t, seg: +r.seg.toFixed(3), slice: r.slice }))));
    // 整数切面处：左右极限与整点自身的一致性
    let maxJump = 0;
    for (const p of g.verts) for (let l = 1; l + 1 < shape.slices; l++) {
      const c0 = shape.at(p, l), lo = shape.at(p, l - 1e-6), hi = shape.at(p, l + 1e-6);
      maxJump = Math.max(maxJump, Math.hypot(lo[0] - c0[0], lo[1] - c0[1]), Math.hypot(hi[0] - c0[0], hi[1] - c0[1]));
    }
    console.log(name, 'integer-slice continuity jump', maxJump.toExponential(2));
  }
})();
