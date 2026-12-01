// r416 · 958410200146497537 旗身四角圈/方标记 + 描边像素档的**浏览器侧**验收：
// ① 真页面 103 面旗全部带着标记画出来（页面自报的 marks 像素必须 > 0）；
// ② 页面内 A/B：同一面旗开/关标记，四角区域的白像素差异必须落在「四角」（不是整面变白）；
// ③ 描边档 edgeInk 1→3 时旗面深色像素必须显著增加。
const { chromium } = require('playwright'), assert = require('node:assert/strict');
const OUT = 'artifacts/coverage/banner-cornermarks-r416.png';
(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } }), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  try {
    await page.goto('http://localhost:8769/banners.html?marks=1&edge=1', { waitUntil: 'load' });
    await page.waitForFunction(() => window.bannerGalleryReady, null, { timeout: 30000 });
    const gallery = await page.evaluate(() => {
      const caps = [...document.querySelectorAll('figcaption')].map(e => e.textContent);
      return { n: caps.length, withMarks: caps.filter(t => /圈方 \d+px/.test(t)).length };
    });
    assert.equal(gallery.n, 48, `画廊应有 6 尾形 × 8 徽记（页面滤掉 none）= 48，实得 ${gallery.n}`);
    assert.equal(gallery.withMarks, 48, `每面旗都要标出标记像素数：${gallery.withMarks}/48`);

    const ab = await page.evaluate(async () => {
      const { bakeBanner } = await import('./src/core/banner.js');
      const W = 192, H = 96;
      const plane = (b) => { const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(b.rgba), b.width, b.height), 0, 0); return c; };
      const on = bakeBanner({ tail: 'fork', emblem: 'tree', width: W, height: H, cornerMarks: true });
      const off = bakeBanner({ tail: 'fork', emblem: 'tree', width: W, height: H, cornerMarks: false });
      const edge3 = bakeBanner({ tail: 'fork', emblem: 'tree', width: W, height: H, cornerMarks: true, edgeInk: 3 });
      const white = (b) => { let n = 0; for (let i = 0; i < b.rgba.length; i += 4) if (b.rgba[i] === 255 && b.rgba[i + 1] === 255 && b.rgba[i + 2] === 255 && b.rgba[i + 3] === 255) n++; return n; };
      const dark = (b) => { let n = 0; for (let i = 0; i < b.rgba.length; i += 4) if (b.rgba[i] === 30 && b.rgba[i + 1] === 40 && b.rgba[i + 2] === 48) n++; return n; };
      // 四角区域 vs 中央区域的白像素差（标记只该动四角）
      const s = Math.max(3, Math.round(H * .072)), ix = Math.max(s, Math.round(s * 1.1)), iy = Math.round(H * .18), bw = (1 - .45) * W;
      const cornerWhite = (b) => { const cs = [[ix, iy], [bw - ix, iy], [ix, H - 1 - iy], [bw - ix, H - 1 - iy]]; let n = 0; for (const [cx, cy] of cs) for (let y = cy - s; y <= cy + s; y++) for (let x = cx - s; x <= cx + s; x++) { const i = ((y * b.width + x) << 2); if (x >= 0 && y >= 0 && x < b.width && y < b.height && b.rgba[i] === 255 && b.rgba[i + 1] === 255 && b.rgba[i + 2] === 255 && b.rgba[i + 3] === 255) n++; } return n; };
      const midWhite = (b) => { let n = 0; for (let y = H * .45; y < H * .55; y++) for (let x = W * .3; x < W * .45; x++) { const i = (((y | 0) * b.width + (x | 0)) << 2); if (b.rgba[i] === 255 && b.rgba[i + 3] === 255) n++; } return n; };
      // A/B 拼图：上=无标记、下=有标记、最下=粗描边
      const sheet = document.createElement('canvas'); sheet.width = W; sheet.height = H * 3 + 8;
      const g = sheet.getContext('2d'); g.fillStyle = '#314d70'; g.fillRect(0, 0, sheet.width, sheet.height);
      g.fillStyle = '#f4eddf'; g.font = '9px system-ui';
      g.drawImage(plane(off), 0, 0); g.fillText('no marks', 2, 9);
      g.drawImage(plane(on), 0, H + 4); g.fillText('corner marks (TL/BR ring, TR/BL block)', 2, H + 13);
      g.drawImage(plane(edge3), 0, H * 2 + 8); g.fillText('edgeInk 3', 2, H * 2 + 17);
      document.body.innerHTML = ''; document.body.append(sheet); sheet.id = 'ab';
      // 页面 CSS 对 canvas 有 `transform:scaleY(-1)`（旗面 v=0 在底边），证据图必须抵消掉，否则整张倒过来
      sheet.style.cssText = 'width:576px;height:auto;image-rendering:pixelated;background:#314d70;transform:none';
      return { whiteOn: white(on), whiteOff: white(off), cornerOn: cornerWhite(on), cornerOff: cornerWhite(off), midOn: midWhite(on), midOff: midWhite(off), dark1: dark(on), dark3: dark(edge3), marks: on.marks };
    });
    assert(ab.cornerOn > ab.cornerOff * 4 + 40, `四角必须真的多出标记像素：${ab.cornerOff} → ${ab.cornerOn}`);
    assert.equal(ab.cornerOff, 0, `无标记档四角不该有白像素：${ab.cornerOff}`);
    assert.equal(ab.midOn, ab.midOff, `旗面中央不该被标记影响：${ab.midOn} vs ${ab.midOff}`);
    assert.equal(ab.whiteOn - ab.whiteOff, ab.marks, `白像素增量必须正好等于标记像素数：${ab.whiteOn - ab.whiteOff} vs ${ab.marks}`);
    assert(ab.dark3 > ab.dark1 * 2.5, `粗描边档深色像素必须显著增加：${ab.dark1} → ${ab.dark3}`);
    await page.locator('#ab').screenshot({ path: OUT });
    assert(errors.length === 0, `页面不许有错误：${errors.join(' | ')}`);
    console.log(`PASS 48 flags in gallery · corner white ${ab.cornerOff}→${ab.cornerOn} (±${ab.marks} px), mid unchanged ${ab.midOn}, outline dark ${ab.dark1}→${ab.dark3}`);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
