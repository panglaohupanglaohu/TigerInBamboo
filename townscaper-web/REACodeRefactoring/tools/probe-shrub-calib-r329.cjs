// r329 探针 ⑥：定标 —— 同一台机器上「预设已落地（默认 URL）」与「预设不介入（enhance=0）」两种状态的窗口读数。
// 每态各跑 2 次独立加载，检查：(a) 两次是否逐值相同（=r328 的「3 画 1 不画」是不是这里来的）；
// (b) 色彩参考取页面活值（getHexString 是 sRGB，和 readPixels 同空间）时，格心/格沿占比落在哪。
const { chromium } = require('playwright');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const CASES = [
  { tag: 'preset', url: 'http://127.0.0.1:8769/index.html?scene=terrain' },
  { tag: 'raw', url: 'http://127.0.0.1:8769/index.html?scene=terrain&enhance=0' },
];

const PROBE = () => {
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
  const hex = view.shrubColor.value.getHexString();
  const ref = [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
  const refN = Math.hypot(...ref) || 1, refS = ref[0] + ref[1] + ref[2] || 1;
  const grab = () => { view.render(0); const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
  const win = (on, off, n, size) => {
    const sx = n[0] * W, sy = n[1] * H;
    const x0 = Math.max(0, Math.min(W - size, Math.round(sx - size / 2))), y0 = Math.max(0, Math.min(H - size, Math.round(sy - size / 2)));
    let d = 0, same = 0, t = 0;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const p = ((H - 1 - (y0 + y)) * W + (x0 + x)) * 4; t++;
      if (Math.abs(on[p] - off[p]) + Math.abs(on[p + 1] - off[p + 1]) + Math.abs(on[p + 2] - off[p + 2]) > 12) d++;
      const r0 = on[p], g0 = on[p + 1], b0 = on[p + 2];
      const cos = (r0 * ref[0] + g0 * ref[1] + b0 * ref[2]) / ((Math.hypot(r0, g0, b0) || 1) * refN);
      const lum = (r0 + g0 + b0) / refS;
      if (cos > 0.97 && lum > 0.55 && lum < 1.25) same++;
    }
    return { diff: +(d / t).toFixed(4), hue: +(same / t).toFixed(4), px: t };
  };
  const shoot = (spot) => {
    view.target.set(spot.x, spot.y, spot.z); view.yaw = Math.PI * 0.25; view.pitch = 1.32; view.distance = 4.5; view.updateCamera();
    const proj = (p) => { const v = new view.target.constructor(p.x, p.y, p.z).project(view.camera); return [v.x * 0.5 + 0.5, -v.y * 0.5 + 0.5]; };
    const cN = proj({ x: spot.x, y: spot.y, z: spot.z }), eN = proj(spot.edge);
    view.setDebug('shrubtex', true); const on = grab();
    view.setDebug('shrubtex', false); const off = grab();
    view.setDebug('shrubtex', true);
    return { center: win(on, off, cN, 100), edge: win(on, off, eN, 100) };
  };
  return {
    hex: '#' + hex, style: [view.shrubStyle.value.x, view.shrubStyle.value.y, view.shrubStyle.value.z, view.shrubStyle.value.w],
    enh: view.sceneEnhancement?.enabled?.() ?? null, c11: view.c11 ? { ...view.c11.on } : null,
    tall: shoot(pick('tall')), low: shoot(pick('low')),
  };
};

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const out = [];
  for (const cs of CASES) {
    for (let k = 0; k < 2; k++) {
      const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
      await page.goto(cs.url, { waitUntil: 'load' });
      await page.waitForFunction(() => window.rea?.view?.renderer?.info?.render?.calls > 0, null, { polling: 200, timeout: 90000 });
      await page.waitForFunction(() => (window.rea?.world?.cells?.length || 0) > 200, null, { polling: 200, timeout: 90000 });
      // 预设态要等组合真落地；raw 态也用同一个等待，保证两次口径一致
      await page.evaluate(async () => { try { await window.rea.view.sceneEnhancement?.settled?.(); } catch (e) {} });
      await page.waitForTimeout(1200);
      const r = await page.evaluate(PROBE);
      const row = { case: cs.tag, run: k + 1, ...r };
      out.push(row);
      console.log(JSON.stringify({ case: cs.tag, run: k + 1, hex: r.hex, style: r.style, enh: r.enh, tallC: r.tall.center.diff, tallE: r.tall.edge.diff, lowC: r.low.center.diff, lowE: r.low.edge.diff, tallHue: r.tall.center.hue, lowHue: r.low.edge.hue }));
      await Promise.race([page.close({ runBeforeUnload: false }).catch(() => {}), new Promise((r) => setTimeout(r, 8000))]);
    }
  }
  require('node:fs').writeFileSync('artifacts/coverage/_probe-shrub-calib-r329.json', JSON.stringify(out, null, 1));
  console.log('WROTE _probe-shrub-calib-r329.json');
  await Promise.race([browser.close().catch(() => {}), new Promise((r) => setTimeout(r, 8000))]);
  process.exit(0);
})().catch((e) => { console.error('PROBE FAIL', e); process.exit(1); });
