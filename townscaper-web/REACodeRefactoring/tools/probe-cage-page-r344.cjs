// r344 探针：页面 cageProbe 的原始读数（quad 为什么 terrain-collide 认为推出位置还在岩石里）
const { chromium } = require('playwright');
const BASE = 'http://127.0.0.1:8769';
(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const out = {};
  for (const grid of ['mixed', 'quad']) {
    await page.goto(BASE + '/cage.html', { timeout: 90000 });
    if (grid === 'quad') await page.selectOption('#grid', 'quad');
    await page.waitForFunction((g) => window.cageReview?.api.gridKind === g, grid, { polling: 200, timeout: 120000 });
    await page.check('#probe');
    await page.waitForFunction(() => !!window.cageProbe, null, { polling: 100, timeout: 60000 });
    out[grid] = await page.evaluate(() => {
      const p = window.cageProbe;
      const f = window.cageReview.api;
      const surf = f.world.terrainSurface;
      const w = surf.walls.find((x) => x.cell === p.cell && x.edge === p.edge && x.lv === p.lv);
      const ids = surf.walls.map((x, i) => [x, i]).filter(([x]) => x.cell === p.cell && x.edge === p.edge && x.lv === p.lv).map(([, i]) => i);
      return { probe: p, wallsSameLevel: surf.walls.filter((x) => x.cell === p.cell && x.lv === p.lv).length, quadQ: w ? w.q : null, wallIdx: ids, out: w ? w.out : null };
    });
  }
  console.log(JSON.stringify(out, null, 1));
  console.log('errors', errs.slice(0, 5));
  await browser.close();
})();
