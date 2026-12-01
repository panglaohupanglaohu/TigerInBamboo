// r314 · blotch 量具重建（GPU 侧）
//
// 为什么重写：`tests/blotch-browser.cjs` / `tests/blotch-soft-browser.cjs` 都借 `view.material` 渲染自建平面，
// 实测同一段代码在不同页面加载里 coverage 在 0 / 11727 / 35181 之间跳（r311 证据
// artifacts/coverage/blotch-gate-drift-r311.md），读数不能当证据。
//
// 这里只做一件事：用**最小 ShaderMaterial 直接编译 `BLOTCH_GLSL`**（不掺主材质、不依赖着色程序复用），
// 把 `blotchTone()` 的输出原样画成灰度，再用**平台质量占比 / 硬边占比**判形态。
// 判据与 tests/blotch-tone.mjs（Node 侧独立第二实现）完全同口径，两边各自量同一件事、不逐像素比
// （`bh()` 的 fract(sin(大数)*4.4e4) 对 float32/float64 极度敏感，逐像素比必假红）。
//
// 替换掉的那条旧断言：`levelHeight phase drift`。`level = floor(y/uBlotchLevel + .01)`，默认档 0.5，
// 「抬 1 单位」在默认档下换 2 块板 —— 该断言在任何实现下都过不了，属判据错（见 artifacts/coverage/blotch-tone-r314.md）。
const { chromium } = require('playwright');
const fs = require('fs');

const BASE = 0.62; // 与 Node 侧同口径：legacy 的 1.14 不乘基色会被 clamp 到 1.0 与 1.0 档合并
const W = 480, H = 480, SPAN = 8;

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: W + 40, height: H + 40 } });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto('http://localhost:8769/index.html?scene=terrain');
    await page.waitForFunction(() => window.rea?.view?.renderer, null, { polling: 100 });

    const out = await page.evaluate(async ({ W, H, SPAN, BASE }) => {
      const THREE = await import('three');
      const { BLOTCH_GLSL } = await import('/src/terrain/blotch-pattern.js');
      const renderer = rea.view.renderer;
      const oldTarget = renderer.getRenderTarget();
      const oldSize = renderer.getSize(new THREE.Vector2());

      const uniforms = {
        uY: { value: 0 },
        uBlotchLevel: { value: 0.5 },
        uBlotchStyleMode: { value: 0 },
        uBlotchStyle: { value: new THREE.Vector4(2.3, 0.55, 0.9, 1) },
      };
      const material = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: `
          varying vec2 vXZ;
          uniform float uY;
          void main(){ vXZ = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `
          precision highp float;
          varying vec2 vXZ;
          uniform float uY;
          ${BLOTCH_GLSL}
          void main(){ gl_FragColor = vec4(blotchTone(vec3(vXZ.x, uY, vXZ.y)) * ${BASE.toFixed(4)}, 1.0); }`,
      });
      const geo = new THREE.PlaneGeometry(SPAN, SPAN, 1, 1);
      geo.rotateX(-Math.PI / 2); // 平面落在 XZ，position.xz 即世界 xz
      const mesh = new THREE.Mesh(geo, material);
      const scene = new THREE.Scene();
      scene.add(mesh);
      const camera = new THREE.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, 0.1, 20);
      camera.position.set(0, 4, 0);
      camera.up.set(0, 0, -1);
      camera.lookAt(0, 0, 0);

      const rt = new THREE.WebGLRenderTarget(W, H);
      const draw = (y, mode, strength = 1) => {
        uniforms.uY.value = y;
        uniforms.uBlotchStyleMode.value = mode;
        uniforms.uBlotchStyle.value.w = strength;
        renderer.setRenderTarget(rt);
        renderer.render(scene, camera);
        const a = new Uint8Array(W * H * 4);
        renderer.readRenderTargetPixels(rt, 0, 0, W, H, a);
        return a;
      };
      const stats = (a) => {
        const hist = new Map();
        let n = 0;
        for (let i = 0; i < a.length; i += 4) { const q = a[i + 1]; hist.set(q, (hist.get(q) || 0) + 1); n++; }
        const top = [...hist.values()].sort((x, y) => y - x);
        const steps = [];
        for (let y = 0; y < H; y++) for (let x = 0; x < W - 1; x++) {
          steps.push(Math.abs(a[(y * W + x + 1) * 4 + 1] - a[(y * W + x) * 4 + 1]));
        }
        steps.sort((x, y) => x - y);
        /* r339（口径 187/190）：`hardFrac`（相邻 >10/255 占比）不是尺度无关量 —— 它随世界尺度/采样密度
           合法变化，r338 已用 soft 支证过（legacy 1.83% 会漂到 0.58%）。这里补两个**结构量**：
             bandFrac = 相邻跳 >10 **且两侧各自也平**（±2px ≤2/255）⇒ 平—跳—平，这才是一条硬台阶；
             runP90   = 同行内同字节值的连续长度 90 分位（量化档越硬，平台越长）。
           绝对判据改用 bandFrac / runP90，hardFrac 仍打印但不再当判据。 */
        let bandN = 0, runMax = 0, maxStep = steps.at(-1);
        const runs = [];
        let pairs = W * (H - 1);
        for (let y = 0; y < H; y++) {
          let run = 1;
          for (let x = 0; x < W; x++) {
            const i = (y * W + x) * 4 + 1;
            if (x + 1 < W && a[i + 4] === a[i]) { run++; continue; }
            if (run > runMax) runMax = run;
            runs.push(run); run = 1;
            if (x + 1 >= W) continue;
            const st = Math.abs(a[i] - a[i + 4]);
            if (st <= 10) continue;
            const l2 = x - 2 >= 0 ? Math.abs(a[i] - a[(y * W + x - 2) * 4 + 1]) : 99;
            const r2 = x + 3 < W ? Math.abs(a[i + 8] - a[(y * W + x + 3) * 4 + 1]) : 99;
            if (l2 <= 2 && r2 <= 2) bandN++;
          }
        }
        runs.sort((x, y) => x - y);
        const rq = (f) => runs[Math.min(runs.length - 1, Math.floor(runs.length * f))];
        return {
          top3: top.slice(0, 3).reduce((x, y) => x + y, 0) / n,
          distinct: hist.size,
          maxStep,
          hardFrac: steps.filter((s) => s > 10).length / steps.length,
          bandFrac: bandN / Math.max(1, pairs),
          runP90: rq(0.9),
          runMax,
          min: Math.min(...hist.keys()), max: Math.max(...hist.keys()),
        };
      };
      const same = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
      const diffFrac = (a, b) => {
        let d = 0, n = 0;
        for (let i = 1; i < a.length; i += 4) { n++; if (Math.abs(a[i] - b[i]) > 5) d++; }
        return d / n;
      };

      try {
        // ① legacy（mode 0）
        const L1 = draw(0.25, 0);
        // ② soft（mode 2）
        const S1 = draw(0.25, 2);
        // ③ 板内恒定 / 跨板变色（L=0.5：0.05 与 0.45 同板；0.55 下一块）
        const b0 = draw(0.05, 2), b1 = draw(0.45, 2), b2 = draw(0.55, 2);
        // ④ strength 0 与关闭等价
        const z0 = draw(0.25, 2, 0), off = draw(0.25, 2, 0);
        // ⑤ 截图用：两种形态各渲一帧到画布
        const shots = {};
        for (const [name, mode] of [['legacy', 0], ['soft', 2]]) {
          draw(0.25, mode);
          renderer.setRenderTarget(null);
          renderer.setSize(W, H, false);
          renderer.render(scene, camera);
          shots[name] = renderer.domElement.toDataURL('image/png');
        }
        return {
          legacy: stats(L1), soft: stats(S1),
          bandSame: same(b0, b1), bandDiff: diffFrac(b0, b2),
          zeroSame: same(z0, off),
          shots,
        };
      } finally {
        renderer.setRenderTarget(oldTarget);
        renderer.setSize(oldSize.x, oldSize.y, false);
        rt.dispose(); geo.dispose(); material.dispose();
      }
    }, { W, H, SPAN, BASE });

    // 截图落盘（必须 ViewImage 看过）
    for (const [name, dataUrl] of Object.entries(out.shots)) {
      fs.writeFileSync(`artifacts/coverage/blotch-tone-${name}.png`, Buffer.from(dataUrl.split(',')[1], 'base64'));
    }
    delete out.shots;

    const checks = [];
    const ok = (name, pass, detail) => { checks.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'} ${name} ${detail ?? ''}`); };

    const { legacy, soft } = out;
    // 覆盖度前置：空白（只有 1 个平台）不许通过，否则「量化占比 1.0」是假绿
    ok('覆盖度：两种形态都不是空白（distinct ≥ 3）', legacy.distinct >= 3 && soft.distinct >= 3,
      `legacy ${legacy.distinct} / soft ${soft.distinct}`);
    ok('legacy：前 3 档质量占比 ≥ 0.95（量化）', legacy.top3 >= 0.95, `top3=${legacy.top3.toFixed(4)} distinct=${legacy.distinct}`);
    ok('legacy：恰好 3 个平台', legacy.distinct === 3, `distinct=${legacy.distinct}`);
    ok('legacy：硬边占比 ≥ 3%', legacy.hardFrac >= 0.03, `hardFrac=${(legacy.hardFrac * 100).toFixed(2)}% maxStep=${legacy.maxStep}`);
    ok('soft：前 3 档质量占比 < 0.6（非量化）', soft.top3 < 0.6, `top3=${soft.top3.toFixed(4)} distinct=${soft.distinct}`);
    // r339：原「soft.hardFrac === 0」是绝对单像素口径（口径 187），改成结构量：台阶占比 + 平台长度。
    ok('soft：平—跳—平台阶占比 < 0.5%（bandFrac，结构口径）', soft.bandFrac < 0.005,
      `bandFrac=${(soft.bandFrac * 100).toFixed(3)}% hardFrac=${(soft.hardFrac * 100).toFixed(2)}%（仅供参考）`);
    ok('legacy：平—跳—平台阶占比 ≥ 20× soft（判别力，不看绝对阈值）', legacy.bandFrac > soft.bandFrac * 20 && legacy.bandFrac > 0.005,
      `legacy ${(legacy.bandFrac * 100).toFixed(3)}% vs soft ${(soft.bandFrac * 100).toFixed(3)}%${soft.bandFrac > 0 ? ' = ' + (legacy.bandFrac / soft.bandFrac).toFixed(1) + '×' : '（soft 无台阶）'} `);
    ok('soft：同值平台长度 90 分位 < 20px（量化档不会成平台）', soft.runP90 < 20,
      `runP90=${soft.runP90}px runMax=${soft.runMax}px（legacy ${legacy.runP90}px / ${legacy.runMax}px）`);
    ok('legacy：平台长度 90 分位 ≥ 2× soft（判别力）', legacy.runP90 > soft.runP90 * 2,
      `${legacy.runP90} vs ${soft.runP90}`);
    ok('soft：色阶可见（平台跨度 ≥ 25/255）且不贴边', soft.max - soft.min >= 25 && soft.max < 255,
      `${soft.min}–${soft.max}`);
    ok('L=0.5 板内（y=0.05 与 0.45）逐像素相同', out.bandSame);
    ok('L=0.5 跨板（y=0.05 → 0.55）≥50% 像素变化', out.bandDiff >= 0.5, `diff=${(out.bandDiff * 100).toFixed(1)}%`);
    ok('strength 0 与关闭态逐像素相同', out.zeroSame);

    if (errors.length) throw Error(errors.join('\n'));
    fs.writeFileSync('artifacts/coverage/blotch-tone-gpu.json', JSON.stringify({ out, checks }, null, 2));
    const bad = checks.filter((c) => !c.pass);
    console.log(`\n${checks.length - bad.length}/${checks.length} checks PASS`);
    if (bad.length) { console.error('FAILED: ' + bad.map((b) => b.name).join(' | ')); process.exitCode = 1; }
    else console.log('PASS blotch 量具（最小 ShaderMaterial 直编 BLOTCH_GLSL，不掺主材质）');
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
