// r417: 1078792665980915714 f0580 —— 灰白块必须是**连片多边形块且夹在中间**，不是一条从一端推的窄条。
// 判据（页面读数 + 像素两路）：
//   ① `?blocks=1` 进按块档（sweep.from==='blocks'），亮块 ∪ 灭块 == 全部候选边；
//   ② 中帧必须有孤岛（islands>=1）且像素上「左有绿、右有绿、中间还是白」；
//   ③ 负对照：默认档（不带 blocks）仍是 r415/r416 的单前沿，不出孤岛。
const { chromium } = require('playwright'), assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const probe = () => page.evaluate(() => {
    const cv = document.getElementById('c'), g = cv.getContext('2d'), W = cv.width, H = cv.height;
    const d = g.getImageData(0, 0, W, H).data;
    let white = 0, green = 0, gl = 0, gr = 0, wm = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, r = d[i], gg = d[i + 1], b = d[i + 2], f = x / W;
      if (gg > 140 && gg > r + 25 && gg > b + 10) { green++; if (f < 0.33) gl++; else if (f > 0.67) gr++; }
      if (r > 190 && Math.abs(r - gg) < 14 && Math.abs(gg - b) < 18) { white++; if (f > 0.33 && f < 0.67) wm++; }
    }
    return { white, green, gl, gr, wm };
  });
  const load = async (q) => {
    await page.goto(`http://127.0.0.1:8769/campaign.html?${q}`, { waitUntil: 'load' });
    await page.waitForFunction(() => typeof window.campaign === 'function');
    await page.click('[data-s="6"]');
    return page.evaluate(() => campaign());
  };
  try {
    const mid = await load('blocks=1&carpetFrame=4'), p = await probe();
    assert.equal(mid.carpet.sweep.from, 'blocks', '?blocks=1 必须进按块档');
    assert.equal(mid.carpet.sweep.blocks.on, true);
    assert.equal(mid.carpet.sweep.litCount + mid.carpet.sweep.unlitCount, mid.carpet.triEdges, '亮块 ∪ 灭块必须闭合');
    assert(mid.carpet.sweep.blocks.islands >= 1, `中帧必须有夹在中间的白块：${JSON.stringify(mid.carpet.sweep.blocks)}`);
    assert.equal(mid.carpet.sweep.blocks.litBands + mid.carpet.sweep.blocks.unlitBands, mid.carpet.sweep.blocks.bands, '块数闭合');
    assert(p.gl > 60 && p.gr > 60, `两端都必须已经绿：左 ${p.gl} / 右 ${p.gr}`);
    assert(p.wm > 60, `中段必须还是白块：${p.wm}`);

    const f0 = await load('blocks=1&carpetFrame=0');
    const f8 = await load('blocks=1&carpetFrame=8');
    assert(f0.carpet.sweep.litCount < f8.carpet.sweep.litCount, '帧序必须递增');
    assert.equal(f8.carpet.sweep.done, true, '末帧必须全亮');
    assert.equal(f8.carpet.sweep.unlitCount, 0);

    // 负对照：默认档不出孤岛（单前沿的性质）
    const off = await load('blocks=0&sweep=1&carpetFrame=4');
    assert.equal(off.carpet.sweep.from, 'right', '默认仍走逐边前沿');
    assert.equal(off.carpet.sweep.blocks, null, '默认档不许有块信息');

    await load('blocks=1&carpetFrame=4');
    await page.screenshot({ path: 'artifacts/coverage/campaign-carpet-blocks-r417-f4.png' });
    await load('blocks=1&carpetFrame=0');
    await page.screenshot({ path: 'artifacts/coverage/campaign-carpet-blocks-r417-f0.png' });
    await load('blocks=1&carpetFrame=8');
    await page.screenshot({ path: 'artifacts/coverage/campaign-carpet-blocks-r417-f8.png' });
    assert.deepEqual(errors, [], 'console/page errors 必须为空');
    console.log('campaign-carpet-blocks-r417-browser PASS', JSON.stringify({ mid: mid.carpet.sweep.blocks, px: p }));
  } finally { await browser.close(); }
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
