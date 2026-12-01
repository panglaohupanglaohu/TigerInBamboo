// r348 探针 2：统计「能装下 R（占地半径 + 3）的同层平台」还剩几个候选。
// 背景：splice-c09.html 修好 softTops 后仍报 `footprint not enclosed by mesh`（prepare 的 errors），
// 需要知道是「拾取器选的平台太小」还是「整岛已经没有足够大的平台」。
// 用法：node tools/probe-splice-plateau-r348.cjs [grid] [rot]
const { chromium } = require('/Users/panglaohu/Downloads/TigerInBamboo/REA-agent/node_modules/playwright-core');
const BASE = 'http://localhost:8769';
const grid = process.argv[2] || 'mixed';
const rot = +(process.argv[3] || 0.35);

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1000, height: 760 } });
  await page.goto(`${BASE}/splice-c09.html?grid=${grid}&clean=1&mode=wire&step=6&dist=3.2&pitch=.75`);
  await page.waitForFunction(() => window.__c09splice, null, { timeout: 45000 }).catch(() => {});
  await page.waitForTimeout(2000);
  const out = await page.evaluate(({ rot }) => {
    const r = document.getElementById('scene').contentWindow.rea;
    const w = r.world, v = r.view, shape = v.worldMesh.shape;
    const at = (p, s) => (shape ? shape.at(p, s) : [p.x, p.z]);
    const SHAPE = [[-0.8, -0.55], [0.8, -0.55], [0.8, 0.1], [0.25, 0.1], [0.25, 0.55], [-0.8, 0.55]];
    const plateaus = [];
    for (const c of w.cells) {
      const g = w.ground(c);
      if (g < 2 || w.isSolid(c, g + 1) || w.river[c.id]) continue;
      let ok = true; const ring = new Set([c.id]);
      for (let k = 0; k < 2 && ok; k++) for (const id of [...ring]) for (const n of w.cells[id].edgeNeighbors) {
        if (n < 0) { ok = false; break; }
        const o = w.cells[n];
        if (w.ground(o) !== g || w.isSolid(o, g + 1) || w.river[n]) { ok = false; break; }
        ring.add(n);
      }
      if (ok) plateaus.push({ id: c.id, g, n: c.n, c });
    }
    const rows = [];
    for (const p of plateaus) {
      const c = p.c, g = p.g;
      const ctr = [c.pts.reduce((s, q) => s + at(q, g)[0], 0) / c.n, c.pts.reduce((s, q) => s + at(q, g)[1], 0) / c.n];
      const poly = SHAPE.map(([x, z]) => [ctr[0] + x * Math.cos(rot) - z * Math.sin(rot), ctr[1] + x * Math.sin(rot) + z * Math.cos(rot)]);
      const R = Math.max(...poly.map((q) => Math.hypot(q[0] - ctr[0], q[1] - ctr[1]))) + 3;
      let cover = 0, bad = 0, solid = 0, wet = 0, house = 0;
      for (const o of w.cells) {
        const d = Math.hypot(o.cx - ctr[0], o.cz - ctr[1]);
        if (d > R) continue;
        if (w.ground(o) !== g) { bad++; continue; }
        if (w.isSolid(o, g + 1)) { solid++; continue; }
        if (w.river?.[o.id]) { wet++; continue; }
        if (w.splicedHouses?.has?.(o.id)) { house++; continue; }
        cover++;
      }
      rows.push({ cell: c.id, g, cover, bad, solid, wet, house, R: +R.toFixed(2), ok: bad === 0 && solid === 0 && wet === 0 && house === 0 });
    }
    return { plateaus: plateaus.length, rows, softTops: !!w.softTops, landCells: w.cells.filter((c) => w.ground(c) > 0).length };
  }, { rot });
  console.log(JSON.stringify(out, null, 2));
  await browser.close();
})().catch((e) => { console.error('PROBE FAIL', e.message); process.exit(1); });
