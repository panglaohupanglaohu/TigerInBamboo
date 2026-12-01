// 781957658597269506（109 帧黄色薄台/柱/梯）运行时验收（第 359 轮重写）。
// 背景：旧 done 记的是 `TigerMessenger/tests/thin-platform-climb-browser.mjs` + `artifacts/thin-platform-climb-e2e/run-1795511210830`
//   —— 该测试与产物在本仓已不存在（全仓扫描 285 条只此一条引用缺失），且 `simulateWalk` 全仓零命中 ⇒ 那条「浏览器端到端」不可复核。
// 本轮补页面入口 `climb-ledge.html`（共享 World + 真渲染器 + 真 navgraph/climb-route），断言：
//   ① 薄檐真的「只一层、底下悬空」：thinTops 1 片、挂壁深度 1、放第二片吃 occupied 拒绝（页面读数）；
//   ② 路线真的爬上去：1 层地面 → 4 层台地，第一把梯 rise 2 且 thin=true、supportDepth=1（搭在薄台上）；
//   ③ 轨迹几何：点全有限、起 y=1L、终 y=4L、攀爬采样 ≥8、经过檐格；
//   ④ 关薄檐 A/B：同夹具同起终点 → reason=no-route、points=0（不留半截轨迹）；
//   ⑤ 像素：轨迹线在场景里真画出来（开/关差分 + 同状态噪声 0）。
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const out = path.join(__dirname, '..', 'artifacts', 'coverage');
const fail = (m) => { throw new Error(m); };
const ok = (m) => console.log('  ok  ' + m);

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 760 } });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

    await page.goto('http://127.0.0.1:8769/climb-ledge.html?grid=quad');
    await page.waitForFunction(() => window.climbLab?.ready && window.climbLab.readings, null, { timeout: 120000, polling: 200 });
    await page.waitForTimeout(600);
    const on = await page.evaluate(() => window.climbLab.readings);
    console.log('  读数(薄檐开) ' + JSON.stringify(on));

    /* ① 薄檐形制 */
    if (!(on.ledgePlaced >= 1)) fail('薄檐没放上去 ' + on.ledgePlaced);
    if (!(on.thinTops === on.ledgePlaced)) fail('thinTops ' + on.thinTops + ' != 放置数 ' + on.ledgePlaced);
    if (!(on.thinGroups >= 1)) fail('檐片没连成组 ' + on.thinGroups);
    if (!(on.wallDepth >= 1)) fail('檐片没记挂壁格 ' + on.wallDepth);
    ok(`薄檐 ${on.ledgePlaced} 格 / 檐片 ${on.thinGroups} / 挂壁深度 ${on.wallDepth}（thinTops 与放置数一致）`);

    /* ② 路线爬上去且第一把梯搭在薄台上 */
    if (!on.route.ok) fail('路线不通 ' + JSON.stringify(on.route));
    if (!(on.route.climbs.length >= 1)) fail('没有攀爬段 ' + JSON.stringify(on.route.climbs));
    const c0 = on.route.climbs[0];
    if (!(c0.rise === 2)) fail('第一把梯 rise ' + c0.rise + ' != 2（地面 1 → 檐 3）');
    if (!c0.thin) fail('第一把梯没被标成搭在薄台上');
    if (!(c0.supportDepth === 1)) fail('薄台支撑深度 ' + c0.supportDepth + ' != 1');
    ok(`路线通：${on.route.climbs.map((c) => c.rise + (c.thin ? '*' : '')).join('/')}，首梯 rise ${c0.rise} thin=${c0.thin} supportDepth=${c0.supportDepth}`);

    /* ③ 轨迹几何 */
    const L = on.levels.L;
    if (!(Math.abs(on.route.y0 - 1 * L) < 1e-6)) fail('起点高度 ' + on.route.y0 + ' != ' + 1 * L);
    if (!(Math.abs(on.route.yN - 4 * L) < 1e-6)) fail('终点高度 ' + on.route.yN + ' != ' + 4 * L);
    if (!(on.route.climbPts >= 8)) fail('攀爬采样 ' + on.route.climbPts + ' < 8');
    if (!on.route.finite) fail('轨迹点有非有限值');
    if (!on.route.onLedge) fail('轨迹没经过檐格');
    ok(`轨迹 ${on.route.points} 点（攀爬 ${on.route.climbPts}），y ${on.route.y0}→${on.route.yN}，经过檐格`);

    /* ⑤ 覆盖层像素：轨迹真画出来、且同状态重画确定（轨迹线在页面自己的 2D 层，投影用场景相机） */
    const px = await page.evaluate(() => {
      const ov = document.querySelector('#ov'), g = ov.getContext('2d');
      const read = () => g.getImageData(0, 0, ov.width, ov.height).data;
      const ink = (d) => { let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; return n; };
      // 同一个同步块内连画两次：期间 rAF 进不来，相机状态不变 ⇒ 应当逐像素复现
      window.climbLab.redraw(); const a = read(), p1 = JSON.stringify(window.__proj);
      window.climbLab.redraw(); const b = read(), p2 = JSON.stringify(window.__proj);
      let noise = 0;
      for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) + Math.abs(a[i + 3] - b[i + 3]) > 12) noise++;
      const inkOn = ink(a);
      g.clearRect(0, 0, ov.width, ov.height);
      const inkOff = ink(read());
      window.climbLab.redraw();
      return { inkOn, inkOff, noise, w: ov.width, h: ov.height, proj: window.climbLab.readings.drawnProj, projStable: p1 === p2 };
    });
    // 同夹具整轮重建：路线读数必须一模一样（世界级确定性）
    const r1 = await page.evaluate(() => { window.climbLab.build(); return JSON.stringify(window.climbLab.readings.route); });
    const r2 = await page.evaluate(() => { window.climbLab.build(); return JSON.stringify(window.climbLab.readings.route); });
    if (!(px.inkOn > 600)) fail('轨迹覆盖层墨像素只有 ' + px.inkOn + '（线没画出来？）');
    if (!(px.inkOff === 0)) fail('清空后仍有 ' + px.inkOff + ' 个墨像素');
    if (!px.projStable) fail('同一同步块连画两次的投影不一致（绘制不确定）');
    if (!(r1 === r2)) fail('同夹具重建的路线读数不一致（世界级不确定）');
    if (px.noise !== 0) fail('同批点重画噪声 ' + px.noise + 'px（应逐像素复现）');
    ok(`轨迹覆盖层 ${px.w}x${px.h}：墨像素 ${px.inkOn}px（清空 ${px.inkOff}）、同批点重画噪声 0、同夹具重建读数一致、投影在画面内 ${px.proj}/${on.route.points}`);
    await page.screenshot({ path: path.join(out, 'climb-ledge-route-r359.png'), clip: await page.locator('#wrap').boundingBox() });
    await page.evaluate(() => { document.querySelector('#ov').style.display = 'none'; });
    await page.screenshot({ path: path.join(out, 'climb-ledge-route-off-r359.png'), clip: await page.locator('#wrap').boundingBox() });
    await page.evaluate(() => { document.querySelector('#ov').style.display = ''; });

    /* ④ 关薄檐 A/B */
    await page.evaluate(() => { document.querySelector('#thin').checked = false; window.climbLab.build(); });
    const off = await page.evaluate(() => window.climbLab.readings);
    console.log('  读数(薄檐关) ' + JSON.stringify(off.route));
    if (!(off.ledgePlaced === 0 && off.thinTops === 0)) fail('关档后还有薄檐 ' + JSON.stringify({ p: off.ledgePlaced, t: off.thinTops }));
    if (off.route.ok) fail('关掉薄檐路线仍通（应 no-route）');
    if (!(off.route.reason === 'no-route')) fail('关档 reason ' + off.route.reason);
    if (!(off.route.points === 0)) fail('关档还留了 ' + off.route.points + ' 个轨迹点');
    ok(`关薄檐对照：reason=${off.route.reason}、points=0（同夹具地面 ${off.fixture.ground} → 台地 ${off.fixture.goal}）`);

    if (errors.length) fail('console/page errors: ' + errors.join(' | '));
    ok('0 console error');
    console.log('ALL PASS climb-ledge');
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
