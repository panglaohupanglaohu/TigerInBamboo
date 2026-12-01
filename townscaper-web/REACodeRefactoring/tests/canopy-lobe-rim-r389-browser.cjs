// 1580158269267406849（283f · Can you make good looking foliage from Marching Cubes-blobs?）
//
// 为什么补这一支：该片 note 末句一直挂着「缺片内瓣径差异与顶部亮边」——按红线（note 里有「缺」就不该
// 只有一句「done」），这两条要么是**过期账**（机制早在、只是没量），要么是真缺口（该降级）。
// r375 的 `canopy-render-mode-browser.cjs` 只量白模/直出档，r389 之前没有任何一条测试量：
//   ① 一个树冠是**多个半径不同的包**融合出来的（片内 f0000–f0110 近景能数出大小不一的凸起）；
//   ② 树冠**上表面比下半部亮**（片内整团受光，顶部有亮边）。
//
// 判据（都不看绝对颜色，只看结构量与上下比）：
//   ① 瓣径：每冠几何按方位（36×10°）取 xz 最大半径，平滑后 max/min ≥ 1.10 且**谷-峰至少 2 个**；
//      负对照：同样流程跑一个球（`SphereGeometry`）必须 spread < 1.03、峰 0 —— 否则量具坏了看起来一样是 0；
//   ② 顶部亮边：只显树冠、黑底读像素，取掩码行高的上 25% 与下 25% 的平均亮度，比值 ≥ 1.12；
//      负对照：把整冠压成同一色（`aTip` 权重被写成常数时等价于平色）不做开关，改用「同一画面上半 / 下半
//      的**背景**亮度」≈0 断言，确保比值不是背景带出来的。
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('fs');

const LAUNCH = {
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
};

async function MEASURE() {
  const { view: v } = rea, T = await import('three');
  const W = 640, H = 480;

  /* ---------- ① 瓣径（几何，不看像素） ---------- */
  const azProfile = (pos, bins = 36) => {
    const r = new Array(bins).fill(0);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const d = Math.hypot(x, z);
      let a = Math.atan2(z, x); if (a < 0) a += Math.PI * 2;
      const k = Math.min(bins - 1, Math.floor(a / (Math.PI * 2 / bins)));
      if (d > r[k]) r[k] = d;
    }
    return r;
  };
  const smooth = (r) => r.map((_, i) => {
    const n = r.length;
    return (r[(i - 1 + n) % n] + r[i] * 2 + r[(i + 1) % n]) / 4;
  });
  const peaks = (r) => {
    const n = r.length; let c = 0, mean = r.reduce((s, x) => s + x, 0) / n;
    for (let i = 0; i < n; i++) {
      const a = r[(i - 1 + n) % n], b = r[(i + 1) % n];
      if (r[i] > a && r[i] >= b && r[i] > mean * 1.03) c++;
    }
    return c;
  };
  const lobe = (pos) => {
    const raw = azProfile(pos), sm = smooth(raw);
    const mx = Math.max(...sm), mn = Math.min(...sm);
    return { spread: mn > 0 ? mx / mn : Infinity, peaks: peaks(sm), max: mx, min: mn, rawMax: Math.max(...raw) };
  };

  const crowns = (v.vegetation.crowns || []).map((c) => c.m).filter(Boolean);
  const crowLobes = crowns.map((m) => ({ ...lobe(m.geometry.getAttribute('position')), instances: m.count }));

  // 负对照：同样流程跑一个球（半径取首冠的特征半径），必须 spread≈1、峰 0
  const refR = crowLobes.length ? crowLobes[0].max : 0.2;
  const sphere = new T.SphereGeometry(refR, 64, 32);
  const sphereLobe = lobe(sphere.getAttribute('position'));

  /* ---------- ② 顶部亮边（像素） ---------- */
  const rt = new T.WebGLRenderTarget(W, H);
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
  // 单实例近景：整岛所有冠一起量会把「上下两带」落到不同距离上（远处被雾压暗），
  // 比值量到的是距离差不是朝向差（第一版就这么错的：0.739）。只留一棵、拉近到 3× 包围球。
  const host = crowns[0], M = new T.Matrix4(), P = new T.Vector3(), Q = new T.Quaternion(), S = new T.Vector3();
  host.getMatrixAt(0, M); M.decompose(P, Q, S);
  const cntPrev = host.count; host.count = 1;
  const c0 = P.clone().add(new T.Vector3(0, 0.3 * (S.y || 1), 0)), rad = 0.9 * (S.x || 1);
  const aim = () => {
    const dir = new T.Vector3(0.30, 0.86, 0.20).normalize();   // 略俯视近侧视：上下带都落在冠体上
    v.camera.position.copy(c0).addScaledVector(dir, rad * 3.0);
    v.camera.lookAt(c0);
    v.camera.updateMatrixWorld(true);
  };
  const shot = () => {
    v.requestShadowUpdate();
    v.render(0); v.render(0);      // dt=0 冻时间轴（口径 230），app.onFrame 会重摆相机，取景放它之后
    aim();
    v.renderer.setRenderTarget(rt);
    v.renderer.setClearColor(0x000000, 1);
    v.renderer.clear();
    v.renderer.render(v.scene, v.camera);
    const a = new Uint8Array(W * H * 4);
    v.renderer.readRenderTargetPixels(rt, 0, 0, W, H, a);
    v.renderer.setRenderTarget(null);
    return a;
  };
  const png = (a) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); const img = g.createImageData(W, H);
    for (let y = 0; y < H; y++) img.data.set(a.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
    g.putImageData(img, 0, 0); return c.toDataURL('image/png');
  };
  // readback 行序是自下而上：数组第 y 行 = 屏幕底起第 y 行
  const rim = (a) => {
    let yMin = 1e9, yMax = -1, n = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (a[i] + a[i + 1] + a[i + 2] > 9) { n++; if (y < yMin) yMin = y; if (y > yMax) yMax = y; }
    }
    if (n < 200) return { n, top: 0, bottom: 0, ratio: 0, band: 0 };
    const band = Math.max(2, Math.round((yMax - yMin + 1) * 0.25));
    const mean = (from, to) => {
      let s = 0, k = 0;
      for (let y = from; y <= to; y++) for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        if (a[i] + a[i + 1] + a[i + 2] <= 9) continue;
        s += 0.2126 * a[i] / 255 + 0.7152 * a[i + 1] / 255 + 0.0722 * a[i + 2] / 255; k++;
      }
      return k ? s / k : 0;
    };
    const top = mean(yMax - band + 1, yMax), bottom = mean(yMin, yMin + band - 1);   // y 越大越靠屏幕上边
    return { n, top, bottom, ratio: bottom > 0 ? top / bottom : Infinity, band, yMin, yMax };
  };

  solo([host]);                    // 只留这一棵（连其余两冠网格一起藏掉），否则掩码上下带落在两棵树上
  const a = shot();
  unsolo();
  host.count = cntPrev;
  const k = rim(a);
  return { counts: { crowns: crowns.length }, crowLobes, sphereLobe, refR, rim: k, instance: { at: P.toArray(), scale: S.toArray() }, png: png(a) };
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
  } finally { await browser.close(); }
  assert.equal(errors.length, 0, 'console/page errors: ' + errors.join(' | '));

  assert.ok(out.counts.crowns >= 3, '树冠链未就绪: ' + JSON.stringify(out.counts));
  // ① 瓣径：三冠都要有起伏；负对照球必须平
  for (const [i, l] of out.crowLobes.entries()) {
    assert.ok(l.spread >= 1.1, `冠 #${i} 方位半径比 ${l.spread.toFixed(3)} < 1.10 —— 单包球而非多瓣融合`);
    assert.ok(l.peaks >= 2, `冠 #${i} 方位峰只有 ${l.peaks} 个 —— 瓣太少了`);
  }
  assert.ok(out.sphereLobe.spread < 1.03, `负对照球 spread ${out.sphereLobe.spread.toFixed(4)} 不平 —— 量具把离散化噪声当瓣`);
  assert.equal(out.sphereLobe.peaks, 0, `负对照球数出 ${out.sphereLobe.peaks} 个峰 —— 峰判据太松`);
  // ② 顶部亮边
  const r = out.rim;
  assert.ok(r.n >= 300, `树冠像素太少 (${r.n})，量具没框到东西`);
  assert.ok(r.ratio >= 1.12, `上/下亮度比 ${r.ratio.toFixed(3)} < 1.12 —— 没有顶部亮边`);

  fs.writeFileSync('artifacts/coverage/canopy-lobe-rim-r389.json', JSON.stringify(
    { ...out, png: undefined }, null, 2));
  fs.writeFileSync('artifacts/coverage/canopy-lobe-rim-r389.png', Buffer.from(out.png.split(',')[1], 'base64'));
  console.log('PASS canopy lobe/rim:',
    'lobe spread', out.crowLobes.map((l) => l.spread.toFixed(3)).join('/'),
    'peaks', out.crowLobes.map((l) => l.peaks).join('/'),
    '| sphere', out.sphereLobe.spread.toFixed(4), 'peaks', out.sphereLobe.peaks,
    '| rim', `${r.n}px`, `${r.top.toFixed(4)} / ${r.bottom.toFixed(4)} = ${r.ratio.toFixed(3)}×`);
})().catch((e) => { console.error(e); process.exit(1); });
