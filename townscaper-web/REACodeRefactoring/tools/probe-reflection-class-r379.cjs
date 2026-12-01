// r379 探针 d：把差分像素按「反射射线打到什么」二分 —— 打岛体（islandRefl）/ 什么都没打到（skyRefl，云与天）。
// 目的：证明 quad 档 explained 只有 49.7% 是**分母里混进了天空倒影**（RT 里能看见云），
// 而不是镜像投影本身错了。
// 用法：NODE_PATH=/tmp/pw-shim:<REA-agent>/node_modules node tools/probe-reflection-class-r379.cjs [quad|mixed]
const { chromium } = require('playwright');
const W = 640, H = 480;
const kinds = process.argv[2] ? [process.argv[2]] : ['mixed', 'quad'];

(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  try {
    for (const kind of kinds) {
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
        const ray = new THREE.Raycaster();
        const ndc = new THREE.Vector2();
        const mesh = view.mesh;
        const up = new THREE.Vector3(0, 1, 0);
        let island = 0, islandExp = 0, sky = 0, skyExp = 0, total = 0;
        const skySamples = [];
        for (let sy = 0; sy < H; sy++) for (let x = 0; x < W; x++) {
          const i = ((H - 1 - sy) * W + x) * 4;
          if (dAt(on, off, i) <= 6) continue;
          total++;
          const cx = Math.floor(x / CELL), cy = Math.floor(sy / CELL);
          let found = false;
          for (let dx = -1; dx <= 1 && !found; dx++) for (let dy = -1; dy <= 1 && !found; dy++) if (cells.has((cx + dx) + ',' + (cy + dy))) found = true;
          // 水面命中点
          ndc.set((x / W) * 2 - 1, -((sy / H) * 2 - 1));
          ray.setFromCamera(ndc, view.camera);
          ray.far = 500;
          const d = ray.ray.direction;
          const tP = Math.abs(d.y) < 1e-4 ? -1 : -ray.ray.origin.y / d.y;
          if (!(tP > 0)) { sky++; continue; }
          const hitP = ray.ray.origin.clone().addScaledVector(d, tP);
          const rdir = d.clone().reflect(up).normalize();   // 反射方向（向上）
          ray.set(hitP.clone().addScaledVector(rdir, 1e-3), rdir);
          ray.far = 400;
          const h2 = ray.intersectObject(mesh, false)[0];
          if (h2) { island++; if (found) islandExp++; }
          else { sky++; if (found) skyExp++; else if (skySamples.length < 6) skySamples.push([x, sy]); }
        }
        view.render = origRender; view.render(0);
        return { kind: rea.world?.gridKind || '', total, island, islandExp, sky, skyExp,
          islandRate: +(islandExp / Math.max(island, 1)).toFixed(3),
          skyRate: +(skyExp / Math.max(sky, 1)).toFixed(3),
          globalRate: +((islandExp + skyExp) / Math.max(total, 1)).toFixed(3),
          skySamples };
      }, [W, H]);
      console.log(JSON.stringify(r));
      await p.close();
    }
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
