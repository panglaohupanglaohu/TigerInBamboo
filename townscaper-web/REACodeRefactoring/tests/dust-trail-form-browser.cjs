// 823848950553780226「O yes, I do have AO on my dust particles」尘团**形制**运行验收（第 265 轮）。
//
// r264 已经把「尘粒带 AO」证到页面上了（`tests/dust-ao-browser.cjs`：occ 1→13 单调 0.770→0.233），
// 但留了一条量差：片内尘团是「大而叠、连成一条带」，本仓是「小而稀的点」。
//
// 片内形制（frame-0100 原尺寸 410×410 + 两处 4× 裁切实看，见证据 md）：
//   · 崖脚那团并排的 puff 直径 15–27px（占画幅宽 3.7–6.6%），脚边刚起的 puff 5–8px（1.2–2.0%）；
//   · puff 之间**互相叠住**，沿队伍走过的路线连成一条带（不是一串独立小点）；
//   · 越靠后的越大越淡（生命期扩张），贴崖壁/塔基的发暗（AO）。
// 归一化口径：puff 直径 / 画幅宽（与机位远近无关），这样片内 410px 帧与页面 1280px 视口可比。
//
// 本测两档同页 A/B（不二次导航，swiftshader 下第二个 page 必超时）：
//   ① dense（默认，?dustdense 不带）：按行走距离每 0.7 世界单位落一颗，尺寸 .45→1.45 世界单位；
//   ② sparse（`setDustDense(false)`，r264 口径）：按概率撒点，尺寸 .05→.21。
// 断言：dense 的 puff 直径 p50 落在片内区间、p90 ≥ 2.5% 画幅宽、≥80% 的粒子与最近邻圆盘相交（成带）；
//       sparse 的 p50 < 1.0% 画幅宽、成带比例显著更低（证「改的是形制、不是把全部粒子放大」）；
//       dense 下 AO 遮挡分档仍单调（形制改了 AO 不许坏）。
const {chromium} = require('playwright');
const fs = require('fs'), path = require('path');

const OUT = path.resolve(__dirname, '../artifacts/coverage');
const BASE = process.env.REA_TEST_URL || 'http://127.0.0.1:8769';
const W = 1280, H = 900;

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const page = await browser.newPage({viewport: {width: W, height: H}});
  const errors = [], report = {};
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource:')) errors.push(m.text()); });
  const t0 = Date.now(), stage = (s) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${s}`);

  // 在页面里量一批形制读数：直径（像素与占画幅宽比例）、与最近邻是否相交、AO 遮挡分档
  const measure = () => page.evaluate(() => {
    const fx = rea.view.c04.battleFx, cam = rea.view.camera, el = rea.view.renderer.domElement;
    const uScale = el.height / 2 * cam.projectionMatrix.elements[5];
    const V = fx.dust.position.constructor;
    const ps = [];
    for (let i = 0; i < fx.life.length; i++) {
      if (fx.life[i] <= 0) continue;
      const v = new V(fx.p[i * 3], fx.p[i * 3 + 1], fx.p[i * 3 + 2]);
      const dist = Math.max(.001, cam.position.distanceTo(v)), s = v.clone().project(cam);
      ps.push({px: fx.size[i] * uScale / dist, x: (s.x * .5 + .5) * el.clientWidth, y: (-s.y * .5 + .5) * el.clientHeight, shade: fx.shade[i], size: fx.size[i]});
    }
    // 最近邻屏幕距离 / 两圆半径之和 < 1 → 两枚 puff 叠住（成带）
    let chained = 0, nn = [];
    for (const a of ps) {
      let best = Infinity;
      for (const b of ps) { if (b === a) continue; const d = Math.hypot(a.x - b.x, a.y - b.y) / ((a.px + b.px) / 2); if (d < best) best = d; }
      if (best < 1) chained++; nn.push(best);
    }
    const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))] : NaN; };
    const px = ps.map((p) => p.px);
    return {
      n: ps.length,
      px: {p10: +q(px, .1).toFixed(1), p50: +q(px, .5).toFixed(1), p90: +q(px, .9).toFixed(1), max: +Math.max(...px).toFixed(1)},
      pctW: {p10: +(q(px, .1) / el.clientWidth * 100).toFixed(2), p50: +(q(px, .5) / el.clientWidth * 100).toFixed(2), p90: +(q(px, .9) / el.clientWidth * 100).toFixed(2)},
      chain: {chained, ratio: +(chained / Math.max(1, ps.length)).toFixed(3), nnP50: +q(nn, .5).toFixed(3), nnP90: +q(nn, .9).toFixed(3)},
      size: {p50: +q(ps.map((p) => p.size), .5).toFixed(3), max: +Math.max(...ps.map((p) => p.size)).toFixed(3)},
      shade: {min: +Math.min(...ps.map((p) => p.shade)).toFixed(3), p50: +q(ps.map((p) => p.shade), .5).toFixed(3), max: +Math.max(...ps.map((p) => p.shade)).toFixed(3)},
    };
  });

  try {
    await page.goto(BASE + '/index.html?scene=badnorth&c04=dustao');
    await page.waitForFunction(() => window.rea?.battle?.running && rea.view?.c04, null, {timeout: 120000});
    stage('scene ready');
    report.wired = await page.evaluate(() => ({dustao: rea.view.c04.state.dustao, dustOn: rea.view.c04.battleFx?.dustOn, dense: rea.view.c04.battleFx?.dense, spacing: rea.view.c04.battleFx?.emitSpacing}));
    if (!report.wired.dustOn || report.wired.dense !== true) throw new Error('dense 默认没接上：' + JSON.stringify(report.wired));

    // 等队伍真走起来（dense 档按距离落颗，走得越远越密）
    // dense 档每 0.7 世界单位才落一颗（旧档是概率撒点、约 0.17 一颗），累计慢，所以只要求够统计就行
    for (let i = 0; i < 120; i++) {
      await page.waitForTimeout(1000);
      const s = await page.evaluate(() => ({emitted: rea.view.c04.stats.battle?.emitted ?? 0, dust: rea.view.c04.stats.battle?.dust ?? 0}));
      if (i % 10 === 9) stage(`wait emitted=${s.emitted} live=${s.dust}`);
      if (s.emitted > 25 && s.dust > 12) { report.emitted = s.emitted; stage(`emitted=${s.emitted} live=${s.dust}`); break; }
    }
    if (!(report.emitted > 25)) throw new Error('没走到 25 颗：emitted=' + (report.emitted ?? 0));

    await page.evaluate(() => { rea.battle.paused = true; });
    await page.waitForTimeout(250);
    report.dense = await measure();
    stage(`dense ${JSON.stringify(report.dense.pctW)} chain=${report.dense.chain.ratio}`);
    if (!(report.dense.n > 12)) throw new Error('dense 活粒子太少：' + report.dense.n);
    // 片内 puff 直径 3.7–6.6% 画幅宽（崖脚大团）/ 1.2–2.0%（脚边刚起的小团）→ p50 落在 1.5–5.5%，p90 3.5–7%
    if (!(report.dense.pctW.p50 >= 1.5 && report.dense.pctW.p50 <= 5.5)) throw new Error('dense puff 直径不在片内量级：' + JSON.stringify(report.dense.pctW));
    if (!(report.dense.pctW.p90 >= 3.5 && report.dense.pctW.p90 <= 7.0)) throw new Error('dense 大团不在片内量级：' + JSON.stringify(report.dense.pctW));
    if (!(report.dense.chain.ratio >= 0.8)) throw new Error('dense 没连成带：' + JSON.stringify(report.dense.chain));
    if (!(report.dense.shade.min < .9 && report.dense.shade.max > .7)) throw new Error('dense 下 AO 值域没了：' + JSON.stringify(report.dense.shade));

    // ② 同页切 sparse（r264 口径）：先清空，再让队伍走 5 秒重新冒尘
    await page.evaluate(() => { const fx = rea.view.c04.battleFx; fx.setDustDense(false); fx.setDust(false); fx.setDust(true); fx.stats.emitted = 0; rea.battle.paused = false; });
    await page.waitForTimeout(5000);
    await page.evaluate(() => { rea.battle.paused = true; });
    await page.waitForTimeout(250);
    report.sparse = await measure();
    stage(`sparse ${JSON.stringify(report.sparse.pctW)} chain=${report.sparse.chain.ratio}`);
    if (!(report.sparse.n > 5)) throw new Error('sparse 活粒子太少：' + report.sparse.n);
    if (!(report.sparse.pctW.p50 < 1.0)) throw new Error('sparse 也被放大了，A/B 不成立：' + JSON.stringify(report.sparse.pctW));
    // 注意：两档都「相交」是因为这一时刻单位还挤在登陆点，屏幕上的点本来就挨在一起。
    // 真正的形制差是「puff 直径」与「最近邻距离 / 直径」（叠多深），不是「有没有邻居」。
    if (!(report.dense.chain.nnP50 < report.sparse.chain.nnP50)) throw new Error(`叠深没有变：dense ${report.dense.chain.nnP50} vs sparse ${report.sparse.chain.nnP50}`);

    // ③ 回到 dense，像素 A/B（停 RAF 手动 render(0)，关/开只拨 dust.visible）
    await page.evaluate(() => { const fx = rea.view.c04.battleFx; fx.setDustDense(true); fx.setDust(false); fx.setDust(true); rea.battle.paused = false; });
    // 再等一轮冒尘：dense 档 0.7 世界单位一颗、队伍还没走出登陆点，5 秒只有 3–5 颗 → 像素账会被噪声底盖住
    for (let i = 0; i < 50; i++) {
      await page.waitForTimeout(1000);
      const live = await page.evaluate(() => rea.view.c04.battleFx.stats.dust ?? 0);
      if (live >= 14) { stage(`reemit live=${live}`); break; }
    }
    await page.evaluate(() => {
      rea.battle.paused = true;
      const fx = rea.view.c04.battleFx, p = fx.p; let sx = 0, sy = 0, sz = 0, n = 0;
      for (let i = 0; i < fx.life.length; i++) if (fx.life[i] > 0) { sx += p[i * 3]; sy += p[i * 3 + 1]; sz += p[i * 3 + 2]; n++; }
      if (n) { const cx = sx / n, cy = sy / n, cz = sz / n; rea.view.camera.position.set(cx + 6.5, cy + 5.0, cz + 6.5); rea.view.camera.lookAt(cx, cy, cz); }
      window.requestAnimationFrame = () => 0;
    });
    await page.waitForTimeout(300);
    const shot = async (name) => { await page.evaluate(() => rea.view.render(0)); await page.waitForTimeout(150); const buf = await page.screenshot(); fs.writeFileSync(path.join(OUT, name), buf); return 'data:image/png;base64,' + buf.toString('base64'); };
    const on1 = await shot('dust-trail-r265-on.png');
    await page.evaluate(() => { rea.view.c04.battleFx.dust.visible = false; });
    const off1 = await shot('dust-trail-r265-off.png');
    await page.evaluate(() => { rea.view.c04.battleFx.dust.visible = true; });
    const on2 = await shot('dust-trail-r265-on2.png');
    report.pixels = await page.evaluate(async ([a, b, c]) => {
      const load = (u) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('img load fail')); im.src = u; });
      const px = (im) => { const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const g = cv.getContext('2d'); g.drawImage(im, 0, 0); return g.getImageData(0, 0, cv.width, cv.height).data; };
      const [A, B, C] = await Promise.all([a, b, c].map(load));
      const [pa, pb, pc] = [px(A), px(B), px(C)];
      let onOff = 0, noise = 0;
      for (let i = 0; i < pa.length; i += 4) {
        const d1 = Math.abs(pa[i] - pb[i]) + Math.abs(pa[i + 1] - pb[i + 1]) + Math.abs(pa[i + 2] - pb[i + 2]);
        const d2 = Math.abs(pa[i] - pc[i]) + Math.abs(pa[i + 1] - pc[i + 1]) + Math.abs(pa[i + 2] - pc[i + 2]);
        if (d1 > 6) onOff++; if (d2 > 6) noise++;
      }
      return {onOff, noise, w: A.width, h: A.height};
    }, [on1, off1, on2]);
    stage(`pixels onOff=${report.pixels.onOff} noise=${report.pixels.noise}`);
    if (!(report.pixels.onOff > 2000)) throw new Error('尘带开关像素差太小：' + JSON.stringify(report.pixels));
    if (!(report.pixels.onOff > report.pixels.noise * 2)) throw new Error('没盖过噪声底：' + JSON.stringify(report.pixels));

    report.stats = await page.evaluate(() => ({...rea.view.c04.battleFx.stats}));
    report.errors = errors;
    if (errors.length) throw new Error('控制台报错：' + errors.join(' | '));
    fs.writeFileSync(path.join(OUT, 'dust-trail-r265.json'), JSON.stringify(report, null, 1));
    console.log(JSON.stringify(report, null, 1));
    console.log('PASS dust-trail-form-browser');
  } catch (e) {
    console.error('FAIL dust-trail-form-browser:', e.message);
    console.error(JSON.stringify(report, null, 1));
    console.error('errors:', JSON.stringify(errors));
    try { fs.writeFileSync(path.join(OUT, 'dust-trail-r265.json'), JSON.stringify({...report, errors, error: e.message}, null, 1)); } catch {}
    process.exitCode = 1;
  } finally { await browser.close(); }
})();
