// r328 探针：`shrub-wide-band-browser.cjs` 的 tall 观测点量不到橙像素（diff.tall -0.0028）。
// 要分开的三件事：① `setDebug('shrubtex')` 有没有真改到 uniform；② 观测点是否真的在画幅里、被谁挡住；
// ③ 全岛默认机位下开/关到底差多少像素（若全岛差很多 → 机制在，是观测点/窗口选错）。
const { chromium } = require('playwright');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

(async () => {
  const browser = await chromium.launch({
    executablePath: CHROME, headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });

  await page.goto('http://127.0.0.1:8769/index.html?scene=terrain', { waitUntil: 'load' });
  await page.waitForFunction(() => window.rea?.view?.renderer?.info?.render?.calls > 0, null, { polling: 200, timeout: 90000 });
  await page.waitForFunction(() => (window.rea?.world?.cells?.length || 0) > 200, null, { polling: 200, timeout: 90000 });

  // 1) 开关到底改了什么
  const uni = await page.evaluate(() => {
    const { view } = window.rea;
    const host = view.mesh || view.terrainMesh;
    const found = [];
    view.scene.traverse((o) => {
      const u = o.material?.uniforms;
      if (u && (u.uShrub || u.uShrubStyle)) found.push({ name: o.name || o.type, hasShrub: !!u.uShrub, shrub: u.uShrub?.value, mat: o.material.type });
    });
    const before = { shrubOn: view.shrubOn?.value, hostHasMesh: !!view.mesh };
    view.setDebug('shrubtex', false);
    const offVal = view.shrubOn?.value;
    view.setDebug('shrubtex', true);
    const onVal = view.shrubOn?.value;
    return { before, offVal, onVal, carriers: found.slice(0, 8), nCarriers: found.length, hostType: host?.material?.type };
  });

  // 2) 全岛级开/关差分（默认机位，HUD 藏掉，冻结时间）
  const global = await page.evaluate(async () => {
    const { view } = window.rea;
    document.getElementById('hud')?.style.setProperty('display', 'none');
    const gl = view.renderer.getContext(), W = view.renderer.domElement.width, H = view.renderer.domElement.height;
    const shot = () => { view.render(0); const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
    view.setDebug('shrubtex', true); const a = shot();
    view.setDebug('shrubtex', false); const b = shot();
    let n = 0, orangeOn = 0, orangeOff = 0;
    const isOrange = (r, g, bb) => r > 130 && r - g > 45 && r - bb > 60;
    for (let p = 0; p < W * H; p++) {
      const i = p * 4;
      if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 12) n++;
      if (isOrange(a[i], a[i + 1], a[i + 2])) orangeOn++;
      if (isOrange(b[i], b[i + 1], b[i + 2])) orangeOff++;
    }
    view.setDebug('shrubtex', true);
    return { W, H, diffPx: n, pct: +(100 * n / (W * H)).toFixed(2), orangeOn, orangeOff };
  });

  // 3) tall 观测点：几何、屏幕位置、是否被挡
  const spot = await page.evaluate(() => {
    const { view, world } = window.rea;
    const L = view.levelHeight || 1;
    let tall = null;
    for (const c of world.cells) {
      const g = world.top(c);
      if (!g || !c.pts || c.pts.length < 3) continue;
      let drop = 0, deepIdx = -1;
      for (let i = 0; i < c.pts.length; i++) { const o = world.neighbor(c, i); const d = o ? g - world.top(o) : 0; if (d > drop) { drop = d; deepIdx = i; } }
      if (drop >= 4 && (!tall || drop > tall.drop)) {
        const cx = c.pts.reduce((s, p) => s + p.x, 0) / c.pts.length;
        const cz = c.pts.reduce((s, p) => s + p.z, 0) / c.pts.length;
        tall = { id: c.id, x: cx, z: cz, top: g, y: g * L, drop, deepIdx, npts: c.pts.length };
      }
    }
    // 这一格的顶面 aEdge 值分布（-1 档是否落在它身上）
    const vals = new Map();
    view.scene.traverse((o) => {
      if (!o.isMesh || o.geometry?.getAttribute?.('aEdge') == null) return;
      const e = o.geometry.getAttribute('aEdge').array;
      let n1 = 0; for (let i = 0; i < e.length; i++) if (Math.round(e[i] * 1000) / 1000 === -1) n1++;
      vals.set(o.name || o.type, { verts: e.length, minus1: n1 });
    });
    return { tall, carriers: [...vals.entries()].slice(0, 8) };
  });

  // 4) 在 tall 点用四组机位各拍 on/off，报窗口橙占比 + 可见性
  const shoot = async (pitch, distance, tag) => {
    const r = await page.evaluate(({ spot, pitch, distance }) => {
      const { view } = window.rea;
      const grab = () => {
        view.render(0.0);
        const gl = view.renderer.getContext(), W = view.renderer.domElement.width, H = view.renderer.domElement.height;
        const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return { b, W, H };
      };
      view.target.set(spot.x, spot.y, spot.z);
      view.yaw = Math.PI * 0.25; view.pitch = pitch; view.distance = distance;
      view.updateCamera();
      const v = view.target.clone().project(view.camera);
      const W = view.renderer.domElement.width, H = view.renderer.domElement.height;
      const sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H;
      const isOrange = (r, g, bb) => r > 130 && r - g > 45 && r - bb > 60;
      const box = (img, box) => {
        const x0 = Math.max(0, Math.min(img.W - box, Math.round(sx - box / 2))), y0 = Math.max(0, Math.min(img.H - box, Math.round(sy - box / 2)));
        let o = 0, n = 0;
        for (let y = 0; y < box; y++) for (let x = 0; x < box; x++) {
          const p = ((img.H - 1 - (y0 + y)) * img.W + (x0 + x)) * 4;
          n++; if (isOrange(img.b[p], img.b[p + 1], img.b[p + 2])) o++;
        }
        return +(o / n).toFixed(4);
      };
      view.setDebug('shrubtex', true); const on = grab();
      view.setDebug('shrubtex', false); const off = grab();
      view.setDebug('shrubtex', true);
      let n = 0;
      for (let p = 0; p < on.W * on.H; p++) { const i = p * 4; if (Math.abs(on.b[i] - off.b[i]) + Math.abs(on.b[i + 1] - off.b[i + 1]) + Math.abs(on.b[i + 2] - off.b[i + 2]) > 12) n++; }
      return { sx: Math.round(sx), sy: Math.round(sy), inFrame: Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1, diffPx: n, onShare: box(on, 100), offShare: box(off, 100), onShare200: box(on, 200) };
    }, { spot: spot.tall, pitch, distance });
    await page.screenshot({ path: `artifacts/coverage/_probe-shrubwide-${tag}-on.png` });
    return r;
  };

  const shots = {};
  shots.topDown450 = await shoot(1.32, 4.5, 'topdown450');
  shots.topDown300 = await shoot(1.35, 3.0, 'topdown300');
  shots.tilt1000 = await shoot(0.85, 10.0, 'tilt1000');
  shots.topDown900 = await shoot(1.45, 9.0, 'topdown900');

  console.log(JSON.stringify({ uni, global, spot, shots, errs: errs.slice(0, 5) }, null, 1));
  await Promise.race([page.close({ runBeforeUnload: false }).catch(() => {}), new Promise((r) => setTimeout(r, 5000))]);
  await Promise.race([browser.close().catch(() => {}), new Promise((r) => setTimeout(r, 5000))]);
  process.exit(0);
})().catch((e) => { console.error('PROBE FAIL', e); process.exit(1); });
