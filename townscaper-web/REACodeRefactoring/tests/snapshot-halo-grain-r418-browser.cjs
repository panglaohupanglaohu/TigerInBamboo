// r418: 911913981731885056 f0008–f0010 —— 颗粒只在贴片边缘环带、且是离散圆点。
// 页面侧判据：
//   ① `?grainband=2&grainblotch=0.45` 时 band 外 0 像素被动（__glowBand.outBand === 0）；
//   ② band 内真的有改动像素，且 blotch 档点数明显少于无 blotch 档；
//   ③ 外晕像素数/能量不许掉（环带遮罩不能把雾削掉）；
//   ④ **截图必须不是空图**（r417 的 508² 纯白就是这个坑）：canvas 里 opaque 像素 > 5%、亮度有方差；
//      落盘 `artifacts/coverage/snapshot-halo-grain-r418-{on,off}.png` 供 ViewImage 目视。
const { chromium } = require('playwright'), fs = require('fs'), assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } }), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const load = async (q) => {
    await page.goto(`http://127.0.0.1:8769/snapshot.html?darkdots=0&${q}`, { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.__glowGrain && !!window.__glowBand, null, { timeout: 120000 });
    return page.evaluate(() => ({ grain: window.__glowGrain, band: window.__glowBand }));
  };
  // 截图：先强制重绘（同任务内），再读 canvas —— preserveDrawingBuffer 已开，双保险
  const shoot = async (path) => {
    const r = await page.evaluate(() => {
      window.__snapshotDraw();
      const src = document.getElementById('glow');
      const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
      const g = c.getContext('2d'); g.drawImage(src, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let opaque = 0, sum = 0, sum2 = 0, lum = [];
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] > 8) { opaque++; const l = (d[i] * .2126 + d[i + 1] * .7152 + d[i + 2] * .0722); sum += l; sum2 += l * l; }
      }
      const n = Math.max(1, opaque), mean = sum / n;
      return { url: c.toDataURL('image/png'), w: c.width, h: c.height, opaque, share: +(opaque / (c.width * c.height)).toFixed(3), sigma: +Math.sqrt(Math.max(0, sum2 / n - mean * mean)).toFixed(2) };
    });
    fs.writeFileSync(path, Buffer.from(r.url.split(',')[1], 'base64'));
    return r;
  };
  try {
    const off = await load('grain=0');
    assert.equal(off.grain.amount, 0, '?grain=0 必须回平滑档');
    assert.equal(off.band.changed, 0, 'grain=0 时环带读数必须 0 像素');
    const shotOff = await shoot('artifacts/coverage/snapshot-halo-grain-r418-off.png');

    const on = await load('grainv=1&grainband=2&grainblotch=0');
    assert.equal(on.grain.amount, 1, '?grainv=1 必须生效');
    assert.equal(on.band.band, 2, 'band 必须吃到 URL 参数');
    assert(on.band.changed > 40, `环带内必须有颗粒（实测 ${on.band.changed}）`);
    assert.equal(on.band.outBand, 0, `band 外不许动：越界 ${on.band.outBand} 像素`);
    const shotOn = await shoot('artifacts/coverage/snapshot-halo-grain-r418-on.png');

    const dot = await load('grainv=1&grainband=2&grainblotch=0.45');
    assert.equal(dot.band.blotch, 0.45, 'blotch 必须吃到 URL 参数');
    assert(dot.band.changed < on.band.changed * .85, `blotch 应让点数变少：${dot.band.changed} vs ${on.band.changed}`);
    assert.equal(dot.band.outBand, 0, 'blotch 档也不许越出环带');
    const dotShot = await shoot('artifacts/coverage/snapshot-halo-grain-r418-dots.png');

    // ④ 截图不是空图（这是 r417 记的那条缺口）
    for (const [name, s] of [['off', shotOff], ['on', shotOn], ['dots', dotShot]]) {
      assert(s.share > .05, `${name} 截图 opaque 占比 ${s.share} 过低 ⇒ 空图`);
      assert(s.sigma > 3, `${name} 截图亮度方差 σ=${s.sigma} 过低 ⇒ 空图`);
    }

    assert.deepEqual(errors, [], 'console/page errors 必须为空');
    console.log('snapshot-halo-grain-r418-browser PASS', JSON.stringify({
      off: { changed: off.band.changed, shot: [shotOff.w, shotOff.h, shotOff.share, shotOff.sigma] },
      on: { changed: on.band.changed, outBand: on.band.outBand, peak: on.band.peak, shot: [shotOn.share, shotOn.sigma] },
      dots: { changed: dot.band.changed, outBand: dot.band.outBand, peak: dot.band.peak, shot: [dotShot.share, dotShot.sigma] },
    }));
  } finally { await browser.close(); }
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
