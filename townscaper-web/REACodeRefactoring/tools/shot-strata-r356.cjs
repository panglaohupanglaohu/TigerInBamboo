// r356 截图：reel 页线稿阶段的「层理线」（改后 = 按 edgeAt 弯行画）。仅供证据看，不做断言。
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const p = await b.newPage({ viewport: { width: 1100, height: 780 } });
  await p.goto('http://127.0.0.1:8769/island-build-c09.html?mode=reel', { timeout: 90000 });
  await p.waitForFunction(() => !!window.buildReel, null, { polling: 200, timeout: 120000 });
  // 等 wire 阶段（阶段序 color→wire→hold），再等线稿画到大半
  await p.waitForFunction(() => window.buildReel?.stats?.phase === 'wire', null, { polling: 100, timeout: 60000 });
  await p.waitForFunction(() => (window.buildReel?.stats?.ratio ?? 0) > 0.75, null, { polling: 100, timeout: 60000 });
  await p.screenshot({ path: 'artifacts/coverage/strata-curve-r356-wire.png' });
  console.log('stats', JSON.stringify(await p.evaluate(() => window.buildReel.stats)));
  console.log('shots done');
  await b.close();
})();
