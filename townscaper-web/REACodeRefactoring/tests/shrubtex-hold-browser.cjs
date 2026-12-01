// r324 回归：`setDebug('shrubtex', …)` 必须**粘得住**。
// 原状：默认页 `index.html?scene=fusion` 的场景组合（scene-enhancement 默认开）会在 ~0.3s 后调用
// `view.c11.set('shrubband', true)`，而 view-c11-shrubband 的 set(true) 会把 `view.shrubOn` 强行写成 1
// 并留下 shrubPrev 快照 → 任何先把它关掉的人（环境面板 / 验收夹具）都被无声改回去。
// 两种加载因此落在「灌木带在 / 不在」两个状态（表现为 color-volume-features 跨重载 5585px 残差）。
// r324 的定案：灌木带是 `shrubApply` 的**修饰器**（只改带宽/崖壁台阶线），不代替别人点亮整条灌木着色。
// 本测钉四件事：① 关掉后 1.5s 仍是 0（开关粘得住）；② 带子开着但主开关关时不画（修饰器不越权）；
// ③ 主开关打开后照常着色；④ 再关掉时逐像素回到基准（没有残影）。
const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const errors = [];
  try {
    const p = await b.newPage({ viewport: { width: 1200, height: 900 } });
    p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource:')) errors.push('console: ' + m.text()); });
    await p.goto('http://localhost:8769/index.html?scene=fusion&punch=0', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.rea?.view?.worldMesh?.geometry?.attributes?.aField?.count > 0, null, { polling: 100, timeout: 60000 });

    const r = await p.evaluate(async () => {
      const { view } = window.rea, T = await import('three'), renderer = view.renderer;
      const W = 640, H = 400, rt = new T.WebGLRenderTarget(W, H), old = renderer.getRenderTarget();
      const hidden = [];
      for (const ch of view.scene.children) if (ch !== view.mesh && !ch.isLight && ch !== view.sun.target && ch.visible) { ch.visible = false; hidden.push(ch); }
      const render = () => { renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(rt); renderer.render(view.scene, view.camera); const a = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, a); renderer.setRenderTarget(old); return a; };
      const diff = (a, b2) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b2[i] || a[i + 1] !== b2[i + 1] || a[i + 2] !== b2[i + 2]) n++; return n; };
      view.setDebug('surfaceshadow', false); view.setDebug('cloudshadow', false);
      view.pop.uniforms.uPops.value.forEach((v) => { v.w = -1e9; });
      await new Promise((r2) => setTimeout(r2, 900));

      const bandOn0 = !!view.c11?.on?.shrubband;               // 场景组合默认把灌木带打开
      // ① 关主开关 → 1.5s 后必须仍是 0（旧实现在 ~0.3s 后被 shrubband 改成 1）
      view.setDebug('shrubtex', false);
      const afterCall = view.shrubOn.value;
      await new Promise((r2) => setTimeout(r2, 1500));
      const afterWait = view.shrubOn.value;
      const bandStillOn = !!view.c11?.on?.shrubband;

      // ② 带子开 + 主开关关 → 不许画（修饰器不越权）
      const bandOnPx = (() => { view.c11.mods.shrubband.u.uC11SB.value = 1; return render(); })();
      const bothOff = (() => { view.c11.mods.shrubband.u.uC11SB.value = 0; return render(); })();
      const bandOnly = diff(bandOnPx, bothOff);

      // ③ 主开关打开后照常着色（带关）
      view.setDebug('shrubtex', true);
      const shrubOnlyPx = render();
      const shrubOnly = diff(shrubOnlyPx, bothOff);

      // ④ 两个都关 → 逐像素回到基准；同状态重渲也一致
      view.setDebug('shrubtex', false);
      const back = render(), again = render();

      for (const [k, m] of Object.entries(view.c11.mods)) void [k, m];
      renderer.setRenderTarget(old); rt.dispose(); hidden.forEach((ch) => { ch.visible = true; });
      return {
        bandOn0, afterCall, afterWait, bandStillOn,
        bandOnly, shrubOnly, backDiff: diff(back, bothOff), rerender: diff(back, again),
        u11: view.c11.mods.shrubband.u.uC11SB.value, on11: view.c11.on,
      };
    });

    const fail = [];
    const A = (ok, msg) => { if (!ok) fail.push(msg); };
    A(r.bandOn0 && r.bandStillOn, '默认页应开着灌木带（场景组合），实测 ' + JSON.stringify({ bandOn0: r.bandOn0, bandStillOn: r.bandStillOn }));
    A(r.afterCall === 0, 'setDebug 当帧没关掉：' + r.afterCall);
    A(r.afterWait === 0, 'setDebug 关掉后被改回去了（老 bug）：1.5s 后 shrubOn=' + r.afterWait);
    A(r.bandOnly === 0, '带子越权点亮了灌木着色（修饰器不该自己开画）：bandOnly=' + r.bandOnly);
    A(r.shrubOnly > 300, '主开关单独不再着色：shrubOnly=' + r.shrubOnly);
    A(r.backDiff === 0, '两个都关后没有逐像素回到基准：' + r.backDiff);
    A(r.rerender === 0, '同状态重渲不一致：' + r.rerender);
    A(errors.length === 0, 'errors: ' + errors.join(' | '));

    await p.evaluate(() => { window.rea.view.setDebug('shrubtex', true); window.rea.view.changed(); });
    await p.waitForTimeout(600);
    await p.screenshot({ path: 'artifacts/coverage/shrubtex-hold-on.png' });
    await p.evaluate(() => { window.rea.view.setDebug('shrubtex', false); window.rea.view.changed(); });
    await p.waitForTimeout(600);
    await p.screenshot({ path: 'artifacts/coverage/shrubtex-hold-off.png' });

    fs.writeFileSync('artifacts/coverage/shrubtex-hold-browser.json', JSON.stringify({ ...r, fail, errors }, null, 2));
    await p.close();
    if (fail.length) { console.error('FAIL', fail); process.exit(1); }
    console.log('PASS shrubtex 粘住：关掉 1.5s 后仍 0 · 带子不越权', r.bandOnly, 'px · 主开关着色', r.shrubOnly, 'px · 双关回基准', r.backDiff);
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
