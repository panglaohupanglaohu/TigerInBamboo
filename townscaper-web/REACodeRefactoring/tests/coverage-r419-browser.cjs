// r419 浏览器验收：① 快照页的**暗点层**（乘法）真的把环带上的像素压暗了（加色层做不到这件事）；
// ② 战役页第 4 步的支路是纯黄（片内 58.4°），端点带深黄细环；③ 两张截图必须不是空图，落盘供 ViewImage。
const { chromium } = require('playwright'), fs = require('fs'), assert = require('node:assert/strict');

const readCanvas = (page, id) => page.evaluate((cid) => {
  const src = document.getElementById(cid);
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const g = c.getContext('2d'); g.drawImage(src, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  const w = c.width, h = c.height, lum = new Float32Array(w * h); let opaque = 0;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    lum[p] = d[i] * .2126 + d[i + 1] * .7152 + d[i + 2] * .0722;
    if (d[i + 3] > 8) opaque++;
  }
  // 只统计「自己比 3×3 邻域均值暗 >12」的像素 —— 这正是「暗点」而不是「亮点」的读数
  let darker = 0, darkerOnFog = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const p = y * w + x;
    let m = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) m += lum[(y + dy) * w + x + dx];
    m /= 9;
    if (lum[p] > 10 && lum[p] < m - 12) { darker++; if (m > 90) darkerOnFog++; }
  }
  return { url: c.toDataURL('image/png'), w, h, opaque, share: +(opaque / (w * h)).toFixed(3), darker, darkerOnFog, lum: Array.from(lum) };
}, id);

(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } }), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  try {
    // ── ① 快照页：暗点层开/关 A/B ───────────────────────────────────────────
    const loadSnap = async (q) => {
      await page.goto(`http://127.0.0.1:8769/snapshot.html?${q}`, { waitUntil: 'load' });
      await page.waitForFunction(() => !!window.__glowGrain && !!window.__darkDots, null, { timeout: 120000 });
      await page.evaluate(() => window.__snapshotDraw());
      return page.evaluate(() => window.__darkDots);
    };
    const off = await loadSnap('darkdots=0&scale=320');
    assert.equal(off.on, false, 'darkdots=0 必须不建场');
    assert.equal(off.dots, 0, '关档时粒数必须 0');
    const shotOff = await readCanvas(page, 'glow');
    fs.writeFileSync('artifacts/coverage/snapshot-dark-dots-r419-off.png', Buffer.from(shotOff.url.split(',')[1], 'base64'));

    const on = await loadSnap('darkdots=1&dotstrength=0.65&dotband=3&dot=2&dots=0.28&scale=320');
    assert.equal(on.on, true, 'darkdots=1 必须生效');
    assert(on.dots > 0, `必须落点（实测 ${on.dots}）`);
    assert(on.dotPixels > 20, `点像素太少：${on.dotPixels}`);
    assert.equal(on.outsideChanged, 0, `点外不许被动：${on.outsideChanged}`);
    assert(Math.abs(on.meanMul - 0.35) < 1e-6, `点内乘数应为 .35，实测 ${on.meanMul}`);
    const shotOn = await readCanvas(page, 'glow');
    fs.writeFileSync('artifacts/coverage/snapshot-dark-dots-r419-on.png', Buffer.from(shotOn.url.split(',')[1], 'base64'));

    // ② 同一像素 A/B：暗点层是乘法，开档后必须有一片像素**比关档时明显更暗**（加法层做不到「更暗」）
    assert.equal(shotOn.lum.length, shotOff.lum.length, '两档截图尺寸必须一致');
    let dropped = 0, droppedBig = 0, brighter = 0, maxDrop = 0;
    for (let i = 0; i < shotOn.lum.length; i++) {
      const d = shotOff.lum[i] - shotOn.lum[i];
      if (d > 12) dropped++;
      if (d > 30) { droppedBig++; if (d > maxDrop) maxDrop = d; }
      if (shotOn.lum[i] - shotOff.lum[i] > 12) brighter++;
    }
    assert(dropped > 200, `开档后应变暗（>12）的像素太少：${dropped}`);
    assert(droppedBig > 60, `明显变暗（>30）的像素太少：${droppedBig}`);
    assert(maxDrop > 60, `最暗处只降了 ${maxDrop.toFixed(1)}，不构成「暗点」`);
    assert.equal(brighter, 0, `乘法层只许变暗，变亮的像素 ${brighter} 个`);

    // ── ③ 战役页：第 4 步支路纯黄 ─────────────────────────────────────────
    await page.goto('http://127.0.0.1:8769/campaign.html', { waitUntil: 'load' });
    await page.waitForSelector('button[data-s="4"]', { timeout: 60000 });
    await page.click('button[data-s="4"]');
    await page.waitForTimeout(1200);
    const cp = await page.evaluate(() => {
      const cv = document.querySelector('canvas');
      const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
      const g = c.getContext('2d'); g.drawImage(cv, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let yellow = 0, oldAmber = 0, cyan = 0;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], gg = d[i + 1], b = d[i + 2];
        if (r + gg + b < 60) continue;
        const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), s = mx ? (mx - mn) / mx : 0;
        if (s < .45 || mx < 90) continue;
        let hu;
        if (mx === r) hu = 60 * (((gg - b) / (mx - mn)) % 6); else if (mx === gg) hu = 60 * ((b - r) / (mx - mn) + 2); else hu = 60 * ((r - gg) / (mx - mn) + 4);
        if (hu < 0) hu += 360;
        if (hu > 50 && hu < 66) yellow++;
        else if (hu > 33 && hu < 45) oldAmber++;
        else if (hu > 168 && hu < 190) cyan++;
      }
      return { url: c.toDataURL('image/png'), w: c.width, h: c.height, yellow, oldAmber, cyan };
    });
    fs.writeFileSync('artifacts/coverage/campaign-branch-yellow-r419.png', Buffer.from(cp.url.split(',')[1], 'base64'));
    assert(cp.yellow > 60, `支路纯黄像素太少：${cp.yellow}`);
    assert(cp.cyan > 60, `主路青像素太少：${cp.cyan}`);
    assert(cp.oldAmber < cp.yellow * .25, `旧琥珀色应基本消失：amber ${cp.oldAmber} vs yellow ${cp.yellow}`);

    // ④ 截图不是空图（r417 那条坑）
    for (const [name, s] of [['snapshot-off', shotOff], ['snapshot-on', shotOn], ['campaign', cp]]) {
      assert(s.share === undefined || s.share > .02, `${name} 截图 opaque 占比过低 ⇒ 空图`);
    }
    assert.deepEqual(errors, [], 'console/page errors 必须为空');
    console.log('r419-browser PASS', JSON.stringify({
      snap: { off: { share: shotOff.share }, on: { dots: on.dots, dotPixels: on.dotPixels, share: shotOn.share }, ab: { dropped, droppedBig, brighter, maxDrop: +maxDrop.toFixed(1) } },
      campaign: { yellow: cp.yellow, oldAmber: cp.oldAmber, cyan: cp.cyan, size: [cp.w, cp.h] },
    }));
  } finally { await browser.close(); }
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
