// r345 探针：cage-deform quad 红的读数（不改 src，只读页面量具 + 现场补算）
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  for (const grid of ['quad', 'mixed']) {
    await page.goto('http://127.0.0.1:8769/cage.html', { timeout: 90000 });
    if (grid === 'quad') await page.selectOption('#grid', 'quad');
    await page.waitForFunction((g) => window.cageReview?.api.gridKind === g, grid, { polling: 200, timeout: 120000 });
    await page.check('#probe');
    await page.waitForFunction(() => !!window.cageProbe, null, { polling: 100, timeout: 60000 });
    const st = await page.evaluate(() => {
      const p = window.cageProbe;
      // 现场补算：该高度 surf.walls 里属于这一格的所有墙（含 fill / 软坡），以及推出点附近最近的墙
      const r = window.cageReview.api, world = r.world, view = r.view;
      const col = world.terrainSurface;
      const near = col.walls.filter((w) => w.cell === p.cell).map((w) => ({
        edge: w.edge, lv: w.lv, fill: !!w.fill,
        y0: +Math.min(w.q[0][1], w.q[1][1]).toFixed(3), y1: +Math.max(w.q[2][1], w.q[3][1]).toFixed(3),
        out: w.out.map((v) => +v.toFixed(3)),
      }));
      const c = r.cell ?? window.cageReview.cell;
      const ground = world.ground(c);
      const rockAt = [];
      for (let lv = 1; lv <= ground + 2; lv++) rockAt.push(world.isRock(c, lv) ? 1 : 0);
      return {
        cell: p.cell, level: p.level, y: p.y, walls: p.walls, samples: p.samples, maxDev: p.maxDev,
        sliceVerts: p.sliceVerts, bent: p.bent, probe: p.probe,
        ground, n: c.n, rockAt, wallsOfCell: near,
        neighbours: c.edgeNeighbors.map((id) => (id >= 0 ? { id, ground: world.ground(world.cells[id]), isRockSame: world.isRock(world.cells[id], p.level) } : null)),
      };
    });
    console.log('==== ' + grid + ' ====');
    console.log(JSON.stringify(st, null, 1).slice(0, 6000));
  }
  if (errors.length) console.log('ERRORS', errors.slice(0, 5));
  await browser.close();
})();
