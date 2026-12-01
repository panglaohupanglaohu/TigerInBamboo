/* r351 probe: terraceEdges overlay vs raw result — where the mismatch lives.
 * Read: raw counts, final/seamless counts, softTops flag, max |dx|/|dy|/|dz| for
 * (a) raw expectation shape.at(p,level) and (b) final snap shape.at(p,y/L).
 */
const { chromium } = require('playwright');
const EXE = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
(async () => {
  const b = await chromium.launch({
    executablePath: EXE,
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const out = [];
  try {
    await p.goto('http://localhost:8769/terraces.html');
    for (const grid of ['quad', 'mixed']) {
      if (grid === 'mixed') await p.click('#mixed');
      await p.waitForFunction((g) => window.terraceReview?.rea.gridKind === g, grid, { timeout: 60000 });
      await p.waitForFunction(
        () => terraceReview.rea.view.worldMesh.builtVersion === terraceReview.rea.world.version
      );
      const modes = {};
      for (const mode of ['steps', 'wire', 'shore']) {
        await p.selectOption('#edgepass', mode);
        modes[mode] = await p.evaluate((mode) => {
          const { world: w, view: v } = terraceReview.rea;
          const o = v.terraceEdges;
          o.refresh();
          const L = v.levelHeight;
          const soft = !!v.town.softTops;
          const softObj = soft ? o.soft : null; // overlay stores flag not obj; recompute below
          const arr = o.lines.geometry.attributes.position.array;
          const fin = o.final.segments;
          const seamless = o.final.seamless.length;
          const raw = o.result[mode];
          let maxRaw = 0, maxFin = 0, yOff = 0;
          const n = Math.min(fin.length, arr.length / 6);
          for (let i = 0; i < n; i++) {
            for (const [k, pnt] of [[0, fin[i].s.a], [1, fin[i].s.b]]) {
              const expY = fin[i][k === 0 ? 'a' : 'b'][1];
              const [ex, ez] = v.worldMesh.shape.at(pnt, expY / L);
              const bx = arr[i * 6 + k * 3], by = arr[i * 6 + k * 3 + 1], bz = arr[i * 6 + k * 3 + 2];
              maxFin = Math.max(maxFin, Math.abs(bx - ex), Math.abs(bz - ez), Math.abs(by - (expY + 0.025)));
              const [rx, rz] = v.worldMesh.shape.at(pnt, fin[i].s.level);
              maxRaw = Math.max(maxRaw, Math.abs(bx - rx), Math.abs(bz - rz));
              yOff = Math.max(yOff, Math.abs(by - 0.025 - fin[i].s.level * L));
            }
          }
          // does any drawn vertex use a soft corner height different from level*L?
          const softYs = new Set();
          for (const f of fin) softYs.add(+(f.a[1] - f.s.level * L).toFixed(5));
          return {
            mode,
            softTops: soft,
            L,
            rawSegments: raw.length,
            finSegments: fin.length,
            seamless,
            identityOk: fin.length + seamless === raw.length,
            drawnVerts: arr.length / 3,
            maxFinErr: +maxFin.toFixed(6),
            maxRawErr: +maxRaw.toFixed(6),
            maxYOffFromLevel: +yOff.toFixed(6),
            softYDy: [...softYs].slice(0, 8),
            levelSpan: [Math.min(...raw.map((s) => s.level)), Math.max(...raw.map((s) => s.level))],
          };
        }, mode);
      }
      out.push({ grid, modes });
    }
    console.log(JSON.stringify({ out, errors }, null, 2));
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
