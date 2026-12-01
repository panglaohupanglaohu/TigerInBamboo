/**
 * probe-contour-floor-r340.cjs — 4c「简单闭环面积下限」诊断
 * 打开 overhang.html?grid=mixed，读 shape.contourFloor 与 level2–5 的近壁首命中，
 * 不改 World、不改几何（只读）。
 */
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  try {
    for (const kind of (process.argv[2] ? [process.argv[2]] : ['mixed', 'quad'])) {
      await page.goto(`http://127.0.0.1:8769/overhang.html?grid=${kind}`, { waitUntil: 'load' });
      await page.waitForFunction(() => !!window.__overhangSlot, null, { polling: 150, timeout: 60000 });
      await page.waitForFunction(() => !!window.overhangReview?.api?.view?.mesh, null, { polling: 150, timeout: 60000 });
      const r = await page.evaluate(async () => {
        const { view, world } = window.overhangReview.api;
        const shape = view.worldMesh.shape;
        const slot = await window.__overhangSlot();
        const pillar = window.overhangReview.pillarCell;
        const width = [];
        for (let s = 0; s <= 5; s++) {
          const pts = pillar.pts.map((p) => shape.at(p, s));
          const xs = pts.map((q) => q[0]), zs = pts.map((q) => q[1]);
          width.push({ s, w: +(Math.max(...xs) - Math.min(...xs)).toFixed(3), d: +(Math.max(...zs) - Math.min(...zs)).toFixed(3), ord: pillar.pts.map((p) => shape.rank(p.id, s)).join(',') });
        }
        return {
          floor: shape.contourFloor, guard: { guarded: shape.guard.guardedSlices, minBlend: +shape.guard.minBlend.toFixed(3), slices: shape.guard.slices.length },
          dist: slot.dist, width,
          rows: slot.rows.map((x) => ({
            level: x.level, midFirst: x.midFront.map((h) => h.d), midNear: x.midFront.filter((h) => h.d <= slot.dist + 0.01).length,
            scanNear: x.scan.map((s) => (s.first === null ? '-' : s.first)).join(' '),
          })),
        };
      });
      console.log(`\n=== ${kind} ===`);
      console.log('contourFloor', JSON.stringify(r.floor), 'guard', JSON.stringify(r.guard), 'dist', r.dist);
      console.log('pillar width by slice', JSON.stringify(r.width));
      for (const row of r.rows) console.log(`L${row.level} mid hits=${JSON.stringify(row.midFirst)} near=${row.midNear}\n   scan ${row.scanNear}`);
    }
    console.log('\npageerrors', JSON.stringify(errs));
    if (errs.length) process.exitCode = 1;
  } finally {
    await page.close().catch(() => {});
    await browser.close().catch(() => {});
  }
})().catch((e) => { console.error(e); process.exit(1); });
