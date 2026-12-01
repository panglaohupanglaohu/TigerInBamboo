// 1480635131614355459 全片实测口径：地面色斑是宽带柔和的连续色阶（4× 放大无硬台阶），
// 不是三档硬量化。这里用真实 View 材质渲一块朝上的绿地面，量两件事：
//   ① 色阶数（连续 vs 3 档）；② 相邻像素最大亮度跳变（软边 vs 硬边）。
const { chromium } = require('playwright');
const fs = require('fs');

// r331：收尾挂死防护（与 r330 `sphere-wrap` / r328 `house-char` 同型）—— 断言全过、PASS 已打印后
// `browser.close()` 在门禁连跑里偶发不返回（本支 r331 门禁 300s 被杀、单跑同一份代码 46s 正常退出）。
// 收尾两段各 8s 上限，然后显式 process.exit，让「测试结论」不再被「浏览器退出」绑架。
const hard = (pr, ms) => Promise.race([Promise.resolve(pr).catch(() => {}), new Promise((r) => setTimeout(r, ms))]);

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const errors = [];
  let failed = null, p = null;
  try {
    p = await browser.newPage({ viewport: { width: 1000, height: 800 } });
    const page = p;
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto('http://localhost:8769/index.html?scene=terrain&on=blotch');
    await page.waitForFunction(() => window.rea?.view?.worldMesh?.geometry.attributes.aField?.count > 0, null, { polling: 100 });

    const report = await page.evaluate(async () => {
      const { world, view } = rea;
      const THREE = await import('three');
      const renderer = view.renderer;
      const version = world.version;
      const geometry = view.worldMesh.geometry;
      const oldTarget = renderer.getRenderTarget();
      const oldOn = view.blotchOn.value;
      const oldMode = view.blotchStyleMode.value;
      const oldStyle = view.blotchStyle.value.clone();

      // 一块 6x6 的朝上地面，用真实 view.material，只留环境光 → 亮度只由色斑决定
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
        ['color', 3, [0.35, 0.6, 0.25]],
        ['aField', 3, [0, 0, 1]],
        ['aGI', 3, [1, 1, 1]],
        ['aGlow', 1, [0]],
        ['aVox', 1, [0]],
        ['aBorn', 1, [-100]],
        ['aEdge', 1, [1]],   // 后续批次灌木沿口层按 aEdge<1 判边，合成平面需标成非边缘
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
      // 用中间 60% 区域，避开正交边缘
      const x0 = Math.floor(W * 0.2), x1 = Math.floor(W * 0.8), y0 = Math.floor(H * 0.2), y1 = Math.floor(H * 0.8);
      const stats = (a) => {
        // r314：`levels`（不同字节值个数）不能当形态判据 —— 关闭态也有几十种值（抗锯齿/量化噪声），
        // 计数必假阳。改成 ① 前 3 档平台质量占比；② 相邻跳变 >10/255 的占比（硬边率）。
        const hist = new Map();
        let maxStep = 0, hard = 0, pairs = 0, total = 0;
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            const i = (y * W + x) * 4 + 1;
            hist.set(a[i], (hist.get(a[i]) || 0) + 1);
            if (x + 1 < x1) {
              const st = Math.abs(a[i] - a[i + 4]);
              maxStep = Math.max(maxStep, st);
              if (st > 10) hard++;
              pairs++;
            }
            total++;
          }
        }
        const top = [...hist.values()].sort((p, q) => q - p);
        // r338：把「量化台阶」与「陡但连续的渐变」分开量。
        //   bandN = 相邻跳 >10 且**两侧各自也是平的**（±2px 内 ≤2/255）⇒ 平—跳—平，这才是一条硬台阶；
        //   runs  = 同行内同字节值的连续长度（量化档越硬，平台越长）。
        let bandN = 0, runMax = 0;
        const runs = [];
        for (let y = y0; y < y1; y++) {
          let run = 1;
          for (let x = x0; x < x1; x++) {
            const i = (y * W + x) * 4 + 1;
            if (x + 1 < x1 && a[i + 4] === a[i]) { run++; continue; }
            if (run > runMax) runMax = run;
            runs.push(run);
            run = 1;
            if (x + 1 >= x1) continue;
            const st = Math.abs(a[i] - a[i + 4]);
            if (st <= 10) continue;
            const l2 = x - 2 >= x0 ? Math.abs(a[i] - a[(y * W + x - 2) * 4 + 1]) : 99;
            const r2 = x + 3 < x1 ? Math.abs(a[i + 8] - a[(y * W + x + 3) * 4 + 1]) : 99;
            if (l2 <= 2 && r2 <= 2) bandN++;
          }
        }
        runs.sort((p, q) => p - q);
        const q = (f) => runs[Math.min(runs.length - 1, Math.floor(runs.length * f))];
        return {
          distinct: hist.size,
          top3: top.slice(0, 3).reduce((p, q) => p + q, 0) / Math.max(1, total),
          hardFrac: hard / Math.max(1, pairs),
          bandFrac: bandN / Math.max(1, pairs),
          runP90: q(0.9),
          runMax,
          maxStep,
          total,
        };
      };

      // 云影 / 表面阴影随世界位置投影，会给平面加额外色阶：测期间关掉，只量色斑本身
      const muted = [view.cloudShadow?.uniforms?.uCloudStrength, view.groundSurfaceShadow?.strength].filter(Boolean).map((u) => [u, u.value]);
      for (const [u] of muted) u.value = 0;
      try {
        view.setBlotchStyle({ mode: 0, strength: 1 });
        const legacy = stats(draw(true, 0));
        view.setBlotchStyle({ mode: 2, strength: 1 });
        const soft = stats(draw(true, 2));
        const off = draw(false, 2);
        const on = draw(true, 2);
        // 覆盖率：开/关差异必须真实存在
        let onCount = 0;
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
          const i = (y * W + x) * 4;
          if (Math.abs(off[i + 1] - on[i + 1]) > 0) onCount++;
        }
        view.setBlotchStyle({ mode: 2, strength: 0 });
        const zero = draw(true, 2);
        let zeroError = 0;
        for (let i = 0; i < off.length; i += 4) if (off[i] !== zero[i] || off[i + 1] !== zero[i + 1] || off[i + 2] !== zero[i + 2]) zeroError++;
        // r314：判据改口径（见 artifacts/coverage/blotch-tone-r314.md）。旧的 levels 计数 + maxStep 单点阈
        // 都被 Node 移植与 GPU 直编两套量具实测否掉：legacy 的硬边只占 ~3–6%，soft 的 maxStep 可达 5–8。
        // 本支走**主材质**，除 blotchTone 外还叠了光照/AA/dither（r314 实测 legacy 的 top3 只有 0.605、
        // distinct 18），所以这里只做**相对**断言：legacy 必须比 soft 明显更量化、更硬；绝对形态以
        // tests/blotch-tone-gpu-browser.cjs（直编 BLOTCH_GLSL，legacy top3=1.0000/distinct=3）为准。
        if (!(legacy.top3 >= soft.top3 + 0.15)) throw Error('legacy not more quantized than soft: ' + legacy.top3.toFixed(4) + ' vs ' + soft.top3.toFixed(4));
        if (!(legacy.hardFrac > soft.hardFrac)) throw Error('legacy not harder than soft: ' + (legacy.hardFrac * 100).toFixed(2) + '% vs ' + (soft.hardFrac * 100).toFixed(2) + '%');
        if (!(soft.top3 < 0.6)) throw Error('soft wash quantized: top3 ' + soft.top3.toFixed(4) + ' distinct ' + soft.distinct);
        // r338：原 `soft.hardFrac < 0.5%` 是**绝对单像素阈值**，不尺度无关（口径第 187/190 条）。
        // 本夹具 80px/世界单位，soft 的幅度是 ±14%（0.84–1.12）× strength 1，4 个八度细节在当前机位上
        // 每像素合法地跳 >10/255 —— legacy 反而只有 3 档所以跳得更少但**成平台**。判据改成结构量：
        //   ① bandFrac = 平—跳—平 的台阶占比（legacy 1.83% vs soft 0.14%，12.7×）
        //   ② runP90  = 同值连续长度 90 分位（legacy 59px vs soft 9px，6.6×）
        // 两条都保留**绝对上限**（比实测留 3.5× 余量、比 legacy 低 3.6×），所以真退回带化会立刻红。
        if (!(soft.bandFrac < 0.005)) throw Error('soft wash has plateau steps: ' + (soft.bandFrac * 100).toFixed(2) + '% (legacy ' + (legacy.bandFrac * 100).toFixed(2) + '%)');
        if (!(legacy.bandFrac > soft.bandFrac * 4)) throw Error('plateau judge not discriminating: legacy ' + (legacy.bandFrac * 100).toFixed(2) + '% vs soft ' + (soft.bandFrac * 100).toFixed(2) + '%');
        if (!(soft.runP90 < 20)) throw Error('soft wash has long flat runs: runP90 ' + soft.runP90 + 'px (legacy ' + legacy.runP90 + 'px)');
        if (!(legacy.runP90 > soft.runP90 * 2)) throw Error('run-length judge not discriminating: legacy ' + legacy.runP90 + ' vs soft ' + soft.runP90);
        if (!onCount) throw Error('blotch has no coverage');
        if (zeroError) throw Error('strength 0 differs from disabled: ' + zeroError);
        if (world.version !== version || geometry !== view.worldMesh.geometry) throw Error('World drift');
        return { legacy, soft, changed: onCount, zeroError, levelHeight: view.blotchLevel.value };
      } finally {
        for (const [u, v0] of muted) u.value = v0;
        renderer.setRenderTarget(oldTarget);
        view.blotchOn.value = oldOn;
        view.blotchStyleMode.value = oldMode;
        view.blotchStyle.value.copy(oldStyle);
        rt.dispose();
        g.dispose();
      }
    });

    await page.evaluate(() => {
      const v = rea.view;
      v.distance = 12; v.pitch = 0.66; v.yaw = Math.PI * 0.3; v.updateCamera();
    });
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'artifacts/coverage/blotch-soft-terrain.png' });
    if (errors.length) throw Error(errors.join('\n'));
    fs.writeFileSync('artifacts/coverage/blotch-soft-browser.json', JSON.stringify({ report, errors }, null, 2));
    console.log('PASS soft paint-blotch: continuous wash on real View material', report);
  } catch (e) { failed = e; console.error(e); }
  await hard(p ? p.close() : Promise.resolve(), 8000);
  await hard(browser.close(), 8000);
  console.log('TEARDOWN close done');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
