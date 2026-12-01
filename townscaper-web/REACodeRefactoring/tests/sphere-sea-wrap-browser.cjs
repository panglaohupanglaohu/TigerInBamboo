/**
 * 1768627849529893109 · 球面海面/岸带贴球 + 径向 up —— 浏览器运行验收（r285）
 * 真页面（sphere-runtime.html → index.html?scene=terrain&grid=mixed）上量：
 *  ① 水面几何是不是半径 R 的球壳（顶点径向残差 + 覆盖 y 跨度）；
 *  ② 裙带/岸浪/岸线/海线贴球后的径向残差；
 *  ③ 海面贴球档 vs 未贴球档的整幅像素差（GPU 回读，噪声 0）；
 *  ④ 径向 up 档 vs 世界 +Y 档的像素差 + 逐顶点分类差。
 */
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const errors = [];
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await p.goto('http://localhost:8769/sphere-runtime.html');
    await p.waitForFunction(() => window.sphereRuntime?.stats?.sea, null, { polling: 100 });
    const report = await p.evaluate(async () => {
      const { api } = window.sphereRuntime, { view, world } = api;
      const THREE = await document.querySelector('#scene').contentWindow.eval("import('three')");
      const st = view.sphereWrapStats, R = st.radius;
      const target = new THREE.WebGLRenderTarget(320, 240), renderer = view.renderer, old = renderer.getRenderTarget();
      const read = () => { renderer.setRenderTarget(target); renderer.render(view.scene, view.camera); const a = new Uint8Array(320 * 240 * 4); renderer.readRenderTargetPixels(target, 0, 0, 320, 240, a); return a; };
      const diff = (a, c) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== c[i] || a[i + 1] !== c[i + 1] || a[i + 2] !== c[i + 2]) n++; return n; };
      // 水面几何：球壳顶点是否严格在半径 R 上
      const wg = view.water.geometry.attributes.position.array;
      let seaMaxRadial = 0, seaMinY = Infinity, seaMaxY = -Infinity;
      for (let i = 0; i < wg.length; i += 3) {
        const r = Math.hypot(wg[i], wg[i + 1] + R, wg[i + 2]);
        seaMaxRadial = Math.max(seaMaxRadial, Math.abs(r - R));
        seaMinY = Math.min(seaMinY, wg[i + 1]); seaMaxY = Math.max(seaMaxY, wg[i + 1]);
      }
      const out = { R, wrapped: null, seaOff: null, upFlat: null };
      const wrapped = read();
      out.wrapped = { sea: st.sea, waterVerts: wg.length / 3, seaMaxRadial, seaMinY, seaMaxY,
        upRadialAbove: st.upRadialAbove, upWorldAbove: st.upWorldAbove, upFlipAbove: st.upFlipAbove, upFlipBelow: st.upFlipBelow };
      // ③ 海面不贴球（地形仍贴球）：同相机同帧回读
      view.setSphereWrap({ on: true, R, mode: st.mode, sea: false });
      out.seaOff = { pixels: diff(wrapped, read()), seaStats: view.sphereSeaStats };
      // ④ 径向 up 关掉（回落世界 +Y）—— 默认档里吃 vUp 的只有表面阴影，故再补一档「遮罩全开」
      view.setSphereWrap({ on: true, R, mode: st.mode, sea: true, radialUp: false });
      out.upFlat = { pixels: diff(wrapped, read()) };
      const shrub0 = view.shrubOn.value, blotch0 = view.blotchOn.value, surf0 = view.groundSurfaceShadow.strength.value;
      view.setSphereWrap({ on: true, R, mode: st.mode, sea: true, radialUp: true });
      view.shrubOn.value = 1; view.blotchOn.value = 1; view.groundSurfaceShadow.strength.value = 1;
      const maskOn = read();
      const maskRadial = { shrub: view.shrubOn.value, surf: view.groundSurfaceShadow.strength.value };
      view.setSphereWrap({ on: true, R, mode: st.mode, sea: true, radialUp: false });
      out.upMask = { pixels: diff(maskOn, read()), ...maskRadial };
      view.shrubOn.value = shrub0; view.blotchOn.value = blotch0; view.groundSurfaceShadow.strength.value = surf0;
      // 复原并做一次「同状态重读」噪声基线
      view.setSphereWrap({ on: true, R, mode: st.mode, sea: true, radialUp: true });
      out.noise = diff(wrapped, read());
      renderer.setRenderTarget(old); target.dispose();
      out.version = world.version;
      return out;
    });
    await p.waitForTimeout(500);
    await p.screenshot({ path: 'artifacts/coverage/sphere-sea-r285.png', fullPage: true });
    if (errors.length) throw Error(errors.join('\n'));
    const s = report.wrapped.sea;
    if (!(report.noise === 0)) throw Error('同状态重读像素不一致（噪声≠0）: ' + report.noise);
    if (!(report.wrapped.seaMaxRadial < 1e-4)) throw Error('海面不在半径 R 上: ' + report.wrapped.seaMaxRadial);
    if (!(s.shellVertices > 8000)) throw Error('海面壳顶点太少: ' + s.shellVertices);
    if (!(s.shoreMaxRadialError < 1e-4)) throw Error('岸带径向残差过大: ' + s.shoreMaxRadialError);
    if (!(report.seaOff.pixels > 500)) throw Error('海面贴球/不贴球画面几乎相同: ' + report.seaOff.pixels);
    if (!(report.wrapped.upFlipAbove > 0)) throw Error('没有任何顶点因径向口径改判：' + report.wrapped.upFlipAbove);
    if (!(report.upMask.pixels > 300)) throw Error('遮罩全开时径向 up 改判据画面几乎没变: ' + report.upMask.pixels);
    fs.writeFileSync('artifacts/coverage/sphere-sea-wrap-browser.json', JSON.stringify({ report, errors }, null, 2));
    console.log('PASS 球面海面/岸带贴球 + 径向 up：', JSON.stringify(report));
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
