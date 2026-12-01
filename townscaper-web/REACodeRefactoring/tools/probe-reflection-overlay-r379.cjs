// r379 探针 b：把「差分掩膜」与「镜像细胞集」画到同一张 640×480 画布上截图，
// 用来肉眼判「far miss」落在画面哪一块（是天空倒影 / 岸裙，还是整块偏移）。
// 用法：NODE_PATH=/tmp/pw-shim:<REA-agent>/node_modules node tools/probe-reflection-overlay-r379.cjs quad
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
      const proj = (v) => { const q = v.clone().project(view.camera); return { x: (q.x * .5 + .5) * W, y: (.5 - q.y * .5) * H }; };
      const CELL = 4;
      const g = view.worldMesh.geometry.attributes.position;
      const cells = new Set();
      for (let i = 0; i < g.count; i++) {
        const y = g.getY(i); if (y < 0.15) continue;
        const q = proj(new THREE.Vector3(g.getX(i), -y, g.getZ(i)));
        if (q.x < 0 || q.x >= W || q.y < 0 || q.y >= H) continue;
        cells.add(Math.floor(q.x / CELL) + ',' + Math.floor(q.y / CELL));
      }
      const cv = document.createElement('canvas');
      cv.id = 'probeOverlay'; cv.width = W; cv.height = H;
      Object.assign(cv.style, { position: 'fixed', left: '0px', top: '0px', zIndex: 99999, background: '#000' });
      document.body.appendChild(cv);
      const cx = cv.getContext('2d');
      cx.fillStyle = '#000'; cx.fillRect(0, 0, W, H);
      cx.fillStyle = 'rgba(0,220,90,0.35)';
      for (const k of cells) { const [a, bb] = k.split(',').map(Number); cx.fillRect(a * CELL, bb * CELL, CELL, CELL); }
      // 水面/岛体剪影参考：把主网格非反射帧画成暗灰底
      let hit = 0, far = 0;
      cx.fillStyle = '#ff2d2d';
      for (let sy = 0; sy < H; sy++) for (let x = 0; x < W; x++) {
        if (dAt(on, off, ((H - 1 - sy) * W + x) * 4) <= 6) continue;
        const ccx = Math.floor(x / CELL), ccy = Math.floor(sy / CELL);
        let found = false;
        for (let dx = -1; dx <= 1 && !found; dx++) for (let dy = -1; dy <= 1 && !found; dy++) if (cells.has((ccx + dx) + ',' + (ccy + dy))) found = true;
        if (found) { hit++; cx.fillStyle = 'rgba(255,45,45,0.55)'; }
        else { far++; cx.fillStyle = '#ffd400'; }
        cx.fillRect(x, sy, 1, 1);
      }
      view.render = origRender; view.render(0);
      return { cells: cells.size, hit, far, total: hit + far };
    }, [W, H]);
    console.log(JSON.stringify(r));
    const el = await p.$('#probeOverlay');
    await el.screenshot({ path: `artifacts/coverage/probe-reflection-overlay-${kind}-r379.png` });
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
