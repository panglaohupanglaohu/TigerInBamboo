// r418 / 926834721392340992：战场三面团旗的**自由端硬边直切**。
// 判据：① 默认档三面旗 tail 全是 'straight'、末列实心 ≈1、自由端凹口 ≈0；
//      ② `setBannerCutTails(false)` 可逆地回到 fork/triple/swallow（凹口 >0.2）；
//      ③ `?cuttails=0` 载入即旧档；
//      ④ 画廊截图落盘供目视（straight 必须是直角矩形，旁边 fork/swallow 有口子）。
const { chromium } = require('playwright'), fs = require('fs'), assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } }), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const probe = () => page.evaluate(() => {
    const bd = window.rea.battle;
    const profile = (baked) => {
      const { rgba, width, height } = baked;
      const solid = (x, y) => rgba[((y * width + x) * 4) + 3] >= 128;
      let end = 0; for (let y = 0; y < height; y++) if (solid(width - 1, y)) end++;
      let empty = 0, total = 0;
      for (let y = 0; y < height; y++) for (let x = Math.floor(width * .6); x < width; x++) { total++; if (!solid(x, y)) empty++; }
      return { endShare: +(end / height).toFixed(3), notch: +(empty / total).toFixed(3) };
    };
    return bd.squads.slice(0, 3).map((sq) => { const baked = sq.flag.userData.cloth.material.map.userData.banner; return { tail: baked.tail, ...profile(baked) }; });
  });
  const load = async (q) => {
    await page.goto(`http://127.0.0.1:8769/index.html?scene=badnorth${q}`, { waitUntil: 'load' });
    await page.waitForFunction(() => (window.rea?.battle?.squads?.length ?? 0) >= 3, null, { timeout: 90000 });
    await page.waitForTimeout(500);
  };
  try {
    await load('');
    const a = await probe();
    assert.deepEqual(a.map(f => f.tail), ['straight', 'straight', 'straight'], `默认档三面旗必须直切：${JSON.stringify(a.map(f => f.tail))}`);
    a.forEach((f, i) => { assert(f.endShare > .95, `第 ${i} 面旗末列必须全实心：${f.endShare}`); assert(f.notch < .05, `第 ${i} 面旗自由端不许有凹口：${f.notch}`); });

    await page.evaluate(() => window.rea.battle.setBannerCutTails(false));
    await page.waitForTimeout(250);
    const b = await probe();
    assert.deepEqual(b.map(f => f.tail), ['fork', 'triple', 'swallow'], `关档必须回旧三型：${JSON.stringify(b.map(f => f.tail))}`);
    b.forEach((f, i) => assert(f.notch > .2, `第 ${i} 面旗关档后自由端必须有凹口：${f.notch}`));

    await page.evaluate(() => window.rea.battle.setBannerCutTails(true));
    await page.waitForTimeout(250);
    const c = await probe();
    assert.deepEqual(c.map(f => f.tail), ['straight', 'straight', 'straight'], '开回去必须可逆');

    await load('&cuttails=0');
    const d = await probe();
    assert.deepEqual(d.map(f => f.tail), ['fork', 'triple', 'swallow'], '?cuttails=0 建队时就是旧档');

    // ④ 画廊截图：六个尾型同框，直切必须与燕尾/叉尾肉眼可分
    await page.goto('http://127.0.0.1:8769/banners.html', { waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelectorAll('#gallery figure').length >= 6, null, { timeout: 60000 });
    const box = await page.locator('#gallery figure').first().boundingBox();
    await page.screenshot({ path: 'artifacts/coverage/banner-cut-tail-r418-gallery.png', clip: { x: box.x - 6, y: box.y - 6, width: 6 * box.width + 40, height: box.height + 34 } });
    const shotBytes = fs.statSync('artifacts/coverage/banner-cut-tail-r418-gallery.png').size;
    assert(shotBytes > 5000, `画廊截图不该是空图：${shotBytes} bytes`);

    assert.deepEqual(errors, [], 'console/page errors 必须为空');
    console.log('banner-cut-tail-r418-browser PASS', JSON.stringify({ on: a, off: b, url: d, shotBytes }));
  } finally { await browser.close(); }
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
