// r416 · 911913981731885056 f0002 黑菱形底板 —— 真页面 + 真 GPU 验收。
// 判据不读 exit code：把「底板 + 贴片」渲到 256² 渲染目标，数①整块菱形的包围盒 ②贴片（纯白）的包围盒，
// 两者之比必须 = 1.292（片内 141/109 = 1.2936）；③负对照：底板隐藏后，贴片外不许有任何像素。
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('fs');
const OUT = 'artifacts/coverage/snapshot-plate-r416.png';
(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1500, height: 1500 } }), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  try {
    await page.goto('http://localhost:8769/snapshot.html?darkdots=0', { waitUntil: 'load' });
    await page.waitForFunction(() => window.snapshotReview?.ready, null, { timeout: 90000 });
    const geo = await page.evaluate(() => ({ ...window.snapshotPlate }));
    assert.equal(geo.inset, .113);
    assert(Math.abs(geo.scale - 141 / 109) < .005, `页面底板比例必须贴近片内：${geo.scale}`);

    const ab = await page.evaluate(async () => {
      const T = await import('three');
      const S = await import('./src/world/island-snapshot.js');
      const n = 256, renderer = new T.WebGLRenderer({ alpha: true });
      renderer.setSize(n, n);
      const scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, .1, 10); cam.position.z = 2;
      const PATCH = 1.05;   // 相机视野 ±1：贴片转 45° 后包围盒 1.49、底板 1.92，都在框内（2.0 会被裁掉 ⇒ 比例读成 1.0）
      const plate = S.createSnapshotPlate({ size: PATCH });                  // 黑菱形底板（旋转 45°）
      const patch = new T.Mesh(new T.PlaneGeometry(PATCH, PATCH), new T.MeshBasicMaterial({ color: 0xffffff }));
      patch.rotation.z = Math.PI / 4; patch.renderOrder = 0;                 // 贴片跟着转 ⇒ 也是菱形
      scene.add(plate); scene.add(patch);
      const shoot = () => {
        const tgt = new T.WebGLRenderTarget(n, n); renderer.setRenderTarget(tgt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam);
        const d = new Uint8Array(n * n * 4); renderer.readRenderTargetPixels(tgt, 0, 0, n, n, d); tgt.dispose(); return d;
      };
      const bbox = (d, pred) => { let x0 = n, x1 = -1, y0 = n, y1 = -1, c = 0; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; if (!pred(d, i)) continue; c++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { c, w: x1 - x0 + 1, h: y1 - y0 + 1 }; };
      const withPlate = shoot();
      const diamond = bbox(withPlate, (d, i) => d[i + 3] > 128);
      const patchBB = bbox(withPlate, (d, i) => d[i + 3] > 128 && d[i] > 200 && d[i + 1] > 200 && d[i + 2] > 200);
      const ring = diamond.c - patchBB.c;
      plate.visible = false;
      const noPlate = shoot();
      const lone = bbox(noPlate, (d, i) => d[i + 3] > 128);
      return { diamond, patch: patchBB, ring, lone, ratioW: diamond.w / patchBB.w, ratioH: diamond.h / patchBB.h, side: S.snapshotPlateGeometry(PATCH).side };
    });
    assert(ab.diamond.c > 20000 && ab.patch.c > 10000, `两个菱形都要有实体：diamond ${ab.diamond.c} / patch ${ab.patch.c}`);
    assert(ab.ring > 3000, `底板必须真的露在贴片外：${ab.ring} px`);
    assert(Math.abs(ab.ratioW - 141 / 109) < .04, `包围盒宽比必须贴近 1.2936：${ab.ratioW.toFixed(4)}`);
    assert(Math.abs(ab.ratioH - 141 / 109) < .04, `包围盒高比必须贴近 1.2936：${ab.ratioH.toFixed(4)}`);
    assert.equal(ab.lone.c, ab.patch.c, `负对照：隐藏底板后只剩贴片（${ab.lone.c} vs ${ab.patch.c}）`);
    assert(ab.lone.w < ab.diamond.w * .85, `负对照：没有底板时必须小一圈（${ab.lone.w} vs ${ab.diamond.w}）`);
    // 页面上真实画出来的那一格也要存在
    const shown = await page.evaluate(() => { const c = document.getElementById('plate'); return { w: c.width, h: c.height, vis: !!document.getElementById('plate-figure') }; });
    assert(shown.vis && shown.w > 0, '页面必须有底板预览格');
    await page.evaluate(() => { document.querySelectorAll('header,iframe').forEach(e => e.style.display = 'none'); const f = document.getElementById('plate-figure'); f.scrollIntoView(); });
    await page.locator('#plate-figure').screenshot({ path: OUT });
    assert(errors.length === 0, `页面不许有错误：${errors.join(' | ')}`);
    console.log(`PASS plate ring ${ab.ring} px · bbox ${ab.diamond.w}×${ab.diamond.h} vs patch ${ab.patch.w}×${ab.patch.h} ⇒ ratio ${ab.ratioW.toFixed(3)}/${ab.ratioH.toFixed(3)} (片内 1.2936) · 负对照 ${ab.lone.c} px`);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
