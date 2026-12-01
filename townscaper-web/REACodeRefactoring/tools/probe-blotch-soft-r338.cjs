// r338 探针：blotch-soft-browser 的 hardFrac 0.59% 到底是「软洗自己出硬边」还是「量具把别的东西算进来」。
// 只报数不改码：同一夹具（480×480 正交、6×6 朝上地面、真实 view.material）分别量
//   ① 全区（测试口径 60% 内区）② 内区再排掉 n 像素边框 ③ 逐行/逐列的硬跳变分布 ④ 最大跳变的位置与前后像素值。
const { chromium } = require('playwright');
const fs = require('fs');

const hard = (pr, ms) => Promise.race([Promise.resolve(pr).catch(() => {}), new Promise((r) => setTimeout(r, ms))]);

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const errors = [];
  let p = null;
  try {
    p = await browser.newPage({ viewport: { width: 1000, height: 800 } });
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto('http://localhost:8769/index.html?scene=terrain&on=blotch');
    await p.waitForFunction(() => window.rea?.view?.worldMesh?.geometry.attributes.aField?.count > 0, null, { polling: 100 });

    const report = await p.evaluate(async () => {
      const { view } = rea;
      const THREE = await import('three');
      const renderer = view.renderer;
      const oldTarget = renderer.getRenderTarget();
      const oldOn = view.blotchOn.value, oldMode = view.blotchStyleMode.value;
      const oldStyle = view.blotchStyle.value.clone();

      const scene = new THREE.Scene();
      scene.add(new THREE.AmbientLight(0xffffff, 2));
      const camera = new THREE.OrthographicCamera(-3, 3, 3, -3, 0.1, 20);
      camera.position.set(0, 6, 0);
      camera.up.set(0, 0, -1);
      camera.lookAt(0, 0, 0);
      const g = new THREE.PlaneGeometry(6, 6, 1, 1);
      g.rotateX(-Math.PI / 2);
      g.translate(0, 1, 0);
      const n = g.attributes.position.count;
      for (const [name, size, values] of [
        ['color', 3, [0.35, 0.6, 0.25]], ['aField', 3, [0, 0, 1]], ['aGI', 3, [1, 1, 1]],
        ['aGlow', 1, [0]], ['aVox', 1, [0]], ['aBorn', 1, [-100]],
      ]) g.setAttribute(name, new THREE.Float32BufferAttribute(Array.from({ length: n }, () => values).flat(), size));
      scene.add(new THREE.Mesh(g, view.material));

      const W = 480, H = 480;
      const rt = new THREE.WebGLRenderTarget(W, H);
      const draw = (on, mode) => {
        view.blotchOn.value = on ? 1 : 0;
        view.blotchStyleMode.value = mode;
        renderer.setRenderTarget(rt);
        renderer.render(scene, camera);
        const a = new Uint8Array(W * H * 4);
        renderer.readRenderTargetPixels(rt, 0, 0, W, H, a);
        return a;
      };
      const X0 = Math.floor(W * 0.2), X1 = Math.floor(W * 0.8), Y0 = Math.floor(H * 0.2), Y1 = Math.floor(H * 0.8);

      // margin: 排掉内区四周 margin 像素后再量
      const stats = (a, margin = 0) => {
        const x0 = X0 + margin, x1 = X1 - margin, y0 = Y0 + margin, y1 = Y1 - margin;
        const hist = new Map();
        let maxStep = 0, hardN = 0, pairs = 0, total = 0;
        let maxAt = null;
        const rowHard = new Map(), colHard = new Map();
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            const i = (y * W + x) * 4 + 1;
            hist.set(a[i], (hist.get(a[i]) || 0) + 1);
            total++;
            if (x + 1 < x1) {
              const st = Math.abs(a[i] - a[i + 4]);
              pairs++;
              if (st > maxStep) { maxStep = st; maxAt = { x, y, a: a[i], b: a[i + 4] }; }
              if (st > 10) {
                hardN++;
                rowHard.set(y, (rowHard.get(y) || 0) + 1);
                colHard.set(x, (colHard.get(x) || 0) + 1);
              }
            }
          }
        }
        const top = [...hist.values()].sort((q, w) => w - q);
        const rows = [...rowHard.entries()].sort((q, w) => w[1] - q[1]).slice(0, 6);
        const cols = [...colHard.entries()].sort((q, w) => w[1] - q[1]).slice(0, 6);
        return {
          margin, distinct: hist.size, top3: +(top.slice(0, 3).reduce((q, w) => q + w, 0) / Math.max(1, total)).toFixed(4),
          hardFrac: +(hardN / Math.max(1, pairs)).toFixed(5), hardN, pairs, maxStep, maxAt,
          topRows: rows, topCols: cols,
        };
      };

      try {
        view.setBlotchStyle({ mode: 0, strength: 1 });
        const legacyPx = draw(true, 0);
        view.setBlotchStyle({ mode: 2, strength: 1 });
        const softPx = draw(true, 2);
        const offPx = draw(false, 2);

        const out = {
          legacy: stats(legacyPx, 0), soft: stats(softPx, 0),
          soft_m8: stats(softPx, 8), soft_m16: stats(softPx, 16), soft_m32: stats(softPx, 32),
          legacy_m16: stats(legacyPx, 16),
          levelHeight: view.blotchLevel.value,
        };
        // 硬跳变像素的 8 邻域是否也硬（孤立点 = dither/AA；成片 = 真台阶）
        { const a = softPx; let iso = 0, clump = 0;
          for (let y = Y0; y < Y1; y++) for (let x = X0; x + 1 < X1; x++) {
            const i = (y * W + x) * 4 + 1;
            if (Math.abs(a[i] - a[i + 4]) <= 10) continue;
            let nb = 0;
            for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
              const xx = x + dx, yy = y + dy;
              if (xx < X0 || xx + 1 >= X1 || yy < Y0 || yy >= Y1) continue;
              const j = (yy * W + xx) * 4 + 1;
              if (Math.abs(a[j] - a[j + 4]) > 10) nb++;
            }
            if (nb >= 2) clump++; else iso++;
          }
          out.hardClump = { iso, clump };
        }
        // r338：把「真量化台阶」与「陡但连续的渐变」分开。
        //   bandFrac = 相邻像素跳 >10 且**两侧各自也是平的**（±2 像素内 ≤2/255）⇒ 平—跳—平 = 台阶
        //   runLen   = 同一行内同值的连续长度中位（量化档位越硬，平台越长）
        const band = (a) => {
          let bandN = 0, pairsN = 0, hardAll = 0;
          const runs = [];
          for (let y = Y0; y < Y1; y++) {
            let run = 1;
            for (let x = X0; x + 1 < X1; x++) {
              const i = (y * W + x) * 4 + 1;
              const st = Math.abs(a[i] - a[i + 4]);
              pairsN++;
              if (st > 0) { runs.push(run); run = 1; } else run++;
              if (st <= 10) continue;
              hardAll++;
              const l2 = x - 2 >= X0 ? Math.abs(a[i] - a[(y * W + x - 2) * 4 + 1]) : 99;
              const r2 = x + 3 < X1 ? Math.abs(a[i + 8] - a[(y * W + x + 3) * 4 + 1]) : 99;
              if (l2 <= 2 && r2 <= 2) bandN++;
            }
            runs.push(run);
          }
          runs.sort((p, q) => p - q);
          const q = (f) => runs[Math.min(runs.length - 1, Math.floor(runs.length * f))];
          return { bandN, bandFrac: +(bandN / pairsN).toFixed(5), hardAll, hardFrac: +(hardAll / pairsN).toFixed(5),
            runP50: q(.5), runP90: q(.9), runP99: q(.99), runMax: runs[runs.length - 1] };
        };
        out.band = { legacy: band(legacyPx), soft: band(softPx), soft_m32: band(softPx) };
        // 垂直方向（y 向）硬跳变对照：硬边若是「台阶带」会沿 x 铺成行
        { const a = softPx; let hardV = 0, pairsV = 0, maxV = 0;
          for (let y = Y0; y + 1 < Y1; y++) for (let x = X0; x < X1; x++) {
            const i = (y * W + x) * 4 + 1;
            const st = Math.abs(a[i] - a[i + W * 4]);
            if (st > maxV) maxV = st;
            if (st > 10) hardV++;
            pairsV++;
          }
          out.vertical = { hardFrac: +(hardV / pairsV).toFixed(5), maxStep: maxV };
        }
        return out;
      } finally {
        renderer.setRenderTarget(oldTarget);
        view.blotchOn.value = oldOn; view.blotchStyleMode.value = oldMode;
        view.blotchStyle.value.copy(oldStyle);
        rt.dispose(); g.dispose();
      }
    });

    fs.writeFileSync('artifacts/coverage/blotch-soft-probe-r338.json', JSON.stringify({ report, errors }, null, 2));
    console.log(JSON.stringify(report, null, 1));
  } catch (e) { console.error(e); }
  await hard(p ? p.close() : Promise.resolve(), 8000);
  await hard(browser.close(), 8000);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
