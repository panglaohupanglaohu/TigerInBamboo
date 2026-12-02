// r415: 真页面侧验收 911913981731885056 剩下的两条显示档 —— ① f0006 粗描边（3–4 px）；② f0008 贴片外模糊光圈。
// 判据不读 exit code：① 拿真实 World 截图的 alpha 场量「黑线全宽」（细档 0.15 vs 粗档 0.45 纹素）；
// ② 在 GPU 上把发光层单独渲染到渲染目标，数「贴图内但本体轮廓外」的亮像素 —— 不模糊时必须为 0。
const { chromium } = require('playwright'), fs = require('fs'), assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1500, height: 1400 } }), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  try {
    await page.goto('http://localhost:8769/snapshot.html?darkdots=0', { waitUntil: 'load' });
    await page.waitForFunction(() => window.snapshotReview?.ready, null, { timeout: 90000 });
    const review = await page.evaluate(() => ({ size: snapshotReview.size, occupied: snapshotReview.occupied, edges: snapshotReview.edges, glow: { ...snapshotReview.glow, hasTexture: !!snapshotReview.glowTexture } }));
    assert.equal(review.size, 64);
    assert(review.occupied > 100, '真实 World 截图必须有内容');
    const E = review.edges;
    for (const k of ['thin', 'thick']) for (const b of ['dark', 'rim', 'halo']) assert(E[k][b] > 0, `${k} 档的 ${b} 必须非空：${E[k][b]}`);
    assert(E.thick.dark > E.thin.dark * 1.25, `粗描边档必须真的更粗：thin ${E.thin.dark} → thick ${E.thick.dark}`);
    assert(E.thick.rowWidthPx >= 2 && E.thick.rowWidthPx <= 8, `粗档黑线全宽应在 2–8 px（片内 3–4）：${E.thick.rowWidthPx}`);
    assert(E.thin.rowWidthPx > 0 && E.thick.rowWidthPx > E.thin.rowWidthPx, `细→粗行宽必须递增：${E.thin.rowWidthPx} → ${E.thick.rowWidthPx}`);
    const G = review.glow;
    assert(G.hasTexture, '发光纹理必须真的建出来');
    assert(G.outside > 200, `光圈必须溢出到轮廓外：${G.outside} 像素`);
    assert(G.outsideEnergy > 10, `轮廓外能量必须 > 0：${G.outsideEnergy}`);
    assert(G.outsideShare > 0.05 && G.outsideShare < 0.9, `外圈占比应在合理区间（不是整片发亮）：${G.outsideShare.toFixed(3)}`);
    // GPU 侧 A/B：同一张贴图，一次用原始硬边 alpha、一次用 blur 后的场，发光层渲染到目标上数「轮廓外的亮像素」
    const ab = await page.evaluate(async () => {
      const T = await import('three');
      const S = await import('./src/world/island-snapshot.js');
      const tex = snapshotReview.texture, size = snapshotReview.size;
      const alpha = window.__glowAlpha, blur = window.__glowBlur;
      if (!alpha || !blur) throw new Error('页面必须暴露 __glowAlpha / __glowBlur');
      const renderer = new T.WebGLRenderer({ alpha: true }), n = 256;
      renderer.setSize(n, n);
      const scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, .1, 10); cam.position.z = 2;
      const mesh = new T.Mesh(new T.PlaneGeometry(2, 2)); scene.add(mesh);
      const shoot = (material) => {
        const tgt = new T.WebGLRenderTarget(n, n);
        mesh.material = material; renderer.setRenderTarget(tgt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam);
        const d = new Uint8Array(n * n * 4); renderer.readRenderTargetPixels(tgt, 0, 0, n, n, d);
        tgt.dispose(); return d;
      };
      // 本体轮廓（crisp）用来判「外面」，发光层用 raw / blurred 两张场
      const patchMat = S.snapshotMaterial(tex, { crisp: true });
      const patch = shoot(patchMat);
      const texRaw = S.snapshotFieldTexture(alpha, size), texBlur = S.snapshotFieldTexture(blur, size), glowRawMat = S.snapshotGlowMaterial(texRaw, { gain: 1 });
      glowRawMat.uniforms.map.value = texRaw; const gRaw = shoot(glowRawMat);
      glowRawMat.uniforms.map.value = texBlur; const gBlur = shoot(glowRawMat);
      const count = (g, p) => { let c = 0; for (let i = 0; i < g.length; i += 4) if (g[i + 3] > 6 && p[i + 3] < 8) c++; return c; };
      const out = { raw: count(gRaw, patch), blurred: count(gBlur, patch), patchPixels: (() => { let c = 0; for (let i = 3; i < patch.length; i += 4) if (patch[i] > 128) c++; return c; })() };
      patchMat.dispose(); glowRawMat.dispose(); texRaw.dispose(); texBlur.dispose(); mesh.geometry.dispose(); renderer.dispose();
      return out;
    });
    assert(ab.patchPixels > 500, `本体必须有实心像素：${ab.patchPixels}`);
    assert(ab.blurred > 150, `模糊场必须在轮廓外点亮像素：${ab.blurred}`);
    assert(ab.raw < ab.blurred * 0.2, `不模糊时轮廓外必须几乎为零（否则判据没有区分力）：raw ${ab.raw} vs blurred ${ab.blurred}`);
    await page.screenshot({ path: 'artifacts/coverage/snapshot-glow-r415.png', fullPage: false });
    assert.equal(errors.length, 0, errors.join('\n'));
    fs.writeFileSync('artifacts/coverage/snapshot-glow-r415.json', JSON.stringify({ review, ab }, null, 2));
    console.log('PASS snapshot thick stroke + outer glow on the real World capture', { edges: { thin: E.thin, thick: E.thick }, glow: { outside: G.outside, share: +G.outsideShare.toFixed(3), energy: +G.outsideEnergy.toFixed(1) }, ab });
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
