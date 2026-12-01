// r415: 1078792665980915714 绿毯档的「左端白线残留 + 逐帧淡出」在真页面上必须看得见：
// 判据读画布像素 —— 第 0 帧左端要有足量近白线段、绿色绿毯同时在；到第 8 帧白线必须显著减少
// 而绿毯像素数基本不变（否则就是「整张图在淡出」而不是「残留淡出」，那是另一种假绿）。
const { chromium } = require('playwright'), fs = require('fs'), assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  // 数全图的近白像素（残留）与绿像素（绿毯），并给出两者质心：地图在本页横过来放（世界 x → 屏幕 y），
  // 所以「左端」= 屏幕上更靠上的那一侧，判据是「白线质心在绿毯质心之上」，不靠固定百分比切画布。
  const probe = () => page.evaluate(() => {
    const cv = document.getElementById('c'), g = cv.getContext('2d'), W = cv.width, H = cv.height;
    const d = g.getImageData(0, 0, W, H).data;
    let white = 0, green = 0, wy = 0, gy = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, r = d[i], gg = d[i + 1], b = d[i + 2];
      if (gg > 140 && gg > r + 25 && gg > b + 10) { green++; gy += y; }
      // 「白」按灰阶判（r≈g≈b），亮度阈值放低 —— 残留随帧变淡时亮度会掉到 150 一带，卡 225 会把中帧判成 0
      if (r > 140 && Math.abs(r - gg) < 14 && Math.abs(gg - b) < 18 && b > 120) { white++; wy += y; }
    }
    return { white, green, whiteCentroidY: white ? wy / white : null, greenCentroidY: green ? gy / green : null, W, H };
  });
  try {
    await page.goto('http://localhost:8769/campaign.html?carpetFrame=0', { waitUntil: 'load' });
    await page.waitForFunction(() => typeof window.campaign === 'function');
    await page.click('[data-s="6"]');
    const f0 = await page.evaluate(() => campaign());
    assert.equal(f0.carpetFrame, 0);
    assert(f0.carpet.residueEdges > 0, `第 0 帧必须有残留白线：${f0.carpet.residueEdges}`);
    assert.equal(f0.carpet.residueAlpha, 1);
    assert(f0.carpet.residueCutPct > 0 && f0.carpet.residueCutPct <= 30, `残留窗口应在左端 30% 内：${f0.carpet.residueCutPct}`);
    const p0 = await probe();
    assert(p0.white > 80, `第 0 帧必须数得出白线像素：${p0.white}`);
    assert(p0.whiteCentroidY < p0.greenCentroidY - 8, `白线必须落在左端（屏幕上侧）：白 ${p0.whiteCentroidY} vs 绿 ${p0.greenCentroidY}`);
    assert(p0.green > 4000, `绿毯必须同时在：${p0.green}`);
    await page.screenshot({ path: 'artifacts/coverage/campaign-carpet-fade-r415-f0.png' });
    // 第 8 帧：残留归零，绿毯不变
    await page.goto('http://localhost:8769/campaign.html?carpetFrame=8', { waitUntil: 'load' });
    await page.waitForFunction(() => typeof window.campaign === 'function');
    await page.click('[data-s="6"]');
    const f8 = await page.evaluate(() => campaign());
    assert.equal(f8.carpetFrame, 8);
    assert.equal(f8.carpet.residueEdges, 0, '末帧不许再有残留');
    assert.equal(f8.carpet.residueAlpha, 0);
    const p8 = await probe();
    assert(p8.green > 4000, `绿毯必须仍然在（不是整张图淡出）：${p8.green}`);
    assert(Math.abs(p8.green - p0.green) / p0.green < 0.15, `绿毯像素不该随残留一起变：${p0.green} → ${p8.green}`);
    assert(p8.white < p0.white * 0.35, `白线必须真的淡掉：${p0.white} → ${p8.white}`);
    await page.screenshot({ path: 'artifacts/coverage/campaign-carpet-fade-r415-f8.png' });
    // 中间帧必须落在两者之间（单调），否则「逐帧淡出」只是两个端点的巧合
    await page.goto('http://localhost:8769/campaign.html?carpetFrame=4', { waitUntil: 'load' });
    await page.waitForFunction(() => typeof window.campaign === 'function');
    await page.click('[data-s="6"]');
    const p4 = await probe(), f4 = await page.evaluate(() => campaign());
    assert(f4.carpet.residueEdges > 0 && f4.carpet.residueEdges < f0.carpet.residueEdges, `中帧条数应介于两者之间：${f0.carpet.residueEdges} / ${f4.carpet.residueEdges} / ${f8.carpet.residueEdges}`);
    assert(p4.white > p8.white && p4.white < p0.white, `中帧白像素应介于两者之间：${p0.white} > ${p4.white} > ${p8.white}`);
    await page.screenshot({ path: 'artifacts/coverage/campaign-carpet-fade-r415-f4.png' });
    assert.equal(errors.length, 0, errors.join('\n'));
    fs.writeFileSync('artifacts/coverage/campaign-carpet-fade-r415.json', JSON.stringify({ f0: { ...f0.carpet, px: p0 }, f4: { ...f4.carpet, px: p4 }, f8: { ...f8.carpet, px: p8 } }, null, 2));
    console.log('PASS campaign carpet left-edge residue fades per frame', { frames: [0, 4, 8].map((k) => ({ k, white: [p0, p4, p8][k / 4].white, green: [p0, p4, p8][k / 4].green })), residue: [f0, f4, f8].map((c) => c.carpet.residueEdges) });
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
