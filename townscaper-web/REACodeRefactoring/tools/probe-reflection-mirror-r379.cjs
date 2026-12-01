// r379 探针：`reflection-projection-browser` quad 档「mirror explained 48.6%」归因。
// 目的：判「镜像细胞集口径」是不是量具错 —— 同一张差分掩膜，换三种镜像点源 + 三档 y 门限 + 三档 CELL 尺寸，
// 看 explained 比例怎么变；再看未命中像素离最近镜像细胞多远（近邻 miss = 整体偏移 / 远 miss = 点源缺一块）。
// 用法：NODE_PATH=/tmp/pw-shim:<REA-agent>/node_modules node tools/probe-reflection-mirror-r379.cjs [kind]
const { chromium } = require('playwright');
const fs = require('fs');

const W = 640, H = 480;
const kinds = process.argv[2] ? [process.argv[2]] : ['mixed', 'quad'];

(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const out = [];
  try {
    for (const kind of kinds) {
      const p = await b.newPage({ viewport: { width: 1280, height: 820 } });
      await p.goto(`http://localhost:8769/index.html?scene=terrain&grid=${kind}`);
      await p.waitForFunction(() => window.rea?.view?.worldMesh?.geometry?.attributes?.position?.count > 0, null, { polling: 100 });
      await p.waitForTimeout(500);
      const r = await p.evaluate(async ([W, H]) => {
        const THREE = await import('three');
        const { view, world } = rea;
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

        const mask = [];
        for (let sy = 0; sy < H; sy++) for (let x = 0; x < W; x++) {
          if (dAt(on, off, ((H - 1 - sy) * W + x) * 4) > 6) mask.push([x, sy]);
        }

        // 点源
        const srcs = {
          worldMesh: view.worldMesh.geometry.attributes.position,
          mesh: view.mesh?.geometry?.attributes?.position,
        };
        const meshInfo = {};
        for (const [k, g] of Object.entries(srcs)) if (g) {
          let above = 0, below = 0, minY = 1e9, maxY = -1e9;
          for (let i = 0; i < g.count; i++) { const y = g.getY(i); minY = Math.min(minY, y); maxY = Math.max(maxY, y); if (y < 0.15) below++; else above++; }
          meshInfo[k] = { count: g.count, above, below, minY: +minY.toFixed(3), maxY: +maxY.toFixed(3) };
        }

        const buildCells = (g, yTh, CELL) => {
          const s = new Set();
          for (let i = 0; i < g.count; i += 1) {
            const x = g.getX(i), y = g.getY(i), z = g.getZ(i);
            if (y < yTh) continue;
            const q = proj(new THREE.Vector3(x, -y, z));
            if (q.x < 0 || q.x >= W || q.y < 0 || q.y >= H) continue;
            s.add(Math.floor(q.x / CELL) + ',' + Math.floor(q.y / CELL));
          }
          return s;
        };
        const score = (cells, CELL) => {
          let hit = 0;
          for (const [x, sy] of mask) {
            const cx = Math.floor(x / CELL), cy = Math.floor(sy / CELL);
            let found = false;
            for (let dx = -1; dx <= 1 && !found; dx++) for (let dy = -1; dy <= 1 && !found; dy++) if (cells.has((cx + dx) + ',' + (cy + dy))) found = true;
            if (found) hit++;
          }
          return hit;
        };
        // 未命中像素到最近镜像细胞的切比雪夫距离分布（单元计）
        const missDist = (cells, CELL) => {
          const hist = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, far: 0 };
          const keys = [...cells];
          const unexp = [];
          for (const [x, sy] of mask) {
            const cx = Math.floor(x / CELL), cy = Math.floor(sy / CELL);
            let best = 99;
            for (const k of keys) { const [kx, ky] = k.split(',').map(Number); best = Math.min(best, Math.max(Math.abs(kx - cx), Math.abs(ky - cy))); if (best <= 1) break; }
            if (best <= 4) hist[best]++; else { hist.far++; unexp.push([x, sy, best]); }
          }
          return { hist, farSample: unexp.slice(0, 8) };
        };

        const rows = [];
        for (const [name, g] of Object.entries(srcs)) {
          if (!g) continue;
          for (const yTh of [0, 0.15, 0.5]) for (const CELL of [4, 8]) {
            const cells = buildCells(g, yTh, CELL);
            rows.push({ src: name, yTh, CELL, cells: cells.size, explained: score(cells, CELL), of: mask.length });
          }
        }
        const cells4 = buildCells(srcs.worldMesh, 0.15, 4);
        const md = missDist(cells4, 4);
        // 差分像素的屏幕包围盒与重心（看是不是整块偏了）
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, sx = 0, sy2 = 0;
        for (const [x, sy] of mask) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); sx += x; sy2 += sy; }
        const bbox = { x0, x1, y0, y1, cx: +(sx / mask.length).toFixed(1), cy: +(sy2 / mask.length).toFixed(1) };
        // 反射层里还有哪些对象（按名称）
        const names = [];
        view.scene.traverse((o) => { if (o.isMesh && o.name) names.push(o.name); });
        view.render = origRender; view.render(0);
        return { kind: rea.world?.gridKind || '', mask: mask.length, meshInfo, rows, missDist: md, bbox, names: names.slice(0, 40) };
      }, [W, H]);
      out.push(r);
      await p.close();
    }
    fs.writeFileSync('artifacts/coverage/probe-reflection-mirror-r379.json', JSON.stringify(out, null, 1));
    console.log(JSON.stringify(out, null, 1));
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
