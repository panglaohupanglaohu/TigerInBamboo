// 823848950553780226「O yes, I do have AO on my dust particles. O yes, it does work on mobile」运行验收（第 264 轮）。
//
// 片内（227 帧，sheet-00/01/02 全看 + frame-0085/0100/0118 三张 3× 裁切实看）：
// 一队蓝方单位从塔门洞里出来、沿崖脚向右走，脚后拖出一串圆软的浅灰尘团；
// 靠崖壁/塔基那几团明显偏暗，走到开阔地那几团发亮（同一种灰白颜色、只差明暗）。
// 代码侧 `src/badnorth/battle-c04.js#particleAO` 就是这件事（半球迷+两圈半径的实心比例 + 贴地接触项），
// 但此前只有逻辑测试 `tests/c04-bn-world.mjs` 的三点定值（cave .417 / nearWall .467 / open .82），
// **没有在真实 Battle 页面上证明过「尘真的会冒出来、而且暗的部分真的在遮挡处」**。本轮补这一段：
//   ① 真实 badnorth 场景 + ?c04=dustao，等单位走起来，量 emitted / live；
//   ② 逐粒读数按「近壁 / 开阔」分组比明暗（不读日志，直接读显存里的 aShade 数组 + 共享 World 的 occupied）；
//   ③ dustAO 关掉 → aShade 全 1；开回来 → 恢复，且像素 A/B 有差；
//   ④ 截图 artifacts/coverage/dustao-r264-*.png。
//
// r321（门禁第 7 批真红）：判据「每个 occ 桶均值单调」曾被判为过严，实际是**夹具口径错** ——
// 模块每帧只刷 1/4 粒子的 aShade（battle-c04.js:126，性能设计），旧写法拿「此刻位置算的 occ」
// 去比「最多 3 帧前位置算的 shade」，19 粒里 7 粒对不上（.719 vs .568），occ=3 那桶只有 1 粒 → 整段反转。
// 现在读样前先 `fx.update(0, …)` 全量刷新（模块自带的 dt===0 分支，不动位置只重算 AO），
// 并把 mismatch 容差从「25% 粒子可对不上」收紧到 **0**（逐粒必须等于公式重算）。判据本身一字未松。
const {chromium} = require('playwright');
const fs = require('fs'), path = require('path');

const OUT = path.resolve(__dirname, '../artifacts/coverage');
const BASE = process.env.REA_TEST_URL || 'http://127.0.0.1:8769';

const stat = (a) => { const s = [...a].sort((x, y) => x - y), q = (p) => s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))]; return s.length ? {n: s.length, min: +s[0].toFixed(3), p50: +q(0.5).toFixed(3), max: +s[s.length - 1].toFixed(3), mean: +(s.reduce((x, y) => x + y, 0) / s.length).toFixed(3)} : {n: 0}; };

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const page = await browser.newPage({viewport: {width: 1280, height: 900}});
  const errors = [], report = {};
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource:')) errors.push(m.text()); });
  const t0 = Date.now(), stage = (s) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${s}`);

  try {
    await page.goto(BASE + '/index.html?scene=badnorth&c04=dustao');
    await page.waitForFunction(() => window.rea?.battle?.running && rea.view?.c04, null, {timeout: 90000});
    stage('scene ready');
    report.wired = await page.evaluate(() => ({ dustao: rea.view.c04.state.dustao, fx: !!rea.view.c04.battleFx, dustOn: rea.view.c04.battleFx?.dustOn, visible: rea.view.c04.battleFx?.dust?.visible }));
    if (!report.wired.dustao || !report.wired.dustOn || !report.wired.visible) throw new Error('?c04=dustao 没接上：' + JSON.stringify(report.wired));

    // ① 等单位真的走动 → 冒尘（单位下船后要一小会儿才出发）
    let live0 = 0;
    for (let i = 0; i < 60; i++) {
      await page.waitForTimeout(1000);
      const s = await page.evaluate(() => ({ emitted: rea.view.c04.stats.battle?.emitted ?? 0, dust: rea.view.c04.stats.battle?.dust ?? 0 }));
      live0 = s.dust;
      if (s.emitted > 40 && s.dust > 8) { report.emitted = s.emitted; break; }
    }
    stage(`dust emitted=${report.emitted ?? 0} live=${live0}`);
    if (!(report.emitted > 40)) throw new Error('走了半天没冒尘：emitted=' + (report.emitted ?? 0));

    // 冻结这一刻，之后所有读数对着同一帧
    await page.evaluate(() => { rea.battle.paused = true; });
    await page.waitForTimeout(250);

    /* ---------------- ② 逐粒：遮挡样本数 → 明暗（同一时刻、同一个 occupied） ----------------
     * 不用「近壁/开阔」这种站外启发式分组（第一版就这么写的，实测 24 个单位挤在崖口：41 粒被判"近壁"、
     * 只有 2 粒"开阔"，两组数量悬殊根本没法比）。改成直接数每粒自己的 AO 采样：上半球 9 方向 × 两圈半径
     * 命中几个实心（带权重），再和显存里的 aShade 对照 —— occ 越多必须越暗，occ=0 那档最亮。
     * 片内正是这个关系：贴崖壁/塔基的尘团发暗，走到开阔地那几团发亮。 */
    report.particles = await page.evaluate(async () => {
      const {particleAO, AO_DIRS} = await import('/src/badnorth/battle-c04.js');
      const fx = rea.view.c04.battleFx, p = fx.p, sh = fx.shade, life = fx.life, al = fx.alpha, sz = fx.size, L = rea.battle.L;
      // r321：`#updateDust` 每帧只刷 1/4 粒子（i+emitted % 4，见 battle-c04.js:126，为省 GPU/CPU 是刻意的），
      // 于是「此刻位置算出的 occ」与「最多 3 帧前的位置算出的 aShade」不是同一时刻的量 —— 上一版就因此
      // 19 粒里 7 粒对不上（.719 vs .568）、occ=3 那桶只剩 1 粒还被旧位置压暗，桶均值整段反转。
      // dt=0 是模块自己留的全量刷新档（`if (dt === 0 || …)`），空转一帧不动位置、只把每粒的 AO 重算一遍。
      fx.update(0, rea.battle);
      const byOcc = new Map(), all = [], mismatch = [], pairs = [];
      let live = 0;
      for (let i = 0; i < life.length; i++) {
        if (life[i] <= 0) continue;
        live++;
        const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], s = sh[i];
        let occ = 0; for (const [ring, w] of [[1, 2], [2, 1]]) for (const d of AO_DIRS) { if (d[1] < 0) continue; if (fx.occupied(x + d[0] * .3 * ring, y + d[1] * .3 * ring, z + d[2] * .3 * ring)) occ += w; }
        let below = 0; for (let k = 1; k <= 3; k++) if (fx.occupied(x, y - k * L * .5, z)) { below = k; break; }
        all.push(s); pairs.push({occ, contact: below ? .18 * (1 - (below - 1) / 3) : 0, s});
        if (!byOcc.has(occ)) byOcc.set(occ, []);
        byOcc.get(occ).push(s);
        const re = particleAO(fx.occupied, x, y, z, {levelHeight: L});   // 上面已经 dt=0 全量刷新过 → 应逐粒相等
        if (Math.abs(re - s) > 1e-5) mismatch.push({occ, shade: +s.toFixed(3), re: +re.toFixed(3)});
      }
      const mean = (a) => +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(3);
      const buckets = [...byOcc.entries()].sort((a, b) => a[0] - b[0]).map(([occ, a]) => ({occ, n: a.length, mean: mean(a), min: +Math.min(...a).toFixed(3), max: +Math.max(...a).toFixed(3)}));
      const q = [...all].sort((x, y) => x - y);
      const contacts = {}; for (const r of pairs) contacts[r.contact.toFixed(2)] = (contacts[r.contact.toFixed(2)] ?? 0) + 1;
      return { live, buckets, pairs, contacts, mismatch: mismatch.length, mismatchSample: mismatch.slice(0, 3),
        all: {n: all.length, min: +q[0].toFixed(3), p50: +q[Math.floor(q.length / 2)].toFixed(3), max: +q[q.length - 1].toFixed(3), mean: mean(all)},
        alpha: {n: al.filter((v) => v > 0).length, mean: mean([...al].filter((v) => v > 0))}, size: {n: sz.filter((v) => v > 0).length, mean: mean([...sz].filter((v) => v > 0))}, stats: {...fx.stats} };
    });
    stage(`live=${report.particles.live} buckets=${JSON.stringify(report.particles.buckets)}`);
    if (!(report.particles.live > 5)) throw new Error('冻结后活粒子太少：' + report.particles.live);
    const bk = report.particles.buckets;
    if (!(bk.length >= 3)) throw new Error('遮挡档位太少，量不出趋势：' + JSON.stringify(bk));
    for (let i = 1; i < bk.length; i++) if (bk[i].mean > bk[i - 1].mean + 1e-3) throw new Error('遮挡增加反而变亮：' + JSON.stringify(bk));
    const lo = bk[0], hi = bk[bk.length - 1];
    if (!(hi.mean < lo.mean * 0.65)) throw new Error(`遮挡档没压暗到片内量级（最亮 ${lo.mean} / 最暗 ${hi.mean}）：${JSON.stringify(bk)}`);
    if (!(report.particles.all.min < 0.9 && report.particles.all.max > 0.7)) throw new Error('AO 值域不像「按遮挡分档」：' + JSON.stringify(report.particles.all));
    // r321：容差从「最多 25% 粒子可对不上」收紧到 0 —— 上面已经 dt=0 全量刷新，逐粒必须等于公式重算。
    // 这条是「接线」断言（显存里的 aShade 真是 particleAO 算的）；下面的桶单调是「趋势」断言，两者分开。
    if (report.particles.mismatch > 0) throw new Error('显存里的 aShade 与公式重算对不上：' + JSON.stringify(report.particles.mismatchSample));

    // ③ 关掉 dustAO → 全 1；开回来 → 恢复同一组值
    report.toggle = await page.evaluate(async () => {
      const fx = rea.view.c04.battleFx, before = [...fx.shade];
      const liveIdx = [...fx.life.keys()].filter((i) => fx.life[i] > 0);
      const snap = (a) => liveIdx.map((i) => +a[i].toFixed(3));
      fx.dustAO = false;
      for (const i of liveIdx) fx.shade[i] = 1;
      fx.update(0.016, rea.battle);           // 空转一帧把 shade 写回显存
      const off = snap(fx.shade);
      fx.dustAO = true; fx.shade.fill(1);
      fx.update(0.016, rea.battle);
      const on = snap(fx.shade);
      return { live: liveIdx.length, offAllOne: off.every((v) => v === 1), onDark: on.filter((v) => v < .999).length, beforeDark: liveIdx.filter((i) => before[i] < .999).length, sample: on.slice(0, 6) };
    });
    stage(`toggle ${JSON.stringify(report.toggle)}`);
    if (!report.toggle.offAllOne) throw new Error('dustAO=false 时并非全 1：' + JSON.stringify(report.toggle));
    if (!(report.toggle.onDark > 0)) throw new Error('重开 dustAO 没有恢复暗粒：' + JSON.stringify(report.toggle));

    // ④ 像素 A/B（同状态连拍，先量噪声底再开关）
    // 截图：既落盘（给人看）也回传 base64（给页面 canvas 量像素）—— 不能用 file://，
    // 那是跨源图片，画进 canvas 会 taint，getImageData 抛 SecurityError（第一版就卡死在这里）。
    // 还要先把主循环停掉：battle.paused 只停单位，水面/云/雾仍在动，全帧比对会量出 4 万像素的"噪声底"
    // 盖过尘粒本身（第一版 onOff 29916 < noise 42223 就是这么来的）。停 RAF 后只由本测试手动 render(0)，
    // 除尘粒开关外画面逐像素相同。
    // 镜头先贴近尘团（默认北境的机位离单位几十米，尘粒在 1280×900 里只占 300 来像素，证据图看不清）
    await page.evaluate(() => {
      const fx = rea.view.c04.battleFx, p = fx.p; let sx = 0, sy = 0, sz = 0, n = 0;
      for (let i = 0; i < fx.life.length; i++) if (fx.life[i] > 0) { sx += p[i * 3]; sy += p[i * 3 + 1]; sz += p[i * 3 + 2]; n++; }
      if (n) { const cx = sx / n, cy = sy / n, cz = sz / n; rea.view.camera.position.set(cx + 3.4, cy + 2.6, cz + 3.4); rea.view.camera.lookAt(cx, cy, cz); }
    });
    await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
    await page.waitForTimeout(300);
    const shot = async (name) => { await page.evaluate(() => rea.view.render(0)); await page.waitForTimeout(120); const buf = await page.screenshot(); fs.writeFileSync(path.join(OUT, name), buf); return 'data:image/png;base64,' + buf.toString('base64'); };
    // 注意：A/B 只能拨 dust.visible，不能走 setDust(false)——后者会把 life/位置全清空，
    // 再 setDust(true) 也不会把粒子找回来（战斗已暂停、没人再冒尘），于是 "off" 和 "on2" 变成同一张图，
    // 量出 onOff == noise == 333 这种假读数（第二版踩过）。
    const on1 = await shot('dustao-r264-on.png');
    await page.evaluate(() => { rea.view.c04.battleFx.dust.visible = false; });
    const off1 = await shot('dustao-r264-off.png');
    await page.evaluate(() => { rea.view.c04.battleFx.dust.visible = true; });
    const on2 = await shot('dustao-r264-on2.png');
    report.keepState = await page.evaluate(() => ({ live: [...rea.view.c04.battleFx.life].filter((v) => v > 0).length, visible: rea.view.c04.battleFx.dust.visible }));
    const diff = await page.evaluate(async ([a, b, c]) => {
      const load = (u) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('img load fail')); im.src = u; });
      const px = (im) => { const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const g = cv.getContext('2d'); g.drawImage(im, 0, 0); return g.getImageData(0, 0, cv.width, cv.height).data; };
      const [A, B, C] = await Promise.all([a, b, c].map(load));
      const [pa, pb, pc] = [px(A), px(B), px(C)];
      let onOff = 0, noise = 0, maxd = 0;
      for (let i = 0; i < pa.length; i += 4) {
        const d1 = Math.abs(pa[i] - pb[i]) + Math.abs(pa[i + 1] - pb[i + 1]) + Math.abs(pa[i + 2] - pb[i + 2]);
        const d2 = Math.abs(pa[i] - pc[i]) + Math.abs(pa[i + 1] - pc[i + 1]) + Math.abs(pa[i + 2] - pc[i + 2]);
        if (d1 > 6) onOff++; if (d2 > 6) noise++; if (d1 > maxd) maxd = d1;
      }
      return { onOff, noise, maxd, w: A.width, h: A.height };
    }, [on1, off1, on2]);
    report.pixels = diff;
    stage(`pixels onOff=${diff.onOff} noise=${diff.noise}`);
    if (!(diff.onOff > 300)) throw new Error('尘粒开关像素差太小：' + JSON.stringify(diff));
    if (!(diff.onOff > diff.noise * 5)) throw new Error(`尘粒差没盖过噪声底：${JSON.stringify(diff)}`);

    // 关掉后粒子和统计要干净
    report.cleanup = await page.evaluate(() => { const fx = rea.view.c04.battleFx; fx.setDust(false); const z = {dust: fx.stats.dust, visible: fx.dust.visible, posZ: fx.p[2]}; fx.setDust(true); return z; });
    if (report.cleanup.visible) throw new Error('关尘后还 visible：' + JSON.stringify(report.cleanup));

    report.errors = errors;
    if (errors.length) throw new Error('控制台报错：' + errors.join(' | '));
    fs.writeFileSync(path.join(OUT, 'dustao-r264.json'), JSON.stringify(report, null, 1));
    console.log(JSON.stringify(report, null, 1));
    console.log('PASS dust-ao-browser');
  } catch (e) {
    console.error('FAIL dust-ao-browser:', e.message);
    console.error(JSON.stringify(report, null, 1));
    try { fs.writeFileSync(path.join(OUT, 'dustao-r264.json'), JSON.stringify({...report, error: e.message}, null, 1)); } catch {}
    process.exitCode = 1;
  } finally { await browser.close(); }
})();
