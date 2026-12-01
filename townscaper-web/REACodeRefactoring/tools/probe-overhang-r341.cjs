// r341 只读诊断：overhang.html 的 band 射线在 level3 打到哪些三角。
// 用法：NODE_PATH=/tmp/pw-shim:/Users/panglaohu/Downloads/TigerInBamboo/REA-agent/node_modules node tools/probe-overhang-r341.cjs
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  try {
    await p.goto('http://localhost:8769/overhang.html');
    await p.waitForFunction(() => window.overhangReview?.api?.gridKind === 'mixed', null, { polling: 150, timeout: 60000 });
    await p.waitForFunction(() => !!window.__overhangHitDump, null, { polling: 150, timeout: 60000 });
    const d = await p.evaluate(() => window.__overhangHitDump());
    console.log(JSON.stringify(d, null, 1));
    const probe = await p.evaluate(() => window.__overhangSlot());
    console.log('--- slot row level3 ---');
    console.log(JSON.stringify(probe.rows.find(r => r.level === 3), null, 1));
  } finally { await b.close(), errs.length && console.error('ERRORS', errs) }
})().catch(e => { console.error(e); process.exit(1) });
