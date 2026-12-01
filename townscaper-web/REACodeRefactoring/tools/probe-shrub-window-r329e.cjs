// r329 探针 ⑤：定新判据的读数口径 —— 窗口内「开/关差分像素占比」（不依赖色彩阈值）+ 页面活色值 hex。
const { chromium } = require('playwright');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = process.argv[2] || 'http://127.0.0.1:8769/index.html?scene=terrain&enhance=0';

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => window.rea?.view?.renderer?.info?.render?.calls > 0, null, { polling: 200, timeout: 90000 });
  await page.waitForFunction(() => (window.rea?.world?.cells?.length || 0) > 200, null, { polling: 200, timeout: 90000 });
  await page.waitForTimeout(900);
  const r = await page.evaluate(() => {
    const { view, world } = window.rea;
    const L = view.levelHeight || 1;
    document.getElementById('hud')?.style.setProperty('display', 'none');
    const pick = (mode) => {
      let best = null;
      for (const c of world.cells) {
        const g = world.top(c);
        if (!g || !c.pts || c.pts.length < 3) continue;
        let drop = 0, dIdx = 0;
        for (let i = 0; i < c.pts.length; i++) { const o = world.neighbor(c, i); const d = o ? g - world.top(o) : 0; if (d > drop) { drop = d; dIdx = i; } }
        const ok = mode === 'tall' ? drop >= 4 && (!best || drop > best.drop) : drop === 1 && g <= 2 && !best;
        if (!ok) continue;
        const cx = c.pts.reduce((s, p) => s + p.x, 0) / c.pts.length, cz = c.pts.reduce((s, p) => s + p.z, 0) / c.pts.length;
        const a = c.pts[dIdx], b = c.pts[(dIdx + 1) % c.pts.length];
        best = { id: c.id, x: cx, z: cz, y: g * L, drop, edge: { x: (a.x + b.x) / 2, y: g * L, z: (a.z + b.z) / 2 } };
      }
      return best;
    };
    const gl = view.renderer.getContext(), W = view.renderer.domElement.width, H = view.renderer.domElement.height;
    const grab = () => { view.render(0); const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
    const shoot = (spot) => {
      view.target.set(spot.x, spot.y, spot.z); view.yaw = Math.PI * 0.25; view.pitch = 1.32; view.distance = 4.5; view.updateCamera();
      const proj = (p) => { const v = new view.target.constructor(p.x, p.y, p.z).project(view.camera); return [v.x * 0.5 + 0.5, -v.y * 0.5 + 0.5]; };
      const cN = proj({ x: spot.x, y: spot.y, z: spot.z }), eN = proj(spot.edge);
      const share = (on, off, n, size) => {
        const sx = n[0] * W, sy = n[1] * H;
        const x0 = Math.max(0, Math.min(W - size, Math.round(sx - size / 2))), y0 = Math.max(0, Math.min(H - size, Math.round(sy - size / 2)));
        let d = 0, t = 0; const hist = new Map();
        for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
          const p = ((H - 1 - (y0 + y)) * W + (x0 + x)) * 4; t++;
          if (Math.abs(on[p] - off[p]) + Math.abs(on[p + 1] - off[p + 1]) + Math.abs(on[p + 2] - off[p + 2]) > 12) d++;
          const k = [on[p] >> 4, on[p + 1] >> 4, on[p + 2] >> 4].join(',');
          hist.set(k, (hist.get(k) || 0) + 1);
        }
        const top = [...hist.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n2]) => [k.split(',').map((v) => (v << 4) + 8).join(','), +(n2 / t).toFixed(3)]);
        return { diffShare: +(d / t).toFixed(4), top };
      };
      view.setDebug('shrubtex', true); const on = grab();
      view.setDebug('shrubtex', false); const off = grab();
      view.setDebug('shrubtex', true);
      return { center: share(on, off, cN, 100), edge: share(on, off, eN, 100) };
    };
    return {
      shrubHex: '#' + view.shrubColor.value.getHexString(),
      style: [view.shrubStyle.value.x, view.shrubStyle.value.y, view.shrubStyle.value.z, view.shrubStyle.value.w],
      enh: view.sceneEnhancement?.enabled?.() ?? null,
      tall: shoot(pick('tall')), low: shoot(pick('low')),
    };
  });
  console.log(JSON.stringify({ url: URL, ...r }, null, 1));
  await Promise.race([page.close({ runBeforeUnload: false }).catch(() => {}), new Promise((r) => setTimeout(r, 8000))]);
  await Promise.race([browser.close().catch(() => {}), new Promise((r) => setTimeout(r, 8000))]);
  process.exit(0);
})().catch((e) => { console.error('PROBE FAIL', e); process.exit(1); });
