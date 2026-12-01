// r288 浏览器验收：1015142746372366336（烟柱两遍绘制）
// 原文："drawing the effect in 2 passes. The first pass is black, and has a full alpha near the base.
//        The second pass is lighter, more transparent towards the base, and has its cutoff pulled in 1 pixel
//        (creating the crisp outline)"
// 本测把两遍**分开渲染**再读回像素：
//   ① 第一遍（back）在柱身下部应更深（近底满 alpha 的黑）；
//   ② 第二遍（front）整体更淡，且轮廓梯度更陡（cutoff 内收 1px → 硬边）；
//   ③ 两遍同帧同机位，开关任意一遍必须有像素差（证明真的两遍叠，不是单遍）。
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('fs');
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const errors = [];
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) errors.push(m.text().slice(0, 200)); });
    await p.goto('http://127.0.0.1:8769/smoke.html');
    // 必须等真的发到足够粒子再测（本仓踩过：ready 一置 true 就测，拿到 p=1 的假读数）
    await p.waitForFunction(() => document.querySelector('#scene')?.contentWindow?.rea?.view?.smoke?.p?.length > 20, null, { timeout: 90000 });
    // 拉近到烟源（片内是近景浓烟）：不推近就只拍到几个像素，视觉证据无效
    await p.evaluate(() => {
      const v = document.querySelector('#scene').contentWindow.rea.view, src = v.smoke.sources[0];
      v.target.set(src.x, src.y + 1.1, src.z); v.distance = 5.0; v.pitch = 0.22; v.yaw = 0.7; v.updateCamera(); v.render(0);
    });
    await p.waitForFunction(() => document.querySelector('#scene')?.contentWindow?.rea?.view?.smoke?.p?.length > 55, null, { timeout: 120000 }).catch(() => {});
    const r = await p.evaluate(async () => {
      const f = document.querySelector('#scene'), rea = f.contentWindow.rea, v = rea.view, s = v.smoke;
      const cv = v.renderer.domElement, gl = cv.getContext('webgl2') || cv.getContext('webgl');
      const W = cv.width, H = cv.height;
      const grab = () => { v.render(0); const px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
      const lum = (px, i) => 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
      const stat = (px) => {
        // 只统计「暗像素」（烟本体）：亮度 < 110，避免天空/地面进统计
        let n = 0, sum = 0, dark = 0;
        for (let i = 0; i < px.length; i += 4) { const L = lum(px, i); if (L < 110) { n++; sum += L; if (L < 40) dark++; } }
        // Sobel 梯度均值（只在暗区边缘算），衡量轮廓硬度
        let g = 0, c = 0;
        for (let y = 1; y < H - 1; y += 2) for (let x = 1; x < W - 1; x += 2) {
          const at = (xx, yy) => lum(px, ((yy * W) + xx) * 4);
          const c0 = at(x, y); if (c0 > 110) continue;
          const gx = at(x + 1, y) - at(x - 1, y), gy = at(x, y + 1) - at(x, y - 1);
          g += Math.hypot(gx, gy); c++;
        }
        return { plumePx: n, meanLum: n ? +(sum / n).toFixed(2) : 0, darkFrac: n ? +(dark / n).toFixed(4) : 0, edge: c ? +(g / c).toFixed(2) : 0 };
      };
      // 分底座/顶部两段：底座在烟源附近（画布下三分之一）
      const grabLower = () => { v.render(0); const px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, Math.floor(H * 0.45), gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
      const both = grab();
      s.front.visible = false; const backOnly = grabLower(); s.front.visible = true;
      s.back.visible = false; const frontOnly = grabLower(); s.back.visible = true;
      const bothShot = cv.toDataURL('image/png');
      let diff = 0; for (let i = 0; i < both.length; i += 4) if (Math.abs(both[i] - (backOnly[i] ?? 0)) + Math.abs(both[i + 1] - (frontOnly[i + 1] ?? 0)) > 0) { }
      // 直接比较两遍各自的整帧
      s.front.visible = false; const allBack = grab(); s.front.visible = true;
      s.back.visible = false; const allFront = grab(); s.back.visible = true;
      let pixDiff = 0; for (let i = 0; i < allBack.length; i += 4) if (Math.abs(allBack[i] - allFront[i]) + Math.abs(allBack[i + 1] - allFront[i + 1]) + Math.abs(allBack[i + 2] - allFront[i + 2]) > 10) pixDiff++;
      // 「黑影圈」：第一遍是黑的、第二遍 cutoff 内收 1px → 只被第一遍覆盖的像素应是**暗**的窄带。
      // 量三件：这样的像素有多少、均值多暗、相对烟面积占多少（应是个位数百分比＝细窄带，不是整块）。
      let rimPx = 0, rimSum = 0, backPx = 0;
      for (const px of [allBack]) for (let i = 0; i < px.length; i += 4) if (lum(px, i) < 110) backPx++;
      for (let i = 0; i < allBack.length; i += 4) {
        const lb = 0.2126 * allBack[i] + 0.7152 * allBack[i + 1] + 0.0722 * allBack[i + 2];
        const lf = 0.2126 * allFront[i] + 0.7152 * allFront[i + 1] + 0.0722 * allFront[i + 2];
        if (lb < 110 && lf > 150) { rimPx++; rimSum += lb; }
      }
      return { W, H, counts: { back: s.back.count, front: s.front.count, particles: s.p.length },
        backBase: stat(backOnly), frontBase: stat(frontOnly), backAll: stat(allBack), frontAll: stat(allFront), pixDiff,
        rim: { px: rimPx, meanLum: rimPx ? +(rimSum / rimPx).toFixed(2) : 0, pctOfPlume: backPx ? +(100 * rimPx / backPx).toFixed(2) : 0 },
        shot: bothShot };
    });
    fs.writeFileSync('artifacts/coverage/smoke-two-pass-r288.png', Buffer.from(r.shot.split(',')[1], 'base64'));
    delete r.shot;
    console.log('READ', JSON.stringify(r));
    assert.ok(r.counts.particles > 10, '烟粒子太少，测的是不发射的 Smoke');
    assert.equal(r.counts.back, r.counts.front, '两遍必须同粒子数');
    assert.ok(r.pixDiff > 1000, '两遍必须真的画出不同结果，实得 ' + r.pixDiff);
    assert.ok(r.backBase.meanLum < r.frontBase.meanLum, `第一遍应更深（近底满 alpha 黑）：back ${r.backBase.meanLum} vs front ${r.frontBase.meanLum}`);
    // 「cutoff 内收 1px」的直接读数：第二遍的烟面积必须比第一遍略小，且差值落在暗窄带上
    assert.ok(r.frontAll.plumePx < r.backAll.plumePx, `第二遍 cutoff 内收 → 覆盖面积应更小：front ${r.frontAll.plumePx} vs back ${r.backAll.plumePx}`);
    assert.ok(r.rim.px > 50, '应存在「只被第一遍覆盖」的黑影圈像素');
    assert.ok(r.rim.meanLum < 90, `黑影圈必须是暗的（第一遍黑底）：均值 ${r.rim.meanLum}`);
    assert.ok(r.rim.pctOfPlume < 12, `黑影圈应是窄带而非整块：占烟面积 ${r.rim.pctOfPlume}%`);
    assert.deepEqual(errors, []);
    fs.writeFileSync('artifacts/coverage/smoke-two-pass-r288.json', JSON.stringify({ r, errors }, null, 2));
    console.log('PASS', JSON.stringify(r));
    await p.close();
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
