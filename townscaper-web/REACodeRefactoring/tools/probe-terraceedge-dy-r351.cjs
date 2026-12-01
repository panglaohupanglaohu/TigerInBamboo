/* r351 probe 2: why does a drawn corner height sit 1.25 levels off its segment level? */
const { chromium } = require('playwright');
const EXE = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
(async () => {
  const b = await chromium.launch({
    executablePath: EXE,
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  await p.goto('http://localhost:8769/terraces.html');
  await p.waitForFunction(() => window.terraceReview?.rea.gridKind === 'quad', null, { timeout: 60000 });
  await p.waitForFunction(
    () => terraceReview.rea.view.worldMesh.builtVersion === terraceReview.rea.world.version
  );
  await p.selectOption('#edgepass', 'steps');
  const out = await p.evaluate(async () => {
    const { world: w, view: v } = terraceReview.rea;
    const town = v.town;
    const o = v.terraceEdges;
    o.refresh();
    const L = v.levelHeight;
    const { softCorners } = await import('/src/terrain/soft-tops.js');
    const sc = softCorners(town, { L });
    const cells = w.cells;
    const rows = [];
    for (const s of o.result.steps) {
      const c = cells[s.cell];
      const ya = sc.y(s.cell, s.a.id) ?? s.level * L;
      const yb = sc.y(s.cell, s.b.id) ?? s.level * L;
      const dy = Math.max(Math.abs(ya - s.level * L), Math.abs(yb - s.level * L));
      if (dy > L * 0.26) {
        const nb = c.edgeNeighbors[s.edge];
        const around = w.grid.vertexCells.get(s.a.id) || [];
        rows.push({
          cell: s.cell,
          edge: s.edge,
          level: s.level,
          otherLevel: s.otherLevel,
          groundCell: w.ground(c),
          dy: +dy.toFixed(4),
          ya: +ya.toFixed(4),
          yb: +yb.toFixed(4),
          nb,
          nbGround: nb >= 0 ? w.ground(cells[nb]) : null,
          vA: s.a.id,
          vB: s.b.id,
          aroundA: around.map((id) => w.ground(cells[id])),
          aroundB: (w.grid.vertexCells.get(s.b.id) || []).map((id) => w.ground(cells[id])),
          scA: sc.y(s.cell, s.a.id),
          scB: sc.y(s.cell, s.b.id),
        });
      }
    }
    return { L, softTops: !!town.softTops, count: rows.length, sample: rows.slice(0, 8), maxDy: Math.max(0, ...rows.map((r) => r.dy)) };
  });
  console.log(JSON.stringify(out, null, 2));
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
