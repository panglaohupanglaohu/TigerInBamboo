// r349 探针 2：直接从页面语境里调 prepareFootprintSplices，读 errors / softTops / items，
// 分清「被软顶闸门挡掉」「收集集不闭合」「另有异常」。
// 用法：node tools/probe-splice-prep-r349.cjs [grid] [pick] [rot]
const { chromium } = require('/Users/panglaohu/Downloads/TigerInBamboo/REA-agent/node_modules/playwright-core');
const BASE = 'http://localhost:8769';
const grid = process.argv[2] || 'mixed';
const pick = +(process.argv[3] || 0);
const rot = +(process.argv[4] || 0.35);

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1000, height: 760 } });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.goto(`${BASE}/splice-c09.html?grid=${grid}&clean=1&mode=wire&step=6&dist=3.2&pitch=.75&pick=${pick}&rot=${rot}`);
  await page.waitForFunction(() => window.__c09ctr, null, { timeout: 45000 }).catch(() => {});
  await page.waitForTimeout(2000);
  const out = await page.evaluate(async () => {
    const r = document.getElementById('scene').contentWindow.rea;
    const w = r.world, v = r.view, shape = v.worldMesh.shape;
    const ctr = window.__c09ctr;
    const mod = await import('/src/build/splice-polygon-c09.js');
    const at = (p, s) => (shape ? shape.at(p, s) : [p.x, p.z]);
    const shots = [];
    for (const soft of [false, true]) {
      const prev = w.softTops;
      w.softTops = soft;
      const spl = mod.prepareFootprintSplices(w, { L: v.levelHeight, at });
      shots.push({ soft, null: spl === null, errors: spl?.errors ?? null, items: spl?.items?.length ?? 0, skip: spl?.skip ? spl.skip.size : 0 });
      w.softTops = prev;
    }
    return {
      ctr, softTops: w.softTops, hasFootprints: Array.isArray(w.spliceFootprintsC09), n: w.spliceFootprintsC09?.length ?? 0,
      stats: document.getElementById('stats')?.textContent?.slice(0, 200),
      live: w.footprintSplicesC09 ? { items: w.footprintSplicesC09.items?.length ?? 0, errors: w.footprintSplicesC09.errors } : 'null',
      shots,
    };
  });
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})().catch((e) => { console.error('PROBE FAIL', e.message); process.exit(1); });
