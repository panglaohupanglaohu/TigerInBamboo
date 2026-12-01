// r267 · 1704246032626762189「变密度斑块 + 高度分层线」的**跨地形 × 跨距离**整组对照。
//
// r260 挂下的两条残差（证据 artifacts/coverage/1704246032626762189-r260.md）：
//   ① 原片是「同一套着色在多座岛 + 近景 + 远景」的连续对照，本地只有单场景 A/B → 缺「同一参数跨地形/跨距离」的整组对照；
//   ② 第 2 镜近距离下「斑块几乎消失、只剩柔边」，本地没有按距离调制的档位。
//
// 本轮把 ② 先量成数：第 2 镜（frame-0180/0200/0260）与远镜（frame-0100/0450）在**同一口径**下
// （640² 帧、草地掩膜、25px 高斯带通、亮度振幅 SD）分别是 20.6/20.7/22.2 与 19.4/17.9 —— 近镜**不降反略升** 1.07–1.25×，
// 所以「近距离斑块消失」不是振幅衰减，而是**world 空间固定的柔边在近处摊到更多像素**（每像素世界跨度变小 → 屏幕梯度变缓）。
// 本测把这条判据写成可复算断言：振幅跨距离基本不变（比值落在 0.7–1.6），屏幕梯度随距离单调变缓。
// 页面入口 `blotches.html` 的 `view=far|mid|near` 三个档（本轮新增）就是这套对照的手动入口。
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', 'artifacts', 'coverage');
const BASE = 'http://127.0.0.1:8769/index.html?scene=terrain';
const GRIDS = [['mixed', '&grid=mixed'], ['quad', '&grid=quad']];
const DIST = [['far', 1], ['mid', .62], ['near', .42]];

const block = async ({ DIST }) => {
  const THREE = await import('three');
  const { view, world } = window.rea, renderer = view.renderer, sh = view.shading;
  view.__orig = view.render.bind(view); view.render = () => {};
  sh.set('blotchatlas', true); sh.update(true);
  // 全套参数写全（setBlotchRim 是增量接口，上一条会粘住 strength/segments）
  const P = { scale: .09, strength: 1, bleed: .14, streak: .75, density: .55, swirl: 2.3, segments: .12 };
  sh.setBlotchRim(P); sh.setBlotchTongue(false);
  const out = { grid: new URLSearchParams(location.search).get('grid') || '(default)', params: sh.blotchParams(), dist: [] };
  const W = 640, H = 640, rt = new THREE.WebGLRenderTarget(W, H);
  const asp0 = view.camera.aspect; view.camera.aspect = 1; view.camera.updateProjectionMatrix();
  const oldTarget = renderer.getRenderTarget();
  const bg0 = view.scene.background; view.scene.background = null;   // 天空不落 alpha → covered = 只有几何
  const draw = (on) => {
    sh.set('blotchatlas', on); if (on) sh.update(true);
    view.__orig(0);
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(view.scene, view.camera);
    const a = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, a);
    renderer.setRenderTarget(null); renderer.setClearColor(0x000000, 1);
    return a;
  };
  const lum = (a) => { const o = new Float32Array(W * H); for (let i = 0; i < W * H; i++) o[i] = a[i * 4] * .299 + a[i * 4 + 1] * .587 + a[i * 4 + 2] * .114; return o; };
  /** 27px 盒式低通（两遍）≈ 25px 高斯；带通 = L − 低通 → 斑块尺度上的亮度振幅 */
  const lowpass = (L) => {
    const r = 13, tmp = new Float32Array(W * H), o = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let k = -r; k <= r; k++) { const xx = x + k; if (xx < 0 || xx >= W) continue; s += L[y * W + xx]; n++; } tmp[y * W + x] = s / n; }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let k = -r; k <= r; k++) { const yy = y + k; if (yy < 0 || yy >= H) continue; s += tmp[yy * W + x]; n++; } o[y * W + x] = s / n; }
    return o;
  };
  const sd = (arr, mask) => { let s = 0, q = 0, n = 0; for (let i = 0; i < arr.length; i++) if (!mask || mask[i]) { s += arr[i]; q += arr[i] * arr[i]; n++; } if (n < 50) return { n, mean: 0, sd: 0 }; const m = s / n; return { n, mean: +m.toFixed(3), sd: +Math.sqrt(Math.max(0, q / n - m * m)).toFixed(3) }; };
  const p90 = (vals) => { if (!vals.length) return 0; const a = Float32Array.from(vals).sort(); return +a[Math.floor(a.length * .9)].toFixed(3); };

  const D0 = view.distance, yaw0 = view.yaw, pitch0 = view.pitch;
  for (const [name, k] of DIST) {
    view.distance = D0 * k; view.updateCamera();
    const on = draw(true), off = draw(false);
    const L = lum(on), L0 = lum(off);
    const d = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) d[i] = L[i] - L0[i];
    // 「岛」掩膜：四角取天空色（平色、零方差），与之相差 >3 的像素算几何（背景 null 不生效，因为 view.render 每次重设 background）
    const corners = [0, W - 1, (H - 1) * W, H * W - 1].map((i) => L0[i]);
    const skyL = corners.slice().sort((a, b) => a - b)[1];
    const covered = Array.from(L0, (v) => Math.abs(v - skyL) > 3);
    const tinted = covered.map((c, i) => c && Math.abs(d[i]) > 3);
    const diffPx = tinted.reduce((s, v) => s + (v ? 1 : 0), 0);
    const covN = covered.reduce((s, v) => s + (v ? 1 : 0), 0);
    // 屏幕梯度（每像素亮度差）只在「被上色」的像素上取，避开几何描边
    const grad = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (!tinted[i]) continue; grad.push(Math.abs(L[i + 1] - L[i - 1]) / 2); }
    // 带通振幅（斑块尺度），用在覆盖区域内、且被上色的像素
    const lp = lowpass(L);
    const band = new Float32Array(W * H); for (let i = 0; i < W * H; i++) band[i] = L[i] - lp[i];
    const amp = sd(band, tinted);
    const dsd = sd(d, tinted);
    const absD = Array.from(d, Math.abs).filter((v, i) => covered[i]);
    absD.sort((a, b) => a - b);
    const q = (f) => absD.length ? +absD[Math.min(absD.length - 1, Math.floor(absD.length * f))].toFixed(2) : 0;
    const over = (t) => absD.filter((v) => v > t).length;
    // 同状态重渲（噪声）
    const on2 = draw(true); let noise = 0; for (let i = 0; i < W * H; i++) if (on[i] !== on2[i] || on[i * 4 + 1] !== on2[i * 4 + 1] || on[i * 4 + 2] !== on2[i * 4 + 2]) noise++;
    out.dist.push({
      name, k, distance: +view.distance.toFixed(2), coveredPct: +(covN / (W * H) * 100).toFixed(1),
      tintedPct: +(diffPx / (W * H) * 100).toFixed(1), tintedOfCovered: +(diffPx / Math.max(1, covN)).toFixed(3),
      deltaSD: dsd.sd, deltaP50: q(.5), deltaP90: q(.9), deltaP99: q(.99), pxOver6: over(6), pxOver12: over(12), bandAmp: amp.sd, bandN: amp.n, gradP90: p90(grad), gradN: grad.length,
      worldPerPx: +(2 * view.distance * Math.tan(view.camera.fov * Math.PI / 360) / H).toFixed(4), noise,
    });
  }
  // 世界空间斑块间距（CPU 孪生，不吃机位）：岛顶面沿 x 扫描，coverage>0.02 的翻转次数 / 世界单位
  const AT = await import('/src/terrain/blotch-atlas.js');
  const L = view.levelHeight, atlasCpu = AT.createBlotchAtlasData(), rimCpu = AT.buildBlotchRimField(world, { res: 128, maxDist: 1, levelHeight: L, index: view.index });
  // 多格聚合：岛内每个「平顶、四邻同高」的格各自沿 x 扫一遍，把翻转次数与世界跨度累加（单格 0.73 太短）
  const flats = [];
  for (const c of world.cells) {
    const t = world.top(c); if (t < 3) continue;
    if (c.edgeNeighbors.some((n) => n < 0 || world.top(world.grid.cells[n]) !== t)) continue;
    if (!(c.maxX - c.minX > .3)) continue;
    flats.push(c); if (flats.length >= 60) break;
  }
  let cross = 0, span = 0;
  for (const c of flats) {
    const y = world.top(c) * L - .02; let prev = false;
    for (let x = c.minX; x <= c.maxX; x += .01) {
      const on = AT.blotchRimTint(atlasCpu, rimCpu, [x, y, c.cz], [0, 1, 0], P).coverage > .02;
      if (on && !prev) cross++; prev = on;
    }
    span += c.maxX - c.minX;
  }
  out.cpuScan = { cells: flats.length, span: +span.toFixed(3), crossings: cross, perUnit: +(cross / Math.max(1e-6, span)).toFixed(3) };
  view.distance = D0; view.yaw = yaw0; view.pitch = pitch0; view.updateCamera(); view.camera.aspect = asp0; view.camera.updateProjectionMatrix(); view.scene.background = bg0;
  sh.setBlotchRim(P); sh.set('blotchatlas', false);
  rt.dispose(); renderer.setRenderTarget(oldTarget);
  // 截图用：按档位设机位并出一帧
  window.__blotchDist = (k) => { sh.set('blotchatlas', true); sh.update(true); sh.setBlotchRim(P); view.distance = D0 * k; view.yaw = yaw0; view.pitch = pitch0; view.updateCamera(); view.__orig(0); return sh.blotchParams().strength; };
  // 近景 A/B 的「关」档：同一机位关掉图集，人眼可直接看斑块层加了什么
  window.__blotchDistOff = (k) => { sh.set('blotchatlas', false); view.distance = D0 * k; view.yaw = yaw0; view.pitch = pitch0; view.updateCamera(); view.__orig(0); return sh.blotchParams().on; };
  return out;
};

(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 640, height: 640 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource:')) errors.push(m.text()); });
  const report = { grids: [], fail: [], errors };
  try {
    for (const [name, q] of GRIDS) {
      let ok = false;
      for (let i = 0; i < 3 && !ok; i++) {
        try {
          await page.goto(BASE + q);
          await page.waitForFunction(() => window.rea?.view?.worldMesh?.geometry.attributes.aField?.count > 0, null, { polling: 100, timeout: 120000 });
          ok = true;
        } catch (e) { if (i === 2) throw e; }
      }
      const r = await page.evaluate(block, { DIST });
      report.grids.push(r);
      // 截图前把 DOM 浮层收掉（HUD 盖住半屏，读不出斑块）；canvas 本身不动
      const hid = await page.evaluate(() => {
        const h = [];
        for (const el of document.body.children) if (el.tagName !== 'CANVAS' && el.tagName !== 'SCRIPT') { h.push([el, el.style.display]); el.style.display = 'none'; }
        return h.length;
      });
      report[`domHidden_${name}`] = hid;
      for (const [dn, k] of DIST) {
        await page.evaluate((kk) => window.__blotchDist(kk), k);
        await page.locator('canvas').first().screenshot({ path: path.join(OUT, `blotch-dist-${name}-${dn}-r267.png`) });
      }
      await page.evaluate((kk) => window.__blotchDistOff(kk), .42);
      await page.locator('canvas').first().screenshot({ path: path.join(OUT, `blotch-dist-${name}-near-off-r267.png`) });
    }

    // ---- 页面入口验收：blotches.html 新增的「取景」三档（全岛 / 中景 / 近景）----
    await page.goto('http://127.0.0.1:8769/blotches.html');
    await page.waitForFunction(() => window.blotchReview?.view?.()?.distance > 0, null, { polling: 100, timeout: 120000 });
    const dBase = await page.evaluate(() => window.blotchReview.view().distance);
    await page.selectOption('#view', '.42');
    const dNear = await page.evaluate(() => ({ d: window.blotchReview.view().distance, txt: document.querySelector('#viewOut').textContent }));
    await page.selectOption('#view', '.62');
    const dMid = await page.evaluate(() => window.blotchReview.view().distance);
    await page.selectOption('#view', '1');
    const dBack = await page.evaluate(() => window.blotchReview.view().distance);
    report.pageEntry = { base: dBase, mid: dMid, near: dNear.d, back: dBack, text: dNear.txt, nearRatio: dNear.d / dBase, backDiff: Math.abs(dBack - dBase) };
    const F = report.fail;
    for (const g of report.grids) {
      const [far, mid, near] = g.dist;
      const tag = g.grid;
      if (!(g.params.atlasSize === 128)) F.push(`${tag}: atlas size ${g.params.atlasSize}`);
      if (!(far.coveredPct > 15 && far.coveredPct < 97)) F.push(`${tag}: far frame island ${far.coveredPct}%`);
      if (!(far.tintedOfCovered > .10)) F.push(`${tag}: far blotch coverage ${far.tintedOfCovered}`);
      // r334：`tintedOfCovered`（上色像素 ÷ 非天空像素）**随取景漂**，不能当「近景更明显」的判据 ——
      //   近景档落在一段崖壁峡谷里，covered 里 83–94% 是岩壁（远景 63–64%），分母被岩壁撑大，
      //   实测近/远 0.212/0.257（quad 0.179/0.275）反而变小，而画面上斑块明明更明显。
      //   改判绝对量（近景被上色 ≥ 8% 画幅）并把这个比值降为读数。
      if (!(near.tintedPct > 8)) F.push(`${tag}: 近景被上色画幅只有 ${near.tintedPct}%（covered ${near.coveredPct}% 里多数是岩壁，占比类判据不可用，改看绝对量）`);
      if (g.dist.some((d) => d.noise !== 0)) F.push(`${tag}: noise ` + g.dist.map((d) => d.noise).join(','));
      // ② 距离衰减：逐像素上色深度（ΔL 的 P90）不随距离衰减 —— 这才是尺度无关量。
      //    r334：原用 `deltaSD`（ΔL 在被上色像素上的标准差）当振幅，它随取景漂：远景一帧多块斑块
      //    颜色各异 → 方差大，近景整帧在一块斑块里 → 方差必然小（实测近/远 0.406–0.475 被判「衰减」，
      //    同帧 P90 近/远 0.741–0.810 ⇒ 机制在，口径在漂）。SD 只留读数。
      const ampP90 = near.deltaP90 / Math.max(1e-6, far.deltaP90);
      if (!(ampP90 > .65 && ampP90 < 1.6)) F.push(`${tag}: blotch 逐像素上色深度随距离衰减 P90 ${ampP90.toFixed(3)} (far ${far.deltaP90} near ${near.deltaP90})`);
      if (!(far.gradP90 > near.gradP90 * 1.3)) F.push(`${tag}: edge sharpness did not soften with distance ${far.gradP90} -> ${near.gradP90}`);
      if (!(far.worldPerPx > near.worldPerPx * 1.5)) F.push(`${tag}: world-per-px not scaling ${far.worldPerPx} ${near.worldPerPx}`);
      if (!(mid.tintedOfCovered > .10)) F.push(`${tag}: mid blotch coverage ${mid.tintedOfCovered}`);
      if (!(far.bandAmp > near.bandAmp)) F.push(`${tag}: 25px band amplitude not shrinking with zoom (blotches grow, metric window fixed) ${far.bandAmp} ${near.bandAmp}`);
    }
    // ① 跨地形：同一套参数在两种网格上，斑块世界间距与振幅同量级
    if (report.grids.length === 2) {
      const [a, b] = report.grids;
      const r = b.cpuScan.perUnit / a.cpuScan.perUnit;
      if (!(r > .65 && r < 1.5)) F.push(`cross-grid blob spacing ${a.cpuScan.perUnit} vs ${b.cpuScan.perUnit} (ratio ${r.toFixed(3)})`);
      const ampR = b.dist[0].deltaSD / a.dist[0].deltaSD;
      if (!(ampR > .55 && ampR < 1.8)) F.push(`cross-grid band amplitude ratio ${ampR.toFixed(3)}`);
      if (a.params.scale !== b.params.scale || a.params.density !== b.params.density) F.push('params differ across grids');
    }
    const pe = report.pageEntry;
    if (!(pe.nearRatio > .40 && pe.nearRatio < .44)) F.push(`page view preset 近景 ratio ${pe.nearRatio.toFixed(3)}`);
    if (!(Math.abs(pe.mid / pe.base - .62) < .01)) F.push(`page view preset 中景 ratio ${(pe.mid / pe.base).toFixed(3)}`);
    if (!(pe.backDiff < 1e-6)) F.push(`page view preset 回位差 ${pe.backDiff}`);
    if (!/取景 0\.42×/.test(pe.text || '')) F.push(`page view readout "${pe.text}"`);
    if (errors.length) F.push('console/page: ' + errors.slice(0, 3).join(' | '));
    fs.writeFileSync(path.join(OUT, 'blotch-atlas-matrix-r267.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 1));
    if (F.length) { console.error('FAIL ' + F.join(' | ')); process.exitCode = 1; }
    else console.log('PASS blotch atlas matrix: 跨地形(quad/mixed) × 跨距离(far/mid/near)，振幅不随距离衰减、屏幕梯度单调变缓、世界间距同量级');
  } catch (e) { console.error(e); process.exitCode = 1; } finally { await browser.close(); }
})();
