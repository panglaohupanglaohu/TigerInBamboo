// r348 探针：splice-c09.html 探针对象为什么缺 ok（tests/splice-polygon-c09-browser.cjs 在 mixed 档红）
// 只读：打印 __c09splice / world.footprintSplicesC09（items 长度、errors、cells 大小）/ world.cells 层高分布，
// 以及页面是否报错。用法：node tools/probe-splice-r348.cjs [grid]
const { chromium } = require('/Users/panglaohu/Downloads/TigerInBamboo/REA-agent/node_modules/playwright-core');

const BASE = 'http://localhost:8769';
const grid = process.argv[2] || 'mixed';

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1000, height: 760 } });
  const logs = [];
  page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') logs.push('CONSOLE ' + m.text().slice(0, 300)); });
  await page.goto(`${BASE}/splice-c09.html?grid=${grid}&clean=1&mode=wire&step=6&dist=3.2&pitch=.75`);
  await page.waitForFunction(() => window.__c09splice, null, { timeout: 45000 }).catch(() => {});
  await page.waitForTimeout(2500);
  const out = await page.evaluate(() => {
    const f = document.getElementById('scene');
    const r = f?.contentWindow?.rea;
    const w = r?.world, v = r?.view;
    const fp = w?.footprintSplicesC09;
    const lv = {};
    let land = 0;
    try { for (const c of w.cells) { const g = w.ground(c); if (!g) continue; land++; lv[g] = (lv[g] || 0) + 1; } } catch (e) { /* noop */ }
    return {
      probe: window.__c09splice || null,
      stats: document.getElementById('stats')?.textContent?.slice(0, 400),
      hasRea: !!r, hasWorld: !!w, hasMesh: !!v?.worldMesh,
      fpPresent: !!fp, fpKeys: fp ? Object.keys(fp) : null,
      fpItems: fp?.items?.length ?? null, fpErrors: fp?.errors ?? null, fpCells: fp?.cells?.size ?? null,
      fpEmitted: fp?.emitted ?? null,
      listSet: Array.isArray(w?.spliceFootprintsC09) ? w.spliceFootprintsC09.length : String(w?.spliceFootprintsC09),
      onChecked: document.querySelector('#on')?.checked,
      softTops: !!w?.softTops,
      landCells: land, groundHist: lv,
      ctr: window.__c09ctr || null,
    };
  });
  console.log(JSON.stringify({ grid, out, logs }, null, 2));
  await browser.close();
})().catch((e) => { console.error('PROBE FAIL', e.message); process.exit(1); });
