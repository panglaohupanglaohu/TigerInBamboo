/* 926903893866541057 · 片内口径 = **均匀风场 + 雪迹穿建筑不遮挡**（r260 逐帧结论，r261 补运行验收）。
 *
 * 片子里能证的只有两件事：① 白色短划线同向、等长、等距，近崖壁/建筑**不偏转**；② 雪迹**直接压在建筑轮廓上**
 * （不剔除、不被墙挡住）。红折线是据点 gizmo，与风无关。
 * 本测锁这三件事在页面上成立：
 *   默认档（按层避障）方向有离散、雪不进实心；
 *   `?winduniform=1`（原作档）方向离散 **0°**、速度比 **1.000**、雪**穿进实心**、雪层 depthTest 关掉。
 */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const zlib = require('node:zlib');

/* 像素账从截图字节解（GPU 后端 getImageData 不可信，第 63 条）。 */
function decodePng(buf) {
  let p = 8, w = 0, h = 0, bd = 8, ct = 6; const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), d = buf.slice(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); bd = d[8]; ct = d[9]; }
    else if (type === 'IDAT') idat.push(d); else if (type === 'IEND') break;
    p += 12 + len;
  }
  const ch = ct === 6 ? 4 : ct === 2 ? 3 : 1, bpp = ch * bd / 8, stride = w * bpp;
  const raw = zlib.inflateSync(Buffer.concat(idat)), out = Buffer.alloc(w * h * bpp);
  let o = 0;
  for (let y = 0; y < h; y++) {
    const f = raw[o++], row = raw.slice(o, o + stride); o += stride;
    const cur = out.slice(y * stride, (y + 1) * stride), prev = y ? out.slice((y - 1) * stride, y * stride) : Buffer.alloc(stride);
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
      let v = row[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); v += (pa <= pb && pa <= pc) ? a : pb <= pc ? b : c; }
      cur[x] = v & 255;
    }
  }
  return { w, h, ch, data: out };
}
/** 近白像素（雪的短划线）：三通道 > 225 且彩度低。 */
function whiteCount(png) {
  let n = 0;
  for (let p = 0; p < png.data.length; p += png.ch) {
    const r = png.data[p], g = png.data[p + 1], b = png.data[p + 2];
    if (r > 225 && g > 225 && b > 228 && Math.max(r, g, b) - Math.min(r, g, b) < 18) n++;
  }
  return n;
}
function diffCount(a, b) {
  let n = 0;
  for (let p = 0; p < Math.min(a.data.length, b.data.length); p += a.ch) {
    if (Math.abs(a.data[p] - b.data[p]) + Math.abs(a.data[p + 1] - b.data[p + 1]) + Math.abs(a.data[p + 2] - b.data[p + 2]) > 6) n++;
  }
  return n;
}

const out = path.resolve(__dirname, '../artifacts/coverage');
const base = process.env.REA_TEST_URL || 'http://127.0.0.1:8769';

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const errors = [];
  let page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => (errors.push(e.message), console.error('PAGE', e.message)));
  const report = {};
  try {
    /* ① 默认档（按层避障）：方向离散 > 0，雪不进实心 */
    await page.goto(base + '/index.html?scene=town');
    await page.waitForFunction(() => window.rea?.view?.atmosphere?.field, null, { timeout: 60000 });
    const layered = await page.evaluate(async () => {
      const a = rea.view.atmosphere;
      rea.view.setDebug('snow', true);
      for (let i = 0; i < 90; i++) a.update(1 / 60);
      return a.windStats();
    });

    /* ② 原作档：同一场景切 uniformWind */
    const uniform = await page.evaluate(async () => {
      const a = rea.view.atmosphere;
      rea.view.setDebug('winduniform', true);
      for (let i = 0; i < 90; i++) a.update(1 / 60);
      return a.windStats();
    });

    /* ③ 雪穿建筑的可执行对照：把一粒雪放进实心格里走一步 —— 原作档不重生，默认档当场重生 */
    const passThrough = await page.evaluate(() => {
      const a = rea.view.atmosphere, w = rea.world, P = a.snowPos;
      const cell = w.cells.reduce((best, c) => (w.top(c) > w.top(best) ? c : best), w.cells[0]);
      const y = a.L * Math.max(1, Math.floor(w.top(cell) / 2));
      const probe = { x: cell.cx, y, z: cell.cz, solid: a.probes.occupied(cell.cx, y, cell.cz), wtop: w.top(cell) };
      const saved = P.slice(0, 3);
      const run = () => { P[0] = cell.cx; P[1] = y; P[2] = cell.cz; a.update(1 / 60); return Math.hypot(P[0] - cell.cx, P[1] - y, P[2] - cell.cz); };
      a.setUniformWind(true); const uniformMove = run();
      a.setUniformWind(false); const layeredMove = run();
      a.setUniformWind(true);
      P.set(saved, 0);
      return { ...probe, uniformMove, layeredMove };
    });

    assert.equal(layered.uniform, false, '默认档不该是均匀场');
    assert.equal(uniform.uniform, true, '?winduniform 未生效');
    assert.ok(layered.dirDevDeg.max > 3, `默认档近障碍应偏转 >3°，实测 ${layered.dirDevDeg.max}`);
    assert.ok(uniform.dirDevDeg.max < 1e-6, `原作档方向必须处处一致，实测 max ${uniform.dirDevDeg.max}°`);
    assert.ok(Math.abs(uniform.speedRel.max - 1) < 1e-6, `原作档速度必须恒等于基础风，实测 ${uniform.speedRel.max}`);
    assert.equal(layered.depthTest, true, '默认档雪层要做深度剔除');
    assert.equal(uniform.depthTest, false, '原作档雪层必须不遮挡（片内压在建筑轮廓上）');
    assert.equal(layered.snowInSolid, 0, '默认档雪不该留在实心里');
    assert.ok(uniform.snowInSolid > 0, `原作档雪必须能穿进建筑，实测 ${uniform.snowInSolid}`);
    assert.ok(passThrough.solid, '夹具格必须真的是实心');
    assert.ok(passThrough.uniformMove < 0.5, `原作档放实心里走一步不该重生，实测位移 ${passThrough.uniformMove}`);
    assert.ok(passThrough.layeredMove > 1, `默认档放实心里必须重生，实测位移 ${passThrough.layeredMove}`);

    /* ④ 页面入口：URL 参数自己就能出这一档 */
    await page.close();
    page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.on('pageerror', (e) => (errors.push(e.message), console.error('PAGE', e.message)));
    await page.goto(base + '/index.html?scene=town&snow=1&winduniform=1');
    await page.waitForFunction(() => window.rea?.view?.atmosphere?.field, null, { timeout: 60000 });
    const viaUrl = await page.evaluate(() => {
      const a = rea.view.atmosphere;
      return { stats: a.windStats(), snowVisible: a.snow.visible, arrows: a.arrows.visible };
    });
    assert.equal(viaUrl.stats.uniform, true, '?winduniform=1 未把页面切到原作档');
    assert.equal(viaUrl.snowVisible, true, '?snow=1 未开雪');

    /* ⑤ 截图 + 像素账：先冻结时间轴（render 恒 dt=0），再逐档拍。 */
    await page.waitForTimeout(600);
    await page.evaluate(() => {
      const v = rea.view, orig = v.render.bind(v);
      v.render = () => orig(0);            // 时间轴冻住：水波/雪/船都不再动
      window.__origRender = orig;
    });
    await page.waitForTimeout(300);
    const canvas = page.locator('canvas').first();
    const shotUniform = await canvas.screenshot({ path: path.join(out, 'wind-uniform-snow-on-r261.png') });
    const pxUniformOn = decodePng(shotUniform);
    await page.evaluate(() => { rea.view.atmosphere.snow.visible = false; });
    await page.waitForTimeout(250);
    const pxUniformOff = decodePng(await canvas.screenshot());
    const s1 = await canvas.screenshot();
    await page.waitForTimeout(250);
    const s2 = await canvas.screenshot();
    const noise = diffCount(decodePng(s1), decodePng(s2));
    await page.evaluate(() => { rea.view.setDebug('winduniform', false); rea.view.atmosphere.snow.visible = true; });
    await page.waitForTimeout(400);
    const shotLayered = await canvas.screenshot({ path: path.join(out, 'wind-uniform-snow-off-r261.png') });
    const pxLayeredOn = decodePng(shotLayered);
    const abDiff = diffCount(pxUniformOn, pxLayeredOn);

    const snowPxUniform = whiteCount(pxUniformOn) - whiteCount(pxUniformOff);
    const snowPxLayered = whiteCount(pxLayeredOn) - whiteCount(pxUniformOff);
    assert.equal(noise, 0, '同状态（时间轴冻住）噪声必须为 0');
    assert.ok(snowPxUniform > 200, `原作档雪迹像素太少：${snowPxUniform}`);
    assert.ok(snowPxLayered > 200, `默认档雪迹像素太少：${snowPxLayered}`);
    assert.ok(abDiff > 1000, `原作档/默认档画面应有差，实测 ${abDiff}`);

    report.layered = layered; report.uniform = uniform; report.passThrough = passThrough;
    report.viaUrl = viaUrl; report.noise = noise; report.abDiff = abDiff;
    report.pixels = { snowPxUniform, snowPxLayered, snowOnDiff: diffCount(pxUniformOn, pxUniformOff) };
    report.errors = errors;
    assert.deepEqual(errors, []);
    fs.writeFileSync(path.join(out, 'wind-uniform-snow-browser.json'), JSON.stringify(report, null, 2));
    console.log('PASS wind-uniform-snow', JSON.stringify({
      默认档方向离散: layered.dirDevDeg, 原作档方向离散: uniform.dirDevDeg,
      原作档速度比: uniform.speedRel, 雪在实心内: { layered: layered.snowInSolid, uniform: uniform.snowInSolid },
      穿建筑一步位移: { uniform: +passThrough.uniformMove.toFixed(3), layered: +passThrough.layeredMove.toFixed(3) },
      雪像素: report.pixels, 噪声: noise, 开合差分: abDiff,
    }));
  } finally {
    fs.writeFileSync(path.join(out, 'wind-uniform-snow-browser.json'), JSON.stringify(report, null, 2));
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
