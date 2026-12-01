// 1305948413872267265 · "cast shadows … quite subtle and soft"（r300 补的 subtle 一档）
//
// 这一档的来历：three r160 没有 `DirectionalLight.shadow.intensity`（r165 才有），
// 光循环里 `directLight.color *= getShadow(...)` 的遮挡度没有强度项可乘。所以在 shader 里
// 把遮挡度朝 1.0 插值（`src/light/shadow-soften.js`），并在两条投影路径上接同一个 uniform：
//   地形/建筑主材质（lights_fragment_begin 里的 getShadow）
//   水面接影器 ShadowMaterial（shadowmask_pars_fragment 里的 getShadowMask）
//
// 验收四件事：
//   1) 补丁真的落地（不是死参数）：三个 chunk 的命中数都要 > 0；
//   2) 力度单调：soften 越大，投影越浅（暗部保持率 0 < 0.35 < 0.65），soften=1 时投影彻底消失；
//   3) 默认是恒等：soften=0 与不传参数逐像素一致（不能偷偷改现有画面）；
//   4) 水面那条路也吃到同一个 uniform（同一个 soften 下水面影子的减淡方向与地面一致）。
const { chromium } = require('playwright'), fs = require('fs'), assert = require('node:assert/strict');

(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const p = await b.newPage({ viewport: { width: 1000, height: 800 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) errors.push(m.text()); });
  try {
    await p.goto('http://localhost:8769/index.html?scene=town&grid=quad');
    await p.waitForFunction(() => window.rea?.view?.mesh?.geometry?.attributes?.position?.count > 1000, null, { timeout: 60000 });
    await p.waitForTimeout(1200);

    const r = await p.evaluate(async () => {
      const { view: v } = rea, T = await import('three');
      const { shadowSoftenStatus } = await import('/src/light/shadow-soften.js');

      const W = 640, H = 480;
      const rt = new T.WebGLRenderTarget(W, H);
      const buf = () => {
        v.renderer.setRenderTarget(rt);
        v.renderer.render(v.scene, v.camera);
        const a = new Uint8Array(W * H * 4);
        v.renderer.readRenderTargetPixels(rt, 0, 0, W, H, a);
        v.renderer.setRenderTarget(null);
        return a;
      };
      const lum = (a) => { const o = new Float32Array(W * H); for (let i = 0, j = 0; i < a.length; i += 4, j++) o[j] = 0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2]; return o; };
      const diffCount = (a, b, t = 3) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > t) n++; return n; };
      const png = (a) => {
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        const ctx = c.getContext('2d'), img = ctx.createImageData(W, H);
        for (let y = 0; y < H; y++) img.data.set(a.subarray(y * W * 4, (y + 1) * W * 4), (H - 1 - y) * W * 4);
        ctx.putImageData(img, 0, 0);
        return c.toDataURL('image/png').split(',')[1];
      };

      // 同机位：把镜头推近到有投影的院子
      v.setDebug('shadows', true);
      v.distance = 15; v.pitch = 0.5; v.yaw = Math.PI * 0.22; v.updateCamera();
      v.requestShadowUpdate(); v.render(0.016);

      // --- 参照帧：完全不投影（sun.castShadow=false）。用它算"暗部保持率"：
      //     保持率 = 投影处亮度 / 同一像素无影时的亮度。1 = 看不见影子，0 = 全黑。
      const noShadow = () => { v.sun.castShadow = false; v.requestShadowUpdate(); const a = buf(); v.sun.castShadow = true; v.requestShadowUpdate(); return a; };
      const litRef = noShadow();
      const litL = lum(litRef);

      const retention = (soften) => {
        v.setSoftShadow(soften); v.requestShadowUpdate();
        const a = buf(), l = lum(a);
        let sumS = 0, sumL = 0, n = 0, minRatio = 9;
        for (let i = 0; i < l.length; i++) {
          // 只统计"有影 vs 无影"差别明显的像素：这些像素才是被投影覆盖的地面/墙
          if (litL[i] - l[i] > 6 && litL[i] > 40) { sumS += l[i]; sumL += litL[i]; n++; const q = l[i] / litL[i]; if (q < minRatio) minRatio = q; }
        }
        return { soften, shadedPx: n, lit: +(sumL / n).toFixed(1), dark: +(sumS / n).toFixed(1), retention: +(sumS / sumL).toFixed(3), floor: +minRatio.toFixed(3), png: png(a) };
      };

      const s0 = retention(0);
      const s35 = retention(0.35);
      const s65 = retention(0.65);
      const s100 = retention(1.0);
      v.setSoftShadow(0);

      // --- 水面那条路：同一帧里把 ShadowMaterial 的 opacity 与 soften 一起看
      const catcher = v.shadowCatcher.material;
      const waterPath = {
        hasHook: typeof catcher.onBeforeCompile === 'function',
        sharesUniform: (() => { let ok = false; catcher.onBeforeCompile({ uniforms: new Proxy({}, { set: (o, k, val) => { if (k === 'uShadowSoften') ok = val === v.shadowSoften.uniform; o[k] = val; return true; } }) }); return ok; })(),
        opacity: catcher.opacity,
      };

      // --- 独立小场景：同一份补丁分别在「MeshStandard 地形路」和「ShadowMaterial 水面路」上量
      //     量法用差分成对帧（castShadow 开/关），不去猜画面上哪块是地面、哪块是背景 ——
      //     上一版就是因为把深色背景（0x223344 → lum 47.9）当成"影子最深处"，三个 soften 读出一模一样的数。
      const miniProbe = (kind, soften) => {
        const canvas = document.createElement('canvas'); canvas.width = 320; canvas.height = 240;
        const r2 = new T.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
        r2.outputColorSpace = T.SRGBColorSpace; r2.toneMapping = T.NoToneMapping;
        r2.shadowMap.enabled = true; r2.shadowMap.type = T.PCFShadowMap;
        const sc = new T.Scene(); sc.background = new T.Color(0x101820);
        const cam = new T.PerspectiveCamera(38, 320 / 240, 0.1, 100); cam.position.set(0, 11, 8); cam.lookAt(0, 0, 0);
        const uni = v.shadowSoften; const prev = uni.value; uni.value = soften;
        if (kind === 'ground') {
          const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
          m.onBeforeCompile = (s) => { s.uniforms.uShadowSoften = uni; };
          const g = new T.Mesh(new T.PlaneGeometry(24, 24), m);
          g.rotation.x = -Math.PI / 2; g.receiveShadow = true; sc.add(g);
        } else {
          const w = new T.Mesh(new T.PlaneGeometry(24, 24), new T.MeshBasicMaterial({ color: 0x2a5f74 }));
          w.rotation.x = -Math.PI / 2; sc.add(w);
          const m = new T.ShadowMaterial({ opacity: 0.2, depthWrite: false });
          m.onBeforeCompile = (s) => { s.uniforms.uShadowSoften = uni; };
          const c = new T.Mesh(new T.PlaneGeometry(24, 24), m);
          c.rotation.x = -Math.PI / 2; c.position.y = 0.002; c.receiveShadow = true; sc.add(c);
        }
        const box = new T.Mesh(new T.BoxGeometry(2.4, 5, 2.4), new T.MeshStandardMaterial({ color: 0xdddddd, roughness: 1 }));
        box.position.set(-1.2, 2.5, 0); box.castShadow = true; sc.add(box);
        const sun = new T.DirectionalLight(0xffffff, 2.2); sun.position.set(-4, 13, 5);
        sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
        const s2 = 12; Object.assign(sun.shadow.camera, { left: -s2, right: s2, top: s2, bottom: -s2, near: 0.5, far: 60 });
        sun.shadow.camera.updateProjectionMatrix(); sun.shadow.radius = 4; sun.shadow.bias = -0.0005; sc.add(sun);
        sc.add(new T.AmbientLight(0xffffff, 0.9));
        const grab = () => {
          r2.render(sc, cam);
          const px = new Uint8Array(320 * 240 * 4); const gl = r2.getContext();
          gl.readPixels(0, 0, 320, 240, gl.RGBA, gl.UNSIGNED_BYTE, px);
          return px;
        };
        sun.castShadow = false; const noS = grab();
        sun.castShadow = true; r2.shadowMap.needsUpdate = true; const withS = grab();
        let sumS = 0, sumL = 0, n = 0;
        for (let i = 0; i < noS.length; i += 4) {
          const l0 = 0.299 * noS[i] + 0.587 * noS[i + 1] + 0.114 * noS[i + 2];
          const l1 = 0.299 * withS[i] + 0.587 * withS[i + 1] + 0.114 * withS[i + 2];
          if (l0 - l1 > 3 && l0 > 30) { sumS += l1; sumL += l0; n++; }
        }
        r2.dispose(); uni.value = prev;
        return { soften, shadedPx: n, lit: n ? +(sumL / n).toFixed(1) : null, dark: n ? +(sumS / n).toFixed(1) : null, retention: n ? +(sumS / sumL).toFixed(3) : 1 };
      };
      const mini = {
        g0: miniProbe('ground', 0), g65: miniProbe('ground', 0.65),
        w0: miniProbe('water', 0), w65: miniProbe('water', 0.65), w100: miniProbe('water', 1.0),
      };

      // 默认恒等：soften=0 两帧渲染应完全一致（同一 uniform 值，无抖动）
      const a1 = (v.setSoftShadow(0), buf()), a2 = buf();
      const stable = diffCount(a1, a2, 0);

      return {
        patch: shadowSoftenStatus(),
        defaultSoften: v.shadowSoften.value,
        town: [s0, s35, s65, s100].map(({ png, ...x }) => x),
        waterPath, mini,
        stableFrames: stable,
        shots: { a: s0.png, b: s65.png },
      };
    });

    fs.writeFileSync('artifacts/coverage/shadow-soften-r300-a.png', Buffer.from(r.shots.a, 'base64'));
    fs.writeFileSync('artifacts/coverage/shadow-soften-r300-b.png', Buffer.from(r.shots.b, 'base64'));

    // 页内入口 + 页外直达（?soften=）
    const ui = await p.evaluate(() => {
      const el = document.querySelector('#environment-shadow-soften');
      if (!el) return { exists: false };
      el.value = '0.65'; el.dispatchEvent(new Event('input', { bubbles: true }));
      return { exists: true, uniform: rea.view.shadowSoften.value, out: document.querySelector('#environment-shadow-soften-value').value };
    });
    await p.goto('http://localhost:8769/index.html?scene=town&grid=quad&soften=0.65');
    await p.waitForFunction(() => window.rea?.view?.mesh?.geometry?.attributes?.position?.count > 1000, null, { timeout: 60000 });
    const urlSoften = await p.evaluate(() => rea.view.shadowSoften.value);

    console.log(JSON.stringify({
      patch: r.patch, defaultSoften: r.defaultSoften, town: r.town,
      waterPath: r.waterPath, mini: r.mini, stableFrames: r.stableFrames, ui, urlSoften,
    }, null, 2));

    // 1) 补丁落地：三个 chunk 都命中，否则就是一个假旋钮
    assert.ok(r.patch.helper, 'shadowmap_pars_fragment 应追加 townSoftenShadow 助手');
    assert.ok(r.patch.lightsBegin >= 1, `lights_fragment_begin 里应包住 directinal getShadow，命中 ${r.patch.lightsBegin}`);
    assert.ok(r.patch.mask, 'shadowmask_pars_fragment 的 getShadowMask 应过一遍 soften（水面路径）');

    // 2) 默认恒等 + 稳定
    assert.equal(r.defaultSoften, 0, '默认 soften 必须是 0（不改现有画面）');
    assert.equal(r.stableFrames, 0, `同一 soften 下两帧应完全一致，实际差 ${r.stableFrames} 像素`);

    // 3) 力度单调、方向正确：soften 越大，暗部越亮
    assert.ok(r.town[0].shadedPx > 2000, `应量到足够的投影像素，实际 ${r.town[0].shadedPx}`);
    assert.ok(r.town[0].retention < 0.95, `默认档的影子应该真的压暗地面，实际保持率 ${r.town[0].retention}`);
    assert.ok(r.town[1].retention > r.town[0].retention + 0.01, `0.35 应比 0 浅：${r.town[0].retention} → ${r.town[1].retention}`);
    assert.ok(r.town[2].retention > r.town[1].retention + 0.01, `0.65 应比 0.35 浅：${r.town[1].retention} → ${r.town[2].retention}`);
    // soften=1 时投影应当"整块消失"，于是没有像素落进「有影/无影差 > 6」的判据里 → shadedPx=0 等于保持率 1
    assert.ok(r.town[3].shadedPx === 0 || r.town[3].retention > 0.985, `soften=1 时投影应基本消失，实际 ${JSON.stringify(r.town[3])}`);
    assert.ok(r.town[1].floor > r.town[0].floor, `影子最深处也要跟着变浅：${r.town[0].floor} → ${r.town[1].floor}`);

    // 4) 水面那条路：材质确实接了同一个 uniform，且随 soften 一起变浅
    assert.ok(r.waterPath.hasHook, 'ShadowMaterial 应有 onBeforeCompile 钩子');
    assert.ok(r.waterPath.sharesUniform, 'ShadowMaterial 应接到 view 的同一个 uShadowSoften uniform');
    assert.ok(r.mini.w0.shadedPx > 500, `水面接影应该真的压暗水面，实际只量到 ${r.mini.w0.shadedPx} 像素`);
    assert.ok(r.mini.w0.retention < 0.99, `水面影子默认应该有深度，实际保持率 ${r.mini.w0.retention}`);
    assert.ok(r.mini.w65.retention > r.mini.w0.retention + 0.02, `水面影子 0.65 应变浅：${r.mini.w0.retention} → ${r.mini.w65.retention}`);
    assert.ok(r.mini.w100.shadedPx === 0 || r.mini.w100.retention > 0.99, `soften=1 水面影子应消失：${JSON.stringify(r.mini.w100)}`);
    assert.ok(r.mini.g65.retention > r.mini.g0.retention + 0.05, `地形路 0.65 应变浅：${r.mini.g0.retention} → ${r.mini.g65.retention}`);

    // 5) 入口：页内滑杆与 ?soften= 都能改到同一个 uniform
    assert.ok(ui.exists, '环境面板应有「投影减淡」滑杆（否则这档只有调试台能碰）');
    assert.equal(ui.uniform, 0.65, `滑杆应改到 view.shadowSoften，实际 ${ui.uniform}`);
    assert.equal(urlSoften, 0.65, `?soften=0.65 应直达该档，实际 ${urlSoften}`);

    assert.deepEqual(errors, []);
    console.log('PASS shadow-soften');
  } finally {
    await b.close();
  }
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
