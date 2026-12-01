// 1580162341668237312（155f · 球并集树冠）+ 1313841094069817344 的白模/直出档 —— 树冠链默认档恒等（r375）
//
// 为什么补这一支：r370 给 `src/life/vegetation.js` 加了两档（草/灌木/树冠/树干/墙卡），
// 但 `tests/canopy-browser.cjs` 只断言「共享树冠网格 + impostor 输入」，**不看像素**；
// 268f 片（`1313841094069817344`）的 done 里「树冠跟着白模一起变米白」就压在这条链上。
// r372 的 `render-modes-props-r372-browser.cjs` 量了鸟/装饰/船/灯塔，**树冠一条没量**。
//
// 判据（只显树冠、黑底读像素；口径 226：不做层开/关差分，alpha 间隙会把背景算进来）：
//   ① 正常档树冠必须有像素（≥400px），否则 skip 报错，不许假绿；
//   ② 白模：sat 落到正常档一半以下 且 mean 抬升 >0.02；
//   ③ 直出：太阳压到 0.15 后亮度 ≥1.15×（只留 albedo、光照项全跳过）；
//   ④ 回位：关档后与基线**逐像素 maxDiff 0**（默认档恒等 —— r370 注入的是 `color_fragment` 之后一段
//      `if (uWhiteModel > 0.5)`，uniform 为 0 时必须一位不动）；
//   ⑤ 负对照：树干（Lambert 链，r370 同批挂档）在只显树干时必须也跟档 —— 否则「树冠变白」可能只是
//      树冠那条 shader 恰好把颜色写死、与档无关。
const { chromium } = require('playwright'), assert = require('node:assert/strict');
const fs = require('fs');

const LAUNCH = {
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
};

async function MEASURE() {
  const { view: v } = rea, T = await import('three');
  const W = 640, H = 480;
  const rt = new T.WebGLRenderTarget(W, H);
  const collect = (o, out = []) => { o.traverse((c) => { if (c.isMesh) out.push(c); }); return out; };

  const crowns = (v.vegetation.crowns || []).map((c) => c.m).filter(Boolean);
  // 树干：vegetation 里跟树冠同批挂档的 Lambert 链（有就量，没有就跳）
  const trunks = [];
  for (const k of ['trunks', 'trunkMeshes']) {
    const list = v.vegetation[k];
    if (Array.isArray(list)) for (const it of list) { const m = it && (it.m || it); if (m && m.isMesh) trunks.push(m); }
  }

  const bgPrev = v.scene.background;
  const solo = (meshes) => {
    v.scene.traverse((o) => { if (o === v.scene || o.isLight) return; if (o.userData.__vis === undefined) o.userData.__vis = o.visible; o.visible = false; });
    for (const m of meshes) { m.visible = true; for (let a = m.parent; a && a !== v.scene; a = a.parent) a.visible = true; }
    v.scene.background = null;
  };
  const unsolo = () => {
    v.scene.background = bgPrev;
    v.scene.traverse((o) => { if (o.userData.__vis !== undefined) { o.visible = o.userData.__vis; delete o.userData.__vis; } });
  };
  const png = (a) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); const img = g.createImageData(W, H);
    for (let y = 0; y < H; y++) img.data.set(a.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
    g.putImageData(img, 0, 0); return c.toDataURL('image/png');
  };
  let aimMeshes = [];
  const aim = (meshes) => {
    if (!meshes.length) return;
    const box = new T.Box3();
    for (const m of meshes) box.expandByObject(m);
    if (box.isEmpty()) return;
    const c = box.getCenter(new T.Vector3()), r = Math.max(box.getSize(new T.Vector3()).length(), 0.12);
    const dir = new T.Vector3(0.62, 0.66, 0.42).normalize();
    v.camera.position.copy(c).addScaledVector(dir, r * 1.15);
    v.camera.lookAt(c);
    v.camera.updateMatrixWorld(true);
  };
  const shot = (keepPng) => {
    v.requestShadowUpdate();
    // dt=0 冻时间轴：植被摆动按 `view.time` 推进，dt>0 时同状态两帧差分上万像素（口径：判红前先冻时钟）
    v.render(0); v.render(0);           // app 的 onFrame 会重摆相机 —— 取景必须在它之后
    aim(aimMeshes);
    v.renderer.setRenderTarget(rt);
    v.renderer.setClearColor(0x000000, 1);
    v.renderer.clear();
    v.renderer.render(v.scene, v.camera);
    const a = new Uint8Array(W * H * 4);
    v.renderer.readRenderTargetPixels(rt, 0, 0, W, H, a);
    v.renderer.setRenderTarget(null);
    return keepPng ? { a, png: png(a) } : { a };
  };
  const stats = (a) => {
    let sat = 0, lum = 0, n = 0;
    for (let i = 0; i < a.length; i += 4) {
      const R = a[i] / 255, G = a[i + 1] / 255, B = a[i + 2] / 255;
      if (R + G + B <= 3 / 255) continue;
      const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
      sat += mx > 0 ? (mx - mn) / mx : 0;
      lum += 0.2126 * R + 0.7152 * G + 0.0722 * B;
      n++;
    }
    return { n, sat: n ? sat / n : 0, mean: n ? lum / n : 0 };
  };
  const maxDiff = (a, b) => { let m = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); if (d > m) m = d; } return m; };
  const setMode = (m) => {
    try { v.setDebug('lightonly', false); } catch {}
    try { v.setDebug('textureonly', false); } catch {}
    if (m === 'white') v.setDebug('lightonly', true);
    if (m === 'albedo') v.setDebug('textureonly', true);
  };

  const out = { counts: { crowns: crowns.length, trunks: trunks.length } };
  const run = (key, meshes, wantPng) => {
    setMode('normal'); solo(meshes); aimMeshes = meshes;
    const base = shot(wantPng);
    const r = { normal: stats(base.a) };
    if (wantPng) r.png_normal = base.png;

    setMode('white'); const w = shot(wantPng); r.white = stats(w.a);
    if (wantPng) r.png_white = w.png;

    setMode('normal'); const back = shot(false); r.returnMaxDiff = maxDiff(base.a, back.a);

    // 直出：太阳压到 0.15，两档对比
    const sunI = v.sun.intensity;
    setMode('normal'); v.sun.intensity = 0.15; const dimN = stats(shot(false).a);
    setMode('albedo'); const dimA = stats(shot(false).a);
    setMode('normal'); v.sun.intensity = sunI;
    r.dimNormal = dimN;
    r.dimAlbedo = dimA;
    r.dimGain = dimN.mean > 0 ? dimA.mean / dimN.mean : 0;
    unsolo();
    return r;
  };

  out.crown = run('crown', crowns, true);
  if (trunks.length) out.trunk = run('trunk', trunks, false);
  setMode('normal');
  unsolo();
  return out;
}

(async () => {
  const browser = await chromium.launch(LAUNCH);
  const p = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  let out;
  try {
    await p.goto('http://localhost:8769/index.html?scene=terrain');
    await p.waitForFunction(() => window.rea?.view?.vegetation?.crowns);
    out = await p.evaluate(MEASURE);
  } finally {
    await browser.close();
  }
  assert.equal(errors.length, 0, 'console/page errors: ' + errors.join(' | '));

  const c = out.crown;
  assert.ok(out.counts.crowns >= 3, '树冠链未就绪: ' + JSON.stringify(out.counts));
  assert.ok(c.normal.n >= 400, `正常档树冠像素太少 (${c.normal.n})，量具没框到东西`);
  assert.ok(c.white.sat < c.normal.sat * 0.5, `白模 sat 未减半: ${c.normal.sat.toFixed(4)} → ${c.white.sat.toFixed(4)}`);
  assert.ok(c.white.mean > c.normal.mean + 0.02, `白模 mean 未抬升: ${c.normal.mean.toFixed(4)} → ${c.white.mean.toFixed(4)}`);
  assert.ok(c.dimGain >= 1.15, `直出档亮度未见提升: ${c.dimGain.toFixed(3)}×`);
  assert.equal(c.returnMaxDiff, 0, `关档未回位（默认档不恒等）: maxDiff ${c.returnMaxDiff}`);

  if (out.trunk) {
    const t = out.trunk;
    assert.ok(t.white.sat < t.normal.sat * 0.5, `树干白模 sat 未减半: ${t.normal.sat.toFixed(4)} → ${t.white.sat.toFixed(4)}`);
    assert.equal(t.returnMaxDiff, 0, `树干关档未回位: maxDiff ${t.returnMaxDiff}`);
  }

  fs.writeFileSync('artifacts/coverage/canopy-render-mode-r375.json', JSON.stringify(
    { ...out, crown: { ...c, png_normal: undefined, png_white: undefined } }, null, 2));
  for (const [k, v] of [['normal', c.png_normal], ['white', c.png_white]]) {
    fs.writeFileSync(`artifacts/coverage/canopy-render-mode-r375-${k}.png`, Buffer.from(v.split(',')[1], 'base64'));
  }
  console.log('PASS canopy render-mode:',
    `crown n ${c.normal.n}px sat ${c.normal.sat.toFixed(4)}→${c.white.sat.toFixed(4)}`,
    `mean ${c.normal.mean.toFixed(4)}→${c.white.mean.toFixed(4)}`,
    `dim ${c.dimGain.toFixed(2)}×`, `returnMaxDiff ${c.returnMaxDiff}`,
    out.trunk ? `| trunk sat ${out.trunk.normal.sat.toFixed(4)}→${out.trunk.white.sat.toFixed(4)} return ${out.trunk.returnMaxDiff}` : '| no trunk chain');
})().catch((e) => { console.error(e); process.exit(1); });
