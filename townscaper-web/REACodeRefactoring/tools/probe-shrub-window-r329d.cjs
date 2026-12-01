// r329 探针 ④：`?enhance=0` 下（不做场景组合覆写）tall/low 两个窗口的开关差与色彩参考。
// 目的：给门禁测试定新口径（色彩参考取页面活值，而不是硬编码 #e2723f）。
const { chromium } = require('playwright');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = process.argv[2] || 'http://127.0.0.1:8769/index.html?scene=terrain&enhance=0';

(async () => {
  const browser = await chromium.launch({
    executablePath: CHROME, headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => window.rea?.view?.renderer?.info?.render?.calls > 0, null, { polling: 200, timeout: 90000 });
  await page.waitForFunction(() => (window.rea?.world?.cells?.length || 0) > 200, null, { polling: 200, timeout: 90000 });
  await page.waitForTimeout(900);
  const r = await page.evaluate(() => {
    const { view, world } = window.rea;
    const L = view.levelHeight || 1;
    document.getElementById('hud')?.style.setProperty('display', 'none');
    const pick = (want) => {
      let best = null;
      for (const c of world.cells) {
        const g = world.top(c);
        if (!g || !c.pts || c.pts.length < 3) continue;
        let drop = 0, dIdx = 0;
        for (let i = 0; i < c.pts.length; i++) { const o = world.neighbor(c, i); const d = o ? g - world.top(o) : 0; if (d > drop) { drop = d; dIdx = i; } }
        if (want === 'tall' ? drop >= 4 && (!best || drop > best.drop) : drop === 1 && g <= 2 && !best) {
          const cx = c.pts.reduce((s, p) => s + p.x, 0) / c.pts.length, cz = c.pts.reduce((s, p) => s + p.z, 0) / c.pts.length;
          const a = c.pts[dIdx], b = c.pts[(dIdx + 1) % c.pts.length];
          best = { id: c.id, x: cx, z: cz, y: g * L, drop, edge: { x: (a.x + b.x) / 2, y: g * L, z: (a.z + b.z) / 2 } };
        }
      }
      return best;
    };
    const tall = pick('tall'), low = pick('low');
    const gl = view.renderer.getContext(), W = view.renderer.domElement.width, H = view.renderer.domElement.height;
    const ref = view.shrubColor.value; const refV = [ref.r, ref.g, ref.b].map((v) => Math.round(v * 255));
    const shoot = (spot) => {
      view.target.set(spot.x, spot.y, spot.z); view.yaw = Math.PI * 0.25; view.pitch = 1.32; view.distance = 4.5; view.updateCamera();
      const proj = (p) => { const v = new view.target.constructor(p.x, p.y, p.z).project(view.camera); return [v.x * 0.5 + 0.5, -v.y * 0.5 + 0.5]; };
      const cN = proj({ x: spot.x, y: spot.y, z: spot.z }), eN = proj(spot.edge);
      const box = (b, n, size) => {
        const sx = n[0] * W, sy = n[1] * H;
        const x0 = Math.max(0, Math.min(W - size, Math.round(sx - size / 2))), y0 = Math.max(0, Math.min(H - size, Math.round(sy - size / 2)));
        let o = 0, t = 0;
        for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
          const p = ((H - 1 - (y0 + y)) * W + (x0 + x)) * 4; t++;
          const r0 = b[p], g0 = b[p + 1], b0 = b[p + 2];
          const n1 = Math.hypot(r0, g0, b0) || 1, n2 = Math.hypot(refV[0], refV[1], refV[2]) || 1;
          const cos = (r0 * refV[0] + g0 * refV[1] + b0 * refV[2]) / (n1 * n2);
          const lum = (r0 + g0 + b0) / (refV[0] + refV[1] + refV[2] || 1);
          if (cos > 0.995 && lum > 0.62 && lum < 1.25) o++;
        }
        return +(o / t).toFixed(4);
      };
      const grab = () => { view.render(0); const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
      view.setDebug('shrubtex', true); const on = grab();
      view.setDebug('shrubtex', false); const off = grab();
      view.setDebug('shrubtex', true);
      let diff = 0; for (let p = 0; p < W * H; p++) { const i = p * 4; if (Math.abs(on[i] - off[i]) + Math.abs(on[i + 1] - off[i + 1]) + Math.abs(on[i + 2] - off[i + 2]) > 12) diff++; }
      return { onCenter: box(on, cN, 100), offCenter: box(off, cN, 100), onEdge: box(on, eN, 100), offEdge: box(off, eN, 100), diffPx: diff };
    };
    return { refV, tallSpot: tall, lowSpot: low, tall: shoot(tall), low: shoot(low), enh: view.sceneEnhancement?.enabled?.() ?? null, c11: view.c11 ? { ...view.c11.on } : null, programs: view.renderer.info.programs?.length };
  });
  console.log(JSON.stringify({ url: URL, ...r, errs: errs.slice(0, 3) }, null, 1));
  await Promise.race([page.close({ runBeforeUnload: false }).catch(() => {}), new Promise((r) => setTimeout(r, 8000))]);
  await Promise.race([browser.close().catch(() => {}), new Promise((r) => setTimeout(r, 8000))]);
  process.exit(0);
})().catch((e) => { console.error('PROBE FAIL', e); process.exit(1); });
