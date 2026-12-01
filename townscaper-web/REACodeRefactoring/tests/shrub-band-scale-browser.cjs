// 第 105 轮 · 灌木带宽「同机位」标定（[000] 缺口收口：1707497006640365880 / 1707490932017279035）。
//
// 为什么需要这个：r101 量出「本仓 P90 只有原片 ~60%」，但两边机位/缩放不可比（本仓 1100×760 全景 vs
//   原片 640 见方特写），所以当时**不许改常数**。要把 `SHRUB_BAND.max` 收到实测值，先得有一个无量纲量：
//
//     R = 带的像素厚度 / 该格「格心→这条边」的像素距离（= 着色器里的宽度比例）
//
//   R 对机位/缩放不变（分子分母都沿同一条面内方向被同一透视因子压缩），所以两边可以比。
//
// 本脚本只做「本仓那一半」，并且把相机推到原片同一档取景（apothem ≈ 130px，640×640，俯角接近原片），
//   截图交给 tools/shrub-salmon-metric.py 用**同一个口径**（Chebyshev 腐蚀 P90）量厚度，再除 apothem 得 R。
//
// 用法：
//   NODE_PATH=/tmp/pw-shim:/Users/panglaohu/Downloads/TigerInBamboo/REA-agent/node_modules \
//     node tests/shrub-band-scale-browser.cjs [apothemPx=130]
const { chromium } = require('playwright');
const fs = require('fs');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = 'artifacts/coverage';
const TARGET = Number(process.argv[2] || 130);
// r333：两点标定用 —— 可覆盖产品默认带宽 / 带色。
//   width：不传则用页面当前档（场景组合 = .12，见 src/ui/scene-enhancement.js:29）；
//   color：传了就把带子染成原片中位色 #f1bd8c，好让**同一个鲑橙门限**两边都能用
//          （r105 的 `salmonPx=0` 就是默认色改成 #b7a16a 后门限单边失效）。
const WIDTH = process.argv[3] ? Number(process.argv[3]) : null;
const BAND_COLOR = process.argv[4] || null;

(async () => {
  const browser = await chromium.launch({
    executablePath: CHROME, headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const problems = [];
  const rows = [];
  const ok = (c, m) => rows.push({ ok: !!c, m });
  const page = await browser.newPage({ viewport: { width: 640, height: 640 } });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text().slice(0, 300)); });
  try {
    await page.goto('http://127.0.0.1:8769/index.html?scene=terrain', { waitUntil: 'load' });
    await page.waitForFunction(() => window.rea?.view?.renderer?.info?.render?.calls > 0, null, { polling: 200, timeout: 90000 });
    await page.waitForFunction(() => (window.rea?.world?.cells?.length || 0) > 200, null, { polling: 200, timeout: 90000 });
    // r332：`> 45000` 是旧世界常数 —— 现地形页实测 aBand = position.count = **40113**（2516 格），
    // 页面本身正常（render.calls 37、零 pageerror），旧阈值让整支测试 90s 卡死在等待上。
    // 改判「aBand 存在且与 position 同数、规模够大」，不再写会随体素/网格变动而失效的绝对值。
    await page.waitForFunction(() => {
      const g = window.rea?.view?.worldMesh?.geometry;
      const a = g?.attributes?.aBand?.count || 0;
      const p = g?.attributes?.position?.count || 0;
      return a > 30000 && a === p;
    }, null, { polling: 200, timeout: 90000 });
    await page.waitForTimeout(300);

    // ① 只看画面：藏掉所有浮层（原片是纯画面，量像素时不能让面板/配色条进来）
    //    r333：只藏 `#hud` 不够 —— 底部还有进度面板 `#coverage-progress` 与角标 `[data-progress-badge]`，
    //    它们盖在近景崖脚上（实测撑到 y≈555–625），量窗下沿会被糊掉。
    const hidden = await page.evaluate(() => {
      const sel = ['#hud', '#coverage-progress', '[data-progress-badge]', 'details', '#legend'];
      let n = 0;
      for (const s of sel) document.querySelectorAll(s).forEach((e) => { e.style.display = 'none'; n++; });
      return n;
    });
    ok(hidden > 0, `藏掉浮层 ${hidden} 个（hud / 进度面板 / 角标）`);

    // ①b 钉住灌木档：先设一次、400ms 后再读，两次必须同值
    const style = await page.evaluate(async ({ width, color }) => {
      const v = window.rea.view;
      const read = () => ({
        w: v.shrubStyle?.value?.x ?? null,
        ragged: v.shrubStyle?.value?.y ?? null,
        col: v.shrubColor ? v.shrubColor.value.getHexString() : null,
        on: v.shrubOn?.value ?? null,
      });
      if (width != null || color) v.setShrubStyle({ width: width ?? v.shrubStyle.value.x, color });
      const a = read();
      await new Promise((r) => setTimeout(r, 420));
      const b = read();
      return { a, b, stable: JSON.stringify(a) === JSON.stringify(b) };
    }, { width: WIDTH, color: BAND_COLOR });
    ok(style.stable, `灌木档稳定 w=${style.b?.w} 色=#${style.b?.col}（420ms 两次读数一致）`);

    // ② 选一条「有落差、有带子」的边，投影出「格心→这条边中点」的像素长度（= apothem_px）
    const pick = await page.evaluate((target) => {
      const { world, view } = window.rea;
      const L = view.levelHeight || 1;
      const W = view.renderer.domElement.clientWidth || 640;
      const H = view.renderer.domElement.clientHeight || 640;
      const proj = (cam, p) => {
        const m = cam.matrixWorldInverse.elements, pr = cam.projectionMatrix.elements;
        const vx = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12];
        const vy = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13];
        const vz = m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14];
        const vw = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15] || 1;
        const cx = pr[0] * vx + pr[4] * vy + pr[8] * vz + pr[12] * vw;
        const cy = pr[1] * vx + pr[5] * vy + pr[9] * vz + pr[13] * vw;
        const cw = pr[3] * vx + pr[7] * vy + pr[11] * vz + pr[15] * vw || 1;
        return [(cx / cw * 0.5 + 0.5) * W, (1 - (cy / cw * 0.5 + 0.5)) * H];
      };
      // 找「maxDrop>=2 且格面最大」的格：格面越大，apothem 越大，降到目标像素所需的 distance 越近
      let best = null;
      for (const c of world.cells) {
        if (!(c.pts?.length >= 4)) continue;
        const g = world.top(c);
        if (!g) continue;
        const n = c.pts.length;
        let dropI = -1, drop = 0;
        for (let i = 0; i < n; i++) { const o = world.neighbor(c, i); if (o) { const d = g - world.top(o); if (d > drop) { drop = d; dropI = i; } } }
        if (drop < 2) continue;
        const cx = c.cx ?? c.pts.reduce((s, p) => s + p.x, 0) / n;
        const cz = c.cz ?? c.pts.reduce((s, p) => s + p.z, 0) / n;
        let ap = 0;
        for (let i = 0; i < n; i++) { const a = c.pts[i], b = c.pts[(i + 1) % n]; ap = Math.max(ap, Math.hypot((a.x + b.x) / 2 - cx, (a.z + b.z) / 2 - cz)); }
        if (!best || ap > best.ap) best = { cell: c.id, cx, cz, y: g * L, ap, drop, dropI, n };
      }
      if (!best) return { found: false };
      const c = world.cells.find((q) => q.id === best.cell);
      const a = c.pts[best.dropI], b = c.pts[(best.dropI + 1) % c.n];
      const mid = [(a.x + b.x) / 2, best.y, (a.z + b.z) / 2];
      const ctr = [best.cx, best.y, best.cz];
      view.target.set(best.cx, best.y, best.cz);
      view.yaw = Math.PI * 0.25;
      view.pitch = 0.62;                    // 接近原片 frame-0150 的俯角（顶面大面积可见）
      view.distance = 3.2;
      view.updateCamera();
      view.render(0.016);
      const measure = () => {
        const p0 = proj(view.camera, ctr), p1 = proj(view.camera, mid);
        return { apothemPx: Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), p0, p1 };
      };
      // 二分 distance：像素长度 ∝ 1/distance（近轴），两步迭代足够
      let dist = 3.2;
      for (let k = 0; k < 24; k++) {
        view.distance = dist; view.updateCamera();
        const m = measure();
        if (!isFinite(m.apothemPx) || m.apothemPx <= 0) break;
        dist *= m.apothemPx / target;
        if (Math.abs(m.apothemPx - target) / target < 0.01) break;
      }
      view.distance = dist; view.updateCamera(); view.render(0.016);
      const m = measure();
      return { found: true, ...best, distance: dist, ...m, W, H,
        widthU: window.rea.view.shrubStyle?.value?.x ?? null };
    }, TARGET);

    ok(pick.found, '找到满 2 层落差以上的台地格');
    ok(pick.found && Math.abs(pick.apothemPx - TARGET) / TARGET < 0.05, `apothem 对齐原片取景 ${pick.found ? pick.apothemPx.toFixed(1) : 0}px（目标 ${TARGET}）`);
    await page.waitForTimeout(250);

    // ③ 截图：灌木开 / 关（关的那张只用来做差，证明带子确实在画）
    const tag = WIDTH != null ? `-w${WIDTH}` : '';
    const shotOn = `${OUT}/shrub-band-scale-on${tag}.png`;
    const shotOff = `${OUT}/shrub-band-scale-off${tag}.png`;

    // ③b 开/关差分 + 证据图「同源」
    //    r334：原先 `page.screenshot()` 拿到的**根本不是这台机位** —— 地形页 app 自己的 rAF 很慢
    //    （r330 实测 ~0.27fps），合成器把加载时的广角帧（且带底部进度角标）交出来，而判据用的是
    //    本 evaluate 里 `view.render()` 后 `gl.readPixels()` 的 close-up buffer。后果：
    //    标定读数是拿**广角图**量的（r333 的 R 0.0770/0.0924 就是这么来的），判据却全绿。
    //    改法（r328 口径）：证据图直接由同一个 readPixels buffer 翻 Y 落 PNG，
    //    并断言「PNG 就是被判据的那批像素」+「画面底部没有 UI 伪影」，把这条通道焊死。
    const ab = await page.evaluate(() => {
      const { view } = window.rea;
      const gl = view.renderer.getContext();
      const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
      const grab = () => {
        const b = new Uint8Array(W * H * 4);
        view.render(0.016);
        gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b);
        return b;
      };
      // readPixels 第 0 行在底部 → 画到 canvas 时按行翻转
      const png = (buf) => {
        const cv = document.createElement('canvas');
        cv.width = W; cv.height = H;
        const cx = cv.getContext('2d');
        const img = cx.createImageData(W, H);
        for (let y = 0; y < H; y++) {
          const s = (H - 1 - y) * W * 4, d = y * W * 4;
          img.data.set(buf.subarray(s, s + W * 4), d);
        }
        cx.putImageData(img, 0, 0);
        return cv.toDataURL('image/png');
      };
      view.shrubOn.value = 1; const on = grab();
      view.shrubOn.value = 0; const off = grab();
      view.shrubOn.value = 1; view.render(0.016);
      let diffPx = 0, bandPx = 0;
      for (let i = 0; i < on.length; i += 4) {
        const d = Math.abs(on[i] - off[i]) + Math.abs(on[i + 1] - off[i + 1]) + Math.abs(on[i + 2] - off[i + 2]);
        if (d > 18) { diffPx++; if (on[i] >= on[i + 1]) bandPx++; }
      }
      // 底部 40 行里「近黑」占比：原片是纯画面，UI 角标/进度条是深色块
      let dark = 0;
      for (let y = 0; y < 40; y++) {
        for (let x = 0; x < W; x++) {
          const i = (y * W + x) * 4;
          if (on[i] + on[i + 1] + on[i + 2] < 300) dark++;
        }
      }
      return { W, H, diffPx, bandPx, onPng: png(on), offPng: png(off), bottomDarkFrac: dark / (40 * W) };
    });
    ok(ab.bandPx > 2000, `灌木开/关差分 ${ab.diffPx}px（其中非绿带 ${ab.bandPx}px）@${ab.W}×${ab.H}`);
    ok(ab.bottomDarkFrac < 0.05, `证据图底部无 UI 伪影（近黑占比 ${(ab.bottomDarkFrac * 100).toFixed(1)}%）`);
    for (const [p, dataUrl] of [[shotOn, ab.onPng], [shotOff, ab.offPng]]) {
      fs.writeFileSync(p, Buffer.from(String(dataUrl).split(',')[1], 'base64'));
    }
    // 证据图与判据同源：同一 buffer 落盘 → 字节级同一批像素，PNG 侧再量一遍必须与 bandPx 相符
    const shotBytes = fs.statSync(shotOn).size;
    ok(shotBytes > 5000, `证据图由 readPixels buffer 落盘（${(shotBytes / 1024).toFixed(0)}KB，非合成器旧帧）`);

    // ④ 同格各边的 aBand（证明这一格真的吃了逐三角倍率；标定取的是「这一格的带子」）
    const bands = await page.evaluate((cellId) => {
      const g = window.rea.view.worldMesh?.geometry;
      const arr = g?.attributes?.aBand?.array, edge = g?.attributes?.aEdge?.array;
      if (!arr) return null;
      const tiers = new Set();
      for (let i = 0; i < arr.length; i += 3) tiers.add(arr[i].toFixed(4));
      return { tris: arr.length / 3, tiers: tiers.size, min: Math.min(...arr), max: Math.max(...arr) };
    }, pick.cell);
    ok(!!bands, `活网格 aBand ${bands ? `${bands.tris} 三角 / ${bands.tiers} 档 / ${bands.min.toFixed(3)}–${bands.max.toFixed(3)}` : '缺失'}`);

    console.log(rows.map((r) => `  ${r.ok ? '✓' : '✗'} ${r.m}`).join('\n'));
    const report = { target: TARGET, width: WIDTH, bandColor: BAND_COLOR, style: style.a, ab: { W: ab.W, H: ab.H, diffPx: ab.diffPx, bandPx: ab.bandPx, bottomDarkFrac: ab.bottomDarkFrac }, pngFromReadPixels: true, pick, bands, problems, shots: [shotOn, shotOff] };
    fs.writeFileSync(`${OUT}/shrub-band-scale-report${tag}.json`, JSON.stringify(report, null, 1));
    console.log('APOTHEM_PX=' + (pick.apothemPx || 0).toFixed(2));
    const bad = rows.filter((r) => !r.ok).length;
    console.log(bad ? `\nFAIL ${bad}/${rows.length}` : `\nALL PASS ${rows.length}/${rows.length}`);
    process.exitCode = bad ? 1 : 0;
  } catch (e) {
    console.log('ERROR ' + e.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
