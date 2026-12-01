// r324 诊断 v2：把「还原三个正交调制器」拆成单个调用，并每一级都跟**本次刷新后的基准像素**做成对差。
// 输出 artifacts/coverage/_diag-color-volume-r324b.json + 残差掩膜 png（看得出差在画面的哪一块）。
const { chromium } = require('playwright');
const fs = require('fs');

const URL = 'http://localhost:8769/index.html?scene=fusion&punch=0';
const OPEN = `async () => {
  const { view } = window.rea; const T = await import('three'); const renderer = view.renderer;
  const W = 640, H = 400, rt = new T.WebGLRenderTarget(W, H), old = renderer.getRenderTarget();
  for (const ch of view.scene.children) if (ch !== view.mesh && !ch.isLight && ch !== view.sun.target) ch.visible = false;
  view.setDebug('surfaceshadow', false); view.setDebug('shrubtex', false); view.setDebug('cloudshadow', false);
  view.pop.uniforms.uPops.value.forEach((v) => { v.w = -1e9; });
  window.__rt = { rt, old, renderer, W, H, T };
}`;

(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1400, height: 950 } });
    const load = async () => {
      await p.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await p.waitForFunction(() => window.rea?.view?.worldMesh?.geometry?.attributes?.aField?.count > 0, null, { polling: 100, timeout: 60000 });
      await p.evaluate('(' + OPEN + ')()');
    };

    const helpers = `
      var { rt, old, renderer, W, H } = window.__rt;
      var render = () => { renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(rt); renderer.render(view.scene, view.camera); const a = new Uint8Array(W*H*4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, a); renderer.setRenderTarget(old); return a; };
      var dpx = (a,b2) => { const out=[]; for (let i=0;i<a.length;i+=4) if (a[i]!==b2[i]||a[i+1]!==b2[i+1]||a[i+2]!==b2[i+2]) out.push(i/4); return out; };
      var hx = async (a) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', a.buffer))].map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,12);
      var settle = async (n=30) => { let prev=render(), pv=window.rea.world.version, still=0; for (let i=0;i<n;i++){ await new Promise(r=>setTimeout(r,250)); const cur=render(); still=(window.rea.world.version===pv&&dpx(prev,cur).length===0)?still+1:0; pv=window.rea.world.version; prev=cur; if(still>=2) break; } return prev; };
    `;

    // ---- 页面 A：刷新后立刻取基准（只做中性化 + 隐藏）----
    await load();
    const fresh = await p.evaluate(async (hset) => {
      eval(hset);
      const { view } = window.rea;
      await settle();
      const base = { ground: { h: [.22, .38], s: [.4, .7], l: [.3, .6] }, roof: { h: [.02, .08], s: [.5, .85], l: [.4, .7] }, cliff: { h: [.58, .66], s: [.05, .2], l: [.35, .55] } };
      view.setFeatureColorVolumes(base);
      const a = render();
      return { hash: await hx(a), px: Array.from(a) };
    }, helpers);

    // ---- 同一页按主测试顺序走一遍，每级成对差 ----
    const steps = await p.evaluate(async ([hset, freshPx]) => {
      eval(hset);
      const { view } = window.rea;
      const F = new Uint8Array(freshPx);
      const base = { ground: { h: [.22, .38], s: [.4, .7], l: [.3, .6] }, roof: { h: [.02, .08], s: [.5, .85], l: [.4, .7] }, cliff: { h: [.58, .66], s: [.05, .2], l: [.35, .55] } };
      const mods = { surfaceShadow: view.groundSurfaceShadow.strength.value, shrubtex: view.shrubOn.value, cloudShadow: view.cloudShadow.enabled };
      const rs = view.groundSurfaceShadow;
      const recvOrig = rs.receivers?.value ?? rs.receivers;
      const out = [];
      const rec = async (label) => { view.setFeatureColorVolumes(base); const a = render(); out.push({ label, diff: dpx(F, a).length, hash: await hx(a) }); return a; };
      await rec('00-base');
      // onBeforeCompile 包一层再拆
      { const orig = view.material.onBeforeCompile; view.material.onBeforeCompile = (s) => { orig(s); }; view.material.needsUpdate = true; render(); view.material.onBeforeCompile = orig; view.material.needsUpdate = true; await settle(); }
      await rec('01-onBeforeCompile-recompiled');
      // 特征掩膜扫描
      const RED = { h: [0, 0], s: [1, 1], l: [.5, .5] }, GREEN = { h: [.333, .333], s: [1, 1], l: [.5, .5] };
      const wv = (k, v) => { const m = { ...base }; m[k] = v; return m; };
      for (const f of ['ground', 'roof', 'cliff']) { view.setFeatureColorVolumes(wv(f, RED)); render(); view.setFeatureColorVolumes(wv(f, GREEN)); render(); }
      await rec('02-mask-sweep');
      // textureonly + steps
      view.setDebug('textureonly', true); render(); view.setFeatureColorVolumes(base); render();
      view.setDebug('textureonly', false); await settle();
      await rec('03-textureonly-roundtrip');
      // 还原三个调制器（主测试这一段）= 逐项拆开
      rs.set({ strength: mods.surfaceShadow, receivers: 'all' });
      await rec('04a-rs-set-strength+receivers=all');
      view.setDebug('shrubtex', !!mods.shrubtex);
      await rec('04b-shrubtex-restored');
      view.setDebug('cloudshadow', mods.cloudShadow);
      await rec('04c-cloudshadow-restored');
      await settle();
      await rec('04d-all-restored-settled');
      // 再回中性态
      view.setDebug('surfaceshadow', false); await rec('05a-surfaceshadow-off');
      view.setDebug('shrubtex', false); await rec('05b-shrubtex-off');
      view.setDebug('cloudshadow', false); await rec('05c-cloudshadow-off');
      await settle();
      const last = await rec('05d-neutral-settled');
      // 掩膜图 + 包围盒
      const d = dpx(F, last); let minx = 1e9, maxx = -1, miny = 1e9, maxy = -1;
      const mask = new Uint8Array(640 * 400);
      for (const px of d) { mask[px] = 255; const x = px % 640, y = (px / 640) | 0; if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; }
      const samples = d.slice(0, 12).map((px) => { const i = px * 4; return { x: px % 640, y: (px / 640) | 0, fresh: [F[i], F[i + 1], F[i + 2]], now: [last[i], last[i + 1], last[i + 2]] }; });
      const url = (() => { const cv = document.createElement('canvas'); cv.width = 640; cv.height = 400; const g = cv.getContext('2d'), im = g.createImageData(640, 400); for (let i = 0; i < 640 * 400; i++) { const v = mask[i]; im.data[i * 4] = v; im.data[i * 4 + 1] = v ? 0 : 20; im.data[i * 4 + 2] = v ? 255 : 20; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); return cv.toDataURL('image/png'); })();
      return { steps: out, mods, recvOrig, box: maxx >= 0 ? { minx, maxx, miny, maxy, w: maxx - minx + 1, h: maxy - miny + 1 } : null, samples, maskUrl: url, finalDiff: d.length };
    }, [helpers, fresh.px]);

    fs.writeFileSync('artifacts/coverage/_diag-color-volume-r324b.json', JSON.stringify({ freshHash: fresh.hash, ...steps, maskUrl: undefined }, null, 2));
    fs.writeFileSync('artifacts/coverage/_diag-color-volume-r324b-mask.png', Buffer.from(steps.maskUrl.split(',')[1], 'base64'));

    // ---- 页面 B：整页重载，同基准 → 确认「刷新噪声」本身是 0 ----
    await load();
    const reloaded = await p.evaluate(async ([hset, freshPx]) => {
      eval(hset);
      const { view } = window.rea;
      await settle();
      const base = { ground: { h: [.22, .38], s: [.4, .7], l: [.3, .6] }, roof: { h: [.02, .08], s: [.5, .85], l: [.4, .7] }, cliff: { h: [.58, .66], s: [.05, .2], l: [.35, .55] } };
      view.setFeatureColorVolumes(base);
      const a = render();
      return { diffVsPageA: dpx(new Uint8Array(freshPx), a).length, hash: await hx(a) };
    }, [helpers, fresh.px]);

    console.log('freshHash', fresh.hash, '| reload', JSON.stringify(reloaded));
    for (const s of steps.steps) console.log(String(s.diff).padStart(6), s.hash, s.label);
    console.log('box', JSON.stringify(steps.box), 'mods', JSON.stringify(steps.mods), 'recvOrig', JSON.stringify(steps.recvOrig));
    console.log('samples', JSON.stringify(steps.samples));
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
