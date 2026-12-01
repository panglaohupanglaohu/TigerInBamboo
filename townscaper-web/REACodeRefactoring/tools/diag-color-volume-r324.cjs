// r324 诊断：color-volume-features 的「跨重载 hash 不一致（5585px）」到底由长序列里哪一步留下。
// 口径：同一页先用与跨重载段**完全相同**的裸态（只关 surfaceShadow/shrubtex/cloudshadow + pop 过期 + 隐藏动态层）渲一张 H0，
// 再按主测试的顺序逐步施加操作，每步后重渲并报 (diff vs H0, hash)。若某步把 hash 永久改掉，它就是残差源。
// 不写测试、不改 src；输出 artifacts/coverage/_diag-color-volume-r324.json
const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1400, height: 950 } });
    await p.goto('http://localhost:8769/index.html?scene=fusion&punch=0', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.rea?.view?.worldMesh?.geometry?.attributes?.aField?.count > 0, null, { polling: 100, timeout: 60000 });

    const out = await p.evaluate(async () => {
      const { world, view } = window.rea;
      const T = await import('three');
      const renderer = view.renderer;
      const W = 640, H = 400, rt = new T.WebGLRenderTarget(W, H), old = renderer.getRenderTarget();
      const hidden = [];
      const hide = () => { for (const ch of view.scene.children) if (ch !== view.mesh && !ch.isLight && ch !== view.sun.target && ch.visible) { ch.visible = false; hidden.push(ch); } };
      const render = () => { renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(rt); renderer.render(view.scene, view.camera); const a = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, a); renderer.setRenderTarget(old); return a; };
      const diffN = (a, b2) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b2[i] || a[i + 1] !== b2[i + 1] || a[i + 2] !== b2[i + 2]) n++; return n; };
      const hash = async (a) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', a.buffer))].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 12);
      const settle = async (n = 12) => { let prev = render(); for (let i = 0; i < n; i++) { await new Promise((r) => setTimeout(r, 250)); const cur = render(); if (diffN(prev, cur) === 0) break; prev = cur; } return prev; };

      hide();
      view.setDebug('surfaceshadow', false); view.setDebug('shrubtex', false); view.setDebug('cloudshadow', false);
      view.pop.uniforms.uPops.value.forEach((v) => { v.w = -1e9; });
      const h0 = await settle(40);

      const base = {
        ground: { h: [.22, .38], s: [.4, .7], l: [.3, .6] },
        roof: { h: [.02, .08], s: [.5, .85], l: [.4, .7] },
        cliff: { h: [.58, .66], s: [.05, .2], l: [.35, .55] },
      };
      const RED = { h: [0, 0], s: [1, 1], l: [.5, .5] }, GREEN = { h: [.333, .333], s: [1, 1], l: [.5, .5] };
      const withVol = (k, v) => { const m = { ...base }; m[k] = v; return m; };
      const shot = (map, opts) => { view.setFeatureColorVolumes(map); return render(); };

      const steps = [];
      const record = async (label) => { const a = render(); steps.push({ label, diffVsH0: diffN(h0, a), hash: await hash(a) }); return a; };

      await record('00-bare');
      // 1) 主测试第一步：包 onBeforeCompile + needsUpdate（只为捕获 shader，但会触发重编译）
      {
        let captured = null; const orig = view.material.onBeforeCompile;
        view.material.onBeforeCompile = (s) => { orig(s); captured = s; };
        view.material.needsUpdate = true;
        render();
        await record('01-onBeforeCompile-wrap');
        view.material.onBeforeCompile = orig;
        view.material.needsUpdate = true;
        await settle();
        await record('02-onBeforeCompile-unwrap');
      }
      // 2) 特征掩膜扫描（RED/GREEN 各三次）
      for (const f of ['ground', 'roof', 'cliff']) { shot(withVol(f, RED)); shot(withVol(f, GREEN)); }
      await record('03-mask-sweep');
      // 3) mode-3 开关
      view.setFeatureColorVolumes(base);
      shot(null); shot(base);
      await record('04-mode3-cycle');
      // 4) 隔离探针
      const probe = { roof: { h: [.55, .62], s: [.6, .9], l: [.3, .5] }, cliff: { h: [.95, .02], s: [.7, .95], l: [.35, .6] }, ground: { h: [.75, .85], s: [.3, .6], l: [.5, .75] } };
      for (const f of ['roof', 'cliff', 'ground']) shot(withVol(f, probe[f]));
      shot(base);
      await record('05-isolation-probes');
      // 5) textureonly + steps（最可疑：改 defines / 材质重编）
      view.setDebug('textureonly', true);
      shot(base); shot(base, { steps: 4 }); shot(base, { steps: 12 });
      await record('06-textureonly-on');
      view.setDebug('textureonly', false);
      await settle();
      await record('07-textureonly-off');
      // 6) 默认态复核：还原三个调制器
      view.groundSurfaceShadow.set({ strength: 1, receivers: 'all' });
      view.setDebug('shrubtex', true); view.setDebug('cloudshadow', true);
      await settle();
      view.setDebug('surfaceshadow', false); view.setDebug('shrubtex', false); view.setDebug('cloudshadow', false);
      await settle();
      await record('08-mods-restored-then-neutral');
      // 7) 收尾 setFeatureColorVolumes(null) → 再回 base
      shot(null); await record('09-volumes-null');
      shot(base); await record('10-volumes-base-again');

      renderer.setRenderTarget(old); rt.dispose(); hidden.forEach((ch) => { ch.visible = true; });
      return {
        steps, camera: { yaw: view.yaw, pitch: view.pitch, dist: view.dist ?? null },
        worldVersion: world.version, seedSalt: view.matUniforms?.uSeed?.value ?? null,
      };
    });

    // 再来一次整页重载，取「裸态」hash，确认它与第 00 步相等（跨重载口径本身是否成立）
    await p.goto('about:blank');
    await p.goto('http://localhost:8769/index.html?scene=fusion&punch=0', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.rea?.view?.worldMesh?.geometry?.attributes?.aField?.count > 0, null, { polling: 100, timeout: 60000 });
    const bare = await p.evaluate(async () => {
      const { view } = window.rea; const T = await import('three'); const renderer = view.renderer;
      const W = 640, H = 400, rt = new T.WebGLRenderTarget(W, H), old = renderer.getRenderTarget();
      for (const ch of view.scene.children) if (ch !== view.mesh && !ch.isLight && ch !== view.sun.target) ch.visible = false;
      const render = () => { renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(rt); renderer.render(view.scene, view.camera); const a = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, a); renderer.setRenderTarget(old); return a; };
      const diffN = (a, b2) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b2[i] || a[i + 1] !== b2[i + 1] || a[i + 2] !== b2[i + 2]) n++; return n; };
      view.setDebug('surfaceshadow', false); view.setDebug('shrubtex', false); view.setDebug('cloudshadow', false);
      view.pop.uniforms.uPops.value.forEach((v) => { v.w = -1e9; });
      let prev = render(), pv = window.rea.world.version, still = 0;
      for (let i = 0; i < 40; i++) { await new Promise((r) => setTimeout(r, 300)); const cur = render(); still = (window.rea.world.version === pv && diffN(prev, cur) === 0) ? still + 1 : 0; pv = window.rea.world.version; prev = cur; if (still >= 2) break; }
      const base = { ground: { h: [.22, .38], s: [.4, .7], l: [.3, .6] }, roof: { h: [.02, .08], s: [.5, .85], l: [.4, .7] }, cliff: { h: [.58, .66], s: [.05, .2], l: [.35, .55] } };
      view.setFeatureColorVolumes(base); const a = render();
      const hh = [...new Uint8Array(await crypto.subtle.digest('SHA-256', a.buffer))].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 12);
      renderer.setRenderTarget(old); rt.dispose();
      return { hash: hh, camera: { yaw: view.yaw, pitch: view.pitch } };
    });

    fs.writeFileSync('artifacts/coverage/_diag-color-volume-r324.json', JSON.stringify({ steps: out.steps, bareReload: bare, camera: out.camera }, null, 2));
    for (const s of out.steps) console.log(String(s.diffVsH0).padStart(6), s.hash, s.label);
    console.log('bareReload', bare.hash, JSON.stringify(bare.camera), '| first-load camera', JSON.stringify(out.camera));
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
