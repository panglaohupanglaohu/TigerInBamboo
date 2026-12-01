// 第 58 批（approxa）硬水线屏幕定宽的浏览器读数（1666429884208381953：相机在推、白沫核始终 2px）。
// 在 waterline.html 里用真着色器把白沫核单独画到黑底上，三档相机距离（预览默认 ×0.5/×1/×2）读像素：
//   平均宽 = 白沫像素数 / 白沫中线可见屏幕长。补前（waterlineScreen:false，世界宽 0.05）随缩放变，补后恒 ≈2px。
// 用法：python3 tools/serve.py 8784 后 PORT=8784 node tests/waterline-browser.cjs
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto('http://127.0.0.1:' + (process.env.PORT || 8784) + '/waterline.html');
    await page.waitForTimeout(600);
    await page.click('#r3dBtn');
    await page.waitForTimeout(800);

    const out = await page.evaluate(async () => {
      const THREE = await import('three');
      const { makePreviewWorld } = await import('./src/capabilities/r57-water-preview.js');
      const { FACTORIES } = await import('./src/capabilities/r57-water-layers.js');
      const { waterlineForWorld, offsetRing, MEASURED } = await import('./src/water/waterline.js');
      const W = 960, H = 540;
      const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
      renderer.setPixelRatio(1); renderer.setSize(W, H, false);
      const world = makePreviewWorld({ radius: 13, seed: 3 });
      const mid = waterlineForWorld(world).rings.map((r) => offsetRing(r, MEASURED.foamOffset * 0.025));
      const res = {};
      for (const screen of [false, true]) {
        const scene = new THREE.Scene(); scene.background = new THREE.Color(0, 0, 0);
        const camera = new THREE.PerspectiveCamera(35, W / H, 0.1, 900);
        const layer = FACTORIES.waterline({ scene, world, levelHeight: 0.5, uTime: { value: 0 }, uNight: { value: 0 }, chimneys: () => [], camera, waterlineScreen: screen });
        layer.refresh(world);
        scene.traverse((o) => { if (o.isMesh || o.isLineSegments) o.visible = o.name === 'foam'; });
        const row = [];
        for (const k of [0.5, 1, 2]) {
          camera.position.set(Math.cos(0.7) * 22 * k, 14 * k, Math.sin(0.7) * 22 * k); camera.lookAt(0, 0.8, 0);
          camera.updateMatrixWorld();
          renderer.render(scene, camera);
          const gl = renderer.getContext(), px = new Uint8Array(W * H * 4);
          gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
          let n = 0;
          for (let i = 0; i < px.length; i += 4) if (px[i + 1] > 128) n++;
          // 白沫中线（外扩 foamOffset）投到屏幕的可见长度
          let len = 0;
          const v = new THREE.Vector3(), q = new THREE.Vector3();
          for (const r of mid) for (let i = 0; i < r.length; i++) {
            const a = r[i], b = r[(i + 1) % r.length];
            v.set(a[0], 0.022, a[1]).project(camera); q.set(b[0], 0.022, b[1]).project(camera);
            if ([v, q].some((p) => Math.abs(p.x) > 1 || Math.abs(p.y) > 1 || p.z > 1)) continue;
            len += Math.hypot((q.x - v.x) * W / 2, (q.y - v.y) * H / 2);
          }
          row.push({ zoom: k, pixels: n, len: +len.toFixed(1), width: +(n / len).toFixed(3) });
        }
        layer.dispose();
        res[screen ? 'screen' : 'world'] = row;
      }
      // 第 59 批：碎沫 / 岛影屏幕定像素——每个画面内碎沫的平均像素数三档缩放应基本不变；岛影屏幕网格真画出来
      const d = waterlineForWorld(world);
      for (const screen of [false, true]) {
        const scene = new THREE.Scene(); scene.background = new THREE.Color(0, 0, 0);
        const camera = new THREE.PerspectiveCamera(35, W / H, 0.1, 900);
        const layer = FACTORIES.waterline({ scene, world, levelHeight: 0.5, uTime: { value: 0 }, uNight: { value: 0 }, chimneys: () => [], camera, waterlineScreen: screen });
        layer.refresh(world);
        const row = [];
        for (const k of [0.5, 1, 2]) {
          camera.position.set(Math.cos(0.7) * 22 * k, 14 * k, Math.sin(0.7) * 22 * k); camera.lookAt(0, 0.8, 0); camera.updateMatrixWorld();
          const count = (pred) => { scene.traverse((o) => { if (o.isMesh || o.isLineSegments) o.visible = pred(o); }); renderer.render(scene, camera);
            const gl = renderer.getContext(), px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
            let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] + px[i + 1] + px[i + 2] > 20) n++; return n; };
          const fp = count((o) => screen ? o.name === 'flecks' : o.isMesh && o.renderOrder === 4 && o.name !== 'foam');
          const sp = screen ? count((o) => o.name === 'shadow') : 0;
          let inF = 0; const v = new THREE.Vector3();
          for (const F of d.screen.flecks) for (let k2 = 0; k2 < F.meta.length; k2++) { v.set(F.positions[k2 * 12], 0.022, F.positions[k2 * 12 + 2]).project(camera); if (Math.abs(v.x) < 0.9 && Math.abs(v.y) < 0.9) inF++; }
          row.push({ zoom: k, fleckPx: fp, inFrame: inF, perFleck: +(fp / Math.max(1, inF)).toFixed(2), shadowPx: sp });
        }
        layer.dispose();
        res[screen ? 'flecksScreen' : 'flecksWorld'] = row;
      }
      renderer.dispose();
      return res;
    });
    const fail = (m) => { throw new Error(m + ' :: ' + JSON.stringify({ out, errors })); };
    for (const r of out.screen) if (Math.abs(r.width - 2) > 0.3) fail(`×${r.zoom} 白沫核像素宽应 ≈2px，实际 ${r.width}`);
    if (!(out.world[0].width / out.world[2].width > 3)) fail('补前世界宽近似应随缩放变化（量测口径有效）');
    const fs = out.flecksScreen.map((r) => r.perFleck), fw = out.flecksWorld.map((r) => r.perFleck);
    if (!(Math.max(...fs) / Math.min(...fs) < 1.6)) fail('屏幕碎沫每个的像素数应基本不随缩放变：' + fs.join('/'));
    if (!(fw[0] / fw[2] > 3)) fail('对照：世界碎沫像素数随缩放变：' + fw.join('/'));
    if (!out.flecksScreen.every((r) => r.shadowPx > 1000)) fail('岛影屏幕网格应画出像素');
    await page.waitForTimeout(300);
    if (errors.length) fail('页面报错');
    console.log('PASS waterline 屏幕定宽 2px', JSON.stringify(out));
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
