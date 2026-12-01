// r417: 926834721392340992 —— 三面团旗的布底必须**每队一套**（薄荷白边 / 橙靠杆亮带 / 红白边+双点），
// 且默认档不许动 r416 的旧账。判据：
//   ① 默认 `?flagpatterns=0`：三面旗 banner.pattern 全 'plain'、patternPx 0；
//   ② `battle.setSquadPatterns(true)` 后：三面旗分别是 frame/hoist/dots，纹样像素各自 >0 且互不相同；
//   ③ 打开再关回去，贴图逐字节回到 'plain'（开关是可逆的，不是一次性换图）；
//   ④ 页面载入即 `?flagpatterns=1` 时，建队时就带纹样（不是只在手动调用时才生效）。
const { chromium } = require('playwright'), assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const flags = () => page.evaluate(() => {
    const b = window.rea.battle;
    return b.squads.slice(0, 3).map((sq) => {
      const t = sq.flag.userData.cloth.material.map, bd = t.userData.banner;
      return { pattern: bd.pattern, px: bd.patternPx, white: bd.white, outline: bd.outline, uuid: t.uuid };
    });
  });
  const load = async (q) => {
    await page.goto(`http://127.0.0.1:8769/index.html?scene=badnorth${q}`, { waitUntil: 'load' });
    await page.waitForFunction(() => (window.rea?.battle?.squads?.length ?? 0) >= 3, null, { timeout: 90000 });
    await page.waitForTimeout(600);
  };
  try {
    await load('');
    const a = await flags();
    assert.deepEqual(a.map((f) => f.pattern), ['plain', 'plain', 'plain'], '默认档必须是 plain（r416 逐位不变）');
    assert.deepEqual(a.map((f) => f.px), [0, 0, 0], '默认档不许有纹样像素');

    await page.evaluate(() => window.rea.battle.setSquadPatterns(true));
    await page.waitForTimeout(200);
    const b = await flags();
    assert.deepEqual(b.map((f) => f.pattern), ['frame', 'hoist', 'dots'], `三队布底必须各不相同：${JSON.stringify(b.map((f) => f.pattern))}`);
    b.forEach((f, i) => assert(f.px > 0, `第 ${i} 面旗必须真的画了纹样`));
    assert.equal(new Set(b.map((f) => f.px)).size, 3, `三种纹样的像素数应互不相同：${JSON.stringify(b.map((f) => f.px))}`);
    assert(b[0].uuid !== a[0].uuid, '开档必须重烘贴图（不是原地改）');
    await page.screenshot({ path: 'artifacts/coverage/banner-patterns-r417-on.png' });

    await page.evaluate(() => window.rea.battle.setSquadPatterns(false));
    await page.waitForTimeout(200);
    const c = await flags();
    assert.deepEqual(c.map((f) => f.pattern), ['plain', 'plain', 'plain'], '关回去必须回到 plain');
    assert.deepEqual(c.map((f) => f.px), [0, 0, 0]);
    await page.screenshot({ path: 'artifacts/coverage/banner-patterns-r417-off.png' });

    // 载入即开档
    await load('&flagpatterns=1');
    const d = await flags();
    assert.deepEqual(d.map((f) => f.pattern), ['frame', 'hoist', 'dots'], '?flagpatterns=1 建队时就该带纹样');

    assert.deepEqual(errors, [], 'console/page errors 必须为空');
    console.log('banner-pattern-r417-browser PASS', JSON.stringify({ off: a.map((f) => f.px), on: b.map((f) => [f.pattern, f.px]) }));
  } finally { await browser.close(); }
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
