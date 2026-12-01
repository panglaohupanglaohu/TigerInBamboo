// r350 探针：自造硬顶台地后，prepare → splice 是否真的落到「items 1 / errors 0」。
const { chromium } = require('/Users/panglaohu/Downloads/TigerInBamboo/REA-agent/node_modules/playwright-core');
const BASE = 'http://localhost:8769';
const qs = process.argv[2] || 'grid=mixed&clean=1&mode=wire&step=6&dist=3.2&pitch=.75';
(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1000, height: 760 } });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.goto(`${BASE}/splice-c09.html?${qs}`);
  await page.waitForFunction(() => window.__c09splice, null, { timeout: 60000 }).catch(() => console.log('no probe'));
  await page.waitForTimeout(2500);
  console.log(JSON.stringify(await page.evaluate(() => window.__c09splice), null, 1));
  await browser.close();
})();
