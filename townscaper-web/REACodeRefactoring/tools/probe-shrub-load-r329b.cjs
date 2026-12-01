// r329 探针 ②：把「画出多少灌木」落成图 + 读数，定位两次加载的差别在哪。
// 输出：每次加载 on 态整帧 PNG、橙像素数/包围盒、各模块开关态、programs 数。
const { chromium } = require('playwright');
const fs = require('node:fs');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = 'http://127.0.0.1:8769/index.html?scene=terrain';
const N = Number(process.argv[2] || 4);

const PROBE = () => {
  const { view } = window.rea;
  const gl = view.renderer.getContext();
  const W = view.renderer.domElement.width, H = view.renderer.domElement.height;
  document.getElementById('hud')?.style.setProperty('display', 'none');
  const grab = () => { view.render(0); const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
  const isOrange = (r, g, b) => r > 130 && r - g > 45 && r - b > 60;
  view.setDebug('shrubtex', true); const on = grab();
  view.setDebug('shrubtex', false); const off = grab();
  view.setDebug('shrubtex', true);
  let n = 0, oOn = 0, oOff = 0, minX = 1e9, maxX = -1, minY = 1e9, maxY = -1;
  for (let p = 0; p < W * H; p++) {
    const i = p * 4;
    if (Math.abs(on[i] - off[i]) + Math.abs(on[i + 1] - off[i + 1]) + Math.abs(on[i + 2] - off[i + 2]) > 12) n++;
    if (isOrange(on[i], on[i + 1], on[i + 2])) {
      oOn++;
      const x = p % W, y = (H - 1 - Math.floor(p / W));
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
    if (isOrange(off[i], off[i + 1], off[i + 2])) oOff++;
  }
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d'); const img = ctx.createImageData(W, H);
  for (let y = 0; y < H; y++) { const s = (H - 1 - y) * W * 4; img.data.set(on.subarray(s, s + W * 4), y * W * 4); }
  ctx.putImageData(img, 0, 0);
  const c11 = view.c11 ? { ...view.c11.on } : null;
  const post = view.postExtras?.state ? { ...view.postExtras.state } : null;
  const shading = view.shading?.on ? { ...view.shading.on } : null;
  return {
    W, H, diffPx: n, orangeOn: oOn, orangeOff: oOff,
    orangeBox: oOn ? { minX, maxX, minY, maxY } : null,
    c11, post, shading,
    c11Stats: view.c11?.stats?.() ?? null,
    programs: view.renderer.info.programs?.length || 0,
    keys: (view.renderer.info.programs || []).map((p) => (p.cacheKey || '').slice(0, 40)).sort(),
    png: cv.toDataURL('image/png'),
  };
};

(async () => {
  const browser = await chromium.launch({
    executablePath: CHROME, headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  const out = [];
  for (let k = 0; k < N; k++) {
    if (k === 0) await page.goto(URL, { waitUntil: 'load' }); else await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => window.rea?.view?.renderer?.info?.render?.calls > 0, null, { polling: 200, timeout: 90000 });
    await page.waitForFunction(() => (window.rea?.world?.cells?.length || 0) > 200, null, { polling: 200, timeout: 90000 });
    await page.waitForTimeout(600);   // 让 281ms 的场景组合异步应用跑完（本探针要的是「稳定态」，不是竞态窗口）
    const r = await page.evaluate(PROBE);
    fs.writeFileSync(`artifacts/coverage/_probe-shrub-load-r329-${k + 1}.png`, Buffer.from(r.png.split(',')[1], 'base64'));
    delete r.png;
    console.log(JSON.stringify({ load: k + 1, diffPx: r.diffPx, orangeOn: r.orangeOn, orangeOff: r.orangeOff, box: r.orangeBox, c11: r.c11, post: r.post, programs: r.programs }));
    out.push({ load: k + 1, ...r, keys: r.keys });
  }
  fs.writeFileSync('artifacts/coverage/_probe-shrub-load-r329b.json', JSON.stringify(out, null, 1));
  console.log('WROTE _probe-shrub-load-r329b.json');
  await Promise.race([page.close({ runBeforeUnload: false }).catch(() => {}), new Promise((r) => setTimeout(r, 8000))]);
  await Promise.race([browser.close().catch(() => {}), new Promise((r) => setTimeout(r, 8000))]);
  process.exit(0);
})().catch((e) => { console.error('PROBE FAIL', e); process.exit(1); });
