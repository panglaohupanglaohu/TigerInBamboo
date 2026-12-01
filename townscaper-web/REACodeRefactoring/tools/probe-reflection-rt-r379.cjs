// r379 探针 c：quad 档「far miss」黄斑是什么。
// ① 把平面反射 RT 本身画出来截图（看镜像相机看到的内容）；
// ② 在黄斑坐标上直接读 ON/OFF 两帧颜色，并在水里做同屏比对。
// 用法：NODE_PATH=/tmp/pw-shim:<REA-agent>/node_modules node tools/probe-reflection-rt-r379.cjs quad
const { chromium } = require('playwright');
const W = 640, H = 480;
const kind = process.argv[2] || 'quad';

(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 820 } });
    await p.goto(`http://localhost:8769/index.html?scene=terrain&grid=${kind}`);
    await p.waitForFunction(() => window.rea?.view?.worldMesh?.geometry?.attributes?.position?.count > 0, null, { polling: 100 });
    await p.waitForTimeout(500);
    const r = await p.evaluate(async ([W, H]) => {
      const THREE = await import('three');
      const { view } = rea;
      const R = view.renderer;
      view.target.set(0, 0.8, 0); view.distance = 26; view.pitch = 0.48; view.yaw = Math.PI * 0.27;
      view.updateCamera(); view.scene.updateMatrixWorld(true);
      const origRender = view.render.bind(view);
      view.render = () => origRender(0);
      const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.UnsignedByteType });
      const buf = () => new Uint8Array(W * H * 4);
      const shot = (on) => {
        view.setDebug('reflection', on);
        R.setRenderTarget(rt); R.setClearColor(0x000000, 1); R.clear();
        R.render(view.scene, view.camera);
        const px = buf(); R.readRenderTargetPixels(rt, 0, 0, W, H, px);
        R.setRenderTarget(null); return px;
      };
      const off = shot(false), on = shot(true);
      view.setDebug('reflection', true);
      const dAt = (a, c, i) => Math.abs(a[i] - c[i]) + Math.abs(a[i + 1] - c[i + 1]) + Math.abs(a[i + 2] - c[i + 2]);
      const at = (px, x, sy) => { const i = ((H - 1 - sy) * W + x) * 4; return [px[i], px[i + 1], px[i + 2]]; };

      // 黄斑候选（上一支探针 bbox 里读出来的位置）
      const spots = [[60, 192], [70, 240], [40, 345], [548, 300], [350, 465]];
      const colors = spots.map(([x, s]) => ({ x, y: s, off: at(off, x, s), on: at(on, x, s) }));

      // 反射 RT 原图（镜像相机看到的东西）
      const pr = view.planarReflection, tex = pr.rt;
      const tpx = new Uint8Array(tex.width * tex.height * 4);
      R.readRenderTargetPixels(tex, 0, 0, tex.width, tex.height, tpx);
      const cv = document.createElement('canvas');
      cv.id = 'rtView'; cv.width = tex.width; cv.height = tex.height;
      Object.assign(cv.style, { position: 'fixed', left: '0px', top: '0px', zIndex: 99999, background: '#000' });
      document.body.appendChild(cv);
      const cx = cv.getContext('2d');
      const img = cx.createImageData(tex.width, tex.height);
      for (let y = 0; y < tex.height; y++) for (let x = 0; x < tex.width; x++) {
        const s = ((tex.height - 1 - y) * tex.width + x) * 4, d = (y * tex.width + x) * 4;
        img.data[d] = tpx[s]; img.data[d + 1] = tpx[s + 1]; img.data[d + 2] = tpx[s + 2]; img.data[d + 3] = 255;
      }
      cx.putImageData(img, 0, 0);
      view.render = origRender; view.render(0);
      return { rtSize: [tex.width, tex.height], colors, strength: view.waterUniforms?.uReflStrength?.value };
    }, [W, H]);
    console.log(JSON.stringify(r, null, 1));
    const el = await p.$('#rtView');
    await el.screenshot({ path: `artifacts/coverage/probe-reflection-rt-${kind}-r379.png` });
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
