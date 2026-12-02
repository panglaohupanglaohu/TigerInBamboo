// r414: 真页面侧验收 —— ① 三层轮廓（黑线 / 亮边 / 外晕）在真实 World 64² 截图上真的画出来；
// ② 假彩色编码场（高度 → 蓝/品红/红/橙）四段都有像素。
// 判据读 GPU 渲染目标像素（预览画布是 WebGL，没有 2d 上下文），不看 exit code：
// 同色同态 A/B —— 关掉 layers 后近黑像素必须显著减少，否则就是常量假绿。
const { chromium } = require('playwright'), fs = require('fs'), assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1200 } }), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  try {
    await page.goto('http://localhost:8769/snapshot.html?darkdots=0', { waitUntil: 'load' });
    await page.waitForFunction(() => window.snapshotReview?.ready, null, { timeout: 60000 });
    const review = await page.evaluate(() => ({ size: snapshotReview.size, occupied: snapshotReview.occupied, vertices: snapshotReview.vertices, layers: snapshotReview.layers, falseColor: snapshotReview.falseColor }));
    assert.equal(review.size, 64);
    assert(review.occupied > 100, '真实 World 截图必须有内容');
    const L = review.layers;
    for (const k of ['body', 'dark', 'rim', 'halo']) assert(L[k] > 10, `真页面三层里的 ${k} 必须非空：${L[k]}`);
    assert(L.body > L.rim && L.rim > 0 && L.halo < L.body, `真实画面上本体像素应多于细边：${JSON.stringify(L)}`);
    const F = review.falseColor;
    assert(F, '假彩色编码场必须真的拍了一张');
    for (const k of ['blue', 'magenta', 'red', 'orange']) assert(F[k] > 50, `假彩色四段都要有像素：${k}=${F[k]}`);
    // GPU 侧 A/B：用受控输入（白色 + 沿 x 的 alpha 斜坡）证明 shader 的三层真的在画。
    // 真实截图不能拿「近黑像素」当判据 —— 地形顶点色本身就有大片暗区（off 档 21122 个），会假绿。
    const ab = await page.evaluate(async () => {
      const T = await import('three'), { snapshotMaterial } = await import('./src/world/island-snapshot.js');
      const n = 16, data = new Uint8Array(n * n * 4), plane = new Float32Array(n * n);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const t = Math.max(0, Math.min(1, (x - 5) / 6)), v = t * t * (3 - 2 * t), i = (y * n + x) * 4;
        data[i] = data[i + 1] = data[i + 2] = Math.round(v * 255); data[i + 3] = Math.round(v * 255); plane[y * n + x] = v;
      }
      const ramp = new T.DataTexture(data, n, n, T.RGBAFormat); ramp.minFilter = ramp.magFilter = T.LinearFilter; ramp.needsUpdate = true;
      const renderer = new T.WebGLRenderer({ alpha: true }), size = 256, scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, .1, 10);
      cam.position.z = 2; const mesh = new T.Mesh(new T.PlaneGeometry(2, 2)); scene.add(mesh); renderer.setSize(size, size);
      const shoot = (opts, tex) => {
        const m = snapshotMaterial(tex, opts), tgt = new T.WebGLRenderTarget(size, size);
        mesh.material = m; renderer.setRenderTarget(tgt); renderer.setClearColor(0, 0); renderer.render(scene, cam);
        const d = new Uint8Array(size * size * 4); renderer.readRenderTargetPixels(tgt, 0, 0, size, size, d);
        m.dispose(); tgt.dispose();
        let dark = 0, bright = 0, on = 0;
        for (let i = 0; i < d.length; i += 4) { const a = d[i + 3]; if (a < 8) continue; on++; const lum = (d[i] + d[i + 1] + d[i + 2]) / 3; if (lum < 60) dark++; else if (lum > 240) bright++; }
        return { dark, bright, on };
      };
      const off = shoot({ crisp: true }, ramp), on2 = shoot({ crisp: true, layers: true }, ramp);
      const real = shoot({ crisp: true, layers: true }, snapshotReview.texture);
      ramp.dispose(); mesh.geometry.dispose(); renderer.dispose();
      return { off, on: on2, real };
    });
    assert(ab.on.dark > 500, `受控输入上三层必须画出黑线：${ab.on.dark}`);
    assert(ab.off.dark < ab.on.dark / 4, `关掉 layers 后黑线必须消失：off ${ab.off.dark} vs on ${ab.on.dark}`);
    // 受控输入的斜坡刻意做得宽（6 个纹素横跨 256px），所以这里只能验「黑线存在且不是整片」；
    // 「细」由 node 侧孪生门禁量（三层总厚 2–8 px）。
    assert(ab.on.dark < ab.on.on * 0.6, `黑线不能铺满整片：dark ${ab.on.dark} / on ${ab.on.on}`);
    assert(ab.real.on > 1000, '真实截图套三层后仍必须画满内容');
    await page.screenshot({ path: 'artifacts/coverage/snapshot-layers-r414.png' });
    assert.equal(errors.length, 0, errors.join('\n'));
    fs.writeFileSync('artifacts/coverage/snapshot-layers-r414.json', JSON.stringify({ review, ab, errors }, null, 2));
    console.log('PASS snapshot three-layer contour + false-color encoding on the real World capture', { layers: L, falseColor: F, ab });
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
