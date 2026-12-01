const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const errors = [];
  // r330：门禁记 300s 超时，但 `PASS …` 已经打印完 ⇒ 挂在收尾的 `b.close()`（与 r328 house-char 同型：
  // 进程不退，execFile(timeout:300000) 把它强杀成超时）。收尾改成「两段 close 各 8s 上限 + 强制退出」。
  let p = null, failed = null;
  const hard = (pr, ms) => Promise.race([pr.catch(() => {}), new Promise((r) => setTimeout(r, ms))]);
  try {
    p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await p.goto('http://localhost:8769/sphere-runtime.html');
    await p.waitForFunction(() => window.sphereRuntime?.stats, null, { polling: 100 });
    const report = await p.evaluate(async () => {
      const { api, apply } = window.sphereRuntime, { view, world } = api;
      const THREE = await document.querySelector('#scene').contentWindow.eval("import('three')");
      const geo0 = view.worldMesh.geometry, pos0 = geo0.attributes.position.array.slice(), version = world.version;
      const st = view.sphereWrapStats;
      const target = new THREE.WebGLRenderTarget(320, 240), renderer = view.renderer, old = renderer.getRenderTarget();
      const read = () => { renderer.setRenderTarget(target); renderer.render(view.scene, view.camera); const a = new Uint8Array(320 * 240 * 4); renderer.readRenderTargetPixels(target, 0, 0, 320, 240, a); return a; };
      let changed = 0, radiusOnSphere = 0, maxRadial = 0;
      try {
        const wrapped = read();                       // 贴球后的画面
        const bent = view.mesh.geometry.attributes.position.array;
        for (let i = 0; i < bent.length; i += 3) {
          const R = st.radius, r = Math.hypot(bent[i], bent[i + 1] + R, bent[i + 2]);
          maxRadial = Math.max(maxRadial, Math.abs(r - (R + pos0[i + 1])));
          if (Math.abs(r - R) < 0.02) radiusOnSphere++;
        }
        // 关闭贴球 → 回到平面几何，同一相机读一帧做差分
        view.setSphereWrap({ on: false });
        const flat = read();
        for (let i = 0; i < wrapped.length; i += 4) if (wrapped[i] !== flat[i] || wrapped[i + 1] !== flat[i + 1] || wrapped[i + 2] !== flat[i + 2]) changed++;
        // 再打开（页面随后自己会关/开，这里只保证回到默认态交给页面）
        view.setSphereWrap({ on: true, R: st.radius, mode: st.mode });
        if (world.version !== version) throw Error('World mutated');
        if (view.worldMesh.geometry !== geo0) throw Error('worldMesh geometry replaced');
        const drift = pos0.some((v, i) => v !== geo0.attributes.position.array[i]);
        if (drift) throw Error('source geometry mutated');
        if (changed < 1000) throw Error('GPU 画面几乎没变，贴球没生效: ' + changed);
      } finally { renderer.setRenderTarget(old); target.dispose(); }
      return { ...st, changedPixels: changed, radiusOnSphere, maxRadialFromBuffer: maxRadial };
    });
    await p.waitForTimeout(400);
    await p.screenshot({ path: 'artifacts/coverage/sphere-runtime-r284.png', fullPage: true });
    if (errors.length) throw Error(errors.join('\n'));
    if (report.seamMismatch !== 0) throw Error('接缝不符 ' + report.seamMismatch);
    if (!(report.vertices > 1000)) throw Error('顶点数太少 ' + report.vertices);
    if (!(report.maxRadialError < 1e-3)) throw Error('径向残差过大 ' + report.maxRadialError);
    fs.writeFileSync('artifacts/coverage/sphere-wrap-browser.json', JSON.stringify({ report, errors }, null, 2));
    console.log('PASS 球面贴球接入主渲染管线：', JSON.stringify(report));
  } catch (e) { failed = e; console.error(e); }
  await hard(p ? p.close() : Promise.resolve(), 8000);
  await hard(b.close(), 8000);
  console.log('TEARDOWN close done');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
