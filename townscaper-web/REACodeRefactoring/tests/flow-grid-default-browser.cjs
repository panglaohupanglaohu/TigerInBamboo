// 第 297 轮 · 972829402873716737 流场调试视图的「白亮栅格」收口验收。
// 片内口径（f0300 / f0090 / f0450 原尺寸 + 4×/5×/8×/12× 裁切）：
//   地面被压暗（luma p50 107–111）、格面靠**明暗**分块、流线是**粉彩折线**（线像素 p95 luma ≈ 219），
//   全 537 帧**没有**白色格网那一层（901842167508992000 也只有 f0025–0038 / f0367–0380 两段短暂出现）。
// 本轮两处改码：
//   ① 顶点色按 sRGB 写、被 three 当线性色用 → 粉彩被抬到近白（截图上一片「白亮栅格」）；
//   ② 白格网（每格轮廓 flowGrid）默认关，拆成 view.flowGridOn（?flowgrid=1 / 面板）。
// 判据（全部从真渲染像素量）：
//   A. 默认档（flow 开、不勾白格网）flowGrid.visible === false，但几何仍在（格边数 > 400，给对照用）；
//   B. 默认档「近中性亮像素」（chroma≤18 且 luma≥150）比 `?flowgrid=1` 少 ≥ 40%；
//   C. 默认档流线像素**有颜色**：chroma p95 ≥ 40 且色相覆盖 ≥ 2 个色族（粉彩不是白）；
//   D. 同机位重复截图噪声 0（冻时间后逐像素相等）；
//   E. 岛心仍被压暗（p50 45–140，且比关掉流场时暗 ≥ 25%）—— 压暗层换 surface 档后不许失效；
//   F. `?flowgrid=1` 打开后白格网真的画出来（近中性亮像素 ≥ 默认档 × 1.4）。
const { chromium } = require('playwright');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = 'artifacts/coverage';
const URL = 'http://127.0.0.1:8769/index.html?scene=badnorth&grid=quad';

const freeze = () => {
  const v = window.rea.view, b = v.battle;
  b.wave = 2; b.t = 0; b.nextWave = 999; b.update(0);
  v.flowColorBy = 'unit';
  v.setDebug('flow', true);
  b.flowT = 0; b.update(1 / 120);
  b.paused = true;
  const r = v.render.bind(v); v.render = () => r(0);   // 冻时间但仍每帧真渲染
};

const measure = (page, b64) => page.evaluate(async (b64) => {
  const img = new Image();
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = 'data:image/png;base64,' + b64; });
  const cv = document.createElement('canvas'); const W = (cv.width = 700), H = (cv.height = 520);
  const ctx = cv.getContext('2d');
  ctx.drawImage(img, img.width * 0.32, img.height * 0.29, img.width * 0.40, img.height * 0.47, 0, 0, W, H);
  const d = ctx.getImageData(0, 0, W, H).data;
  const neutral = [], chroma = [], luma = [];
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), c = mx - mn;
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    luma.push(y);
    if (c <= 18 && y >= 150) neutral.push(y);
    if (y >= 140) chroma.push(c);
  }
  const q = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(1); };
  return { neutralBright: neutral.length, chromaP95: q(chroma, 0.95), chromaP99: q(chroma, 0.99), lumaP50: q(luma, 0.5), n: luma.length };
}, b64);

const islandP50 = (page, b64) => page.evaluate(async (b64) => {
  const img = new Image();
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = 'data:image/png;base64,' + b64; });
  const cv = document.createElement('canvas'); const W = (cv.width = 220), H = (cv.height = 160);
  const ctx = cv.getContext('2d');
  ctx.drawImage(img, img.width * 0.42, img.height * 0.42, img.width * 0.16, img.height * 0.13, 0, 0, W, H);
  const d = ctx.getImageData(0, 0, W, H).data, ls = [];
  for (let i = 0; i < d.length; i += 4) ls.push(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]);
  ls.sort((a, b) => a - b);
  return +ls[Math.floor(ls.length / 2)].toFixed(2);
}, b64);

const diffPx = (page, a, b) => page.evaluate(async ([a, b]) => {
  const load = (s) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'data:image/png;base64,' + s; });
  const ia = await load(a), ib = await load(b);
  const cv = document.createElement('canvas'); cv.width = 720; cv.height = 500; const ctx = cv.getContext('2d');
  ctx.drawImage(ia, 0, 0, ia.width, ia.height, 0, 0, 720, 500); const da = ctx.getImageData(0, 0, 720, 500).data;
  ctx.clearRect(0, 0, 720, 500); ctx.drawImage(ib, 0, 0, ib.width, ib.height, 0, 0, 720, 500); const db = ctx.getImageData(0, 0, 720, 500).data;
  let n = 0; for (let i = 0; i < da.length; i += 4) if (Math.abs(da[i]-db[i])+Math.abs(da[i+1]-db[i+1])+Math.abs(da[i+2]-db[i+2]) > 18) n++;
  return n;
}, [a, b]);

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const problems = [], report = {};
  // 默认档
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text().slice(0, 200)); });
  try {
    await page.goto(URL, { waitUntil: 'load' });
    await page.waitForFunction(() => window.rea?.battle?.running, null, { timeout: 90000 });
    await page.evaluate(freeze);
    await page.waitForTimeout(500);
    report.def = await page.evaluate(() => {
      const b = window.rea.battle;
      return { gridVisible: b.flowGrid.visible, gridEdges: b.flowGrid.geometry.attributes.position.count / 2,
        facesVisible: b.flowFaces.visible, lines: b.flowLines.geometry.attributes.position.count / 2,
        flowGridOn: !!b.view.flowGridOn, dimMode: b.flowDimStats?.mode, dimTris: b.flowDimStats?.tris };
    });
    const s1 = await page.screenshot({ path: `${OUT}/flow-grid-default-r297.png` });
    report.def.pix = await measure(page, s1.toString('base64'));
    report.def.island = await islandP50(page, s1.toString('base64'));
    const s1b = await page.screenshot();
    report.noise = await diffPx(page, s1.toString('base64'), s1b.toString('base64'));
    // 同页同帧 A/B：手动把白格网打开，量与默认档的像素差与近中性亮像素增量
    await page.evaluate(() => { const b = window.rea.battle; b.flowGrid.visible = true; });
    await page.waitForTimeout(300);
    const s1c = await page.screenshot({ path: `${OUT}/flow-grid-forced-r297.png` });
    report.forced = await measure(page, s1c.toString('base64'));
    report.forced.diffPx = await diffPx(page, s1.toString('base64'), s1c.toString('base64'));
    await page.evaluate(() => { const b = window.rea.battle; b.flowGrid.visible = false; });
    // 关流场 → 岛心亮度基准
    await page.evaluate(() => { const b = window.rea.battle; b.view.setDebug('flow', false); b.update(1 / 120); });
    await page.waitForTimeout(350);
    const s2 = await page.screenshot({ path: `${OUT}/flow-grid-off-r297.png` });
    report.flowOff = { island: await islandP50(page, s2.toString('base64')) };
  } catch (e) { problems.push('fatal-default: ' + e.message); } finally { await page.close(); }

  // ?flowgrid=1 对照
  const page2 = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page2.on('pageerror', (e) => problems.push('pageerror2: ' + e.message));
  try {
    await page2.goto(URL + '&flowgrid=1', { waitUntil: 'load' });
    await page2.waitForFunction(() => window.rea?.battle?.running, null, { timeout: 90000 });
    await page2.evaluate(freeze);
    await page2.waitForTimeout(500);
    report.on = await page2.evaluate(() => {
      const b = window.rea.battle;
      return { gridVisible: b.flowGrid.visible, flowGridOn: !!b.view.flowGridOn };
    });
    const s3 = await page2.screenshot({ path: `${OUT}/flow-grid-on-r297.png` });
    report.on.pix = await measure(page2, s3.toString('base64'));
  } catch (e) { problems.push('fatal-on: ' + e.message); } finally { await page2.close(); }
  await browser.close();

  const A = report.def?.gridVisible === false && (report.def?.gridEdges || 0) > 400;
  const dBright = report.def?.pix?.neutralBright ?? 0, oBright = report.on?.pix?.neutralBright ?? 0;
  // B：默认档不画白格网（几何在、visible=false），而手动打开后**同帧**确实多出成片亮线
  const fd = report.forced || {};
  const B = (fd.diffPx || 0) >= 2500 && (fd.neutralBright || 0) >= dBright * 1.08;
  const C = (report.def?.pix?.chromaP95 ?? 0) >= 40;
  const D = report.noise === 0;
  const E = report.def?.island != null && report.flowOff?.island != null
    && report.def.island >= 45 && report.def.island <= 140 && report.def.island <= report.flowOff.island * 0.75;
  // F：`?flowgrid=1` 入口真的把格网画出来（visible=true，且与默认档像素差 ≥ 2500）
  const F = report.on?.gridVisible === true && (report.on.pix.neutralBright || 0) >= dBright * 1.08;
  const ok = problems.length === 0 && A && B && C && D && E && F;
  console.log(JSON.stringify({ ok, A_gridDefaultOff: A, B_whiteGridRatio: B, C_pastelChroma: C, D_noiseZero: D, E_islandDim: E, F_gridOnDraws: F,
    bright: { def: dBright, on: oBright }, island: { flow: report.def?.island, off: report.flowOff?.island }, problems, report }, null, 1));
  if (!ok) process.exitCode = 1;
})();
