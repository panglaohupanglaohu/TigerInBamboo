// r419 运行时验收：真实 app 打开 `?clay=1`，读 view 的四个水色 uniform + 场景背景，
// 断言 ① 进档后 sat 比落在 .70–.82（片内 .76）② 关档逐位还原 ③ 无 console error。
const { chromium } = require('playwright'), assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const page = await b.newPage({ viewport: { width: 1280, height: 800 } }), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const read = () => page.evaluate(() => {
    const v = (window.rea || {}).view || (window.__rea && window.__rea.view);
    const sat = (hex) => { const r = ((hex >> 16) & 255) / 255, g = ((hex >> 8) & 255) / 255, b = (hex & 255) / 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx ? (mx - mn) / mx : 0; };
    const u = v.waterUniforms;
    return { shallow: u.uShallow.value.getHex(), deep: u.uDeep.value.getHex(), sky: u.uSky.value.getHex(), bg: v.scene.background.getHex(), clayOn: !!v.clayOn,
      sat: [sat(u.uShallow.value.getHex()), sat(u.uDeep.value.getHex()), sat(u.uSky.value.getHex()), sat(v.scene.background.getHex())] };
  });
  try {
    await page.goto('http://127.0.0.1:8769/index.html', { waitUntil: 'load' });
    await page.waitForFunction(() => !!(window.rea && window.rea.view && window.rea.view.waterUniforms), null, { timeout: 180000 });
    await page.waitForTimeout(2500);
    const base = await read();
    assert.equal(base.clayOn, false, '默认不应在白模档');
    await page.evaluate(() => window.rea.view.setDebug('clay', true));
    await page.waitForTimeout(600);
    const clay = await read();
    assert.equal(clay.clayOn, true, 'clay 必须真的进档');
    const ratio = clay.sat.map((s, i) => s / (base.sat[i] || 1e-9));
    ratio.forEach((r, i) => assert(r > .70 && r < .82, `第 ${i} 个色 sat 比 ${r.toFixed(3)} 应落 .70–.82`));
    assert.notDeepEqual(clay.sat, base.sat, '进档必须真的改色');
    await page.evaluate(() => window.rea.view.setDebug('clay', false));
    await page.waitForTimeout(600);
    const back = await read();
    assert.deepEqual([back.shallow, back.deep, back.sky, back.bg], [base.shallow, base.deep, base.sky, base.bg], '关档必须逐位还原');
    assert.deepEqual(errors, [], 'console/page error 必须为空');
    console.log('clay-water-r419-browser PASS', JSON.stringify({ base: base.sat.map(s => +s.toFixed(3)), clay: clay.sat.map(s => +s.toFixed(3)), ratio: ratio.map(r => +r.toFixed(3)) }));
  } finally { await b.close(); }
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
