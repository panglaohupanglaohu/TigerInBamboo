/**
 * flag-debug-overlay-browser.cjs — 926890207298899969 / 926834721392340992 的调试叠加层运行验收。
 *
 * 片内的四件东西都是**可数的**：
 *   ① 旗面条带上的白色竖线框（SEG=10 ⇒ 11 根竖线 + 上下各 10 段走线 = 31 段）
 *   ② 三个虚拟风粒子（白点）
 *   ③ 旗杆顶的红色风矢
 *   ④ 片 776 的地面风场格点（黑点 + 灰邻接 + 红短矢）
 *
 * 本测试只认三件事：叠加层真的进场景、真的贴着**当前**旗面顶点、关档后真的什么都没有。
 * 画面 A/B 用同一机位同 t 冻时间轴两次截图，先验「同态噪声 0」再比开/关。
 */
const { chromium } = require('playwright');

(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const p = await b.newPage({ viewport: { width: 1100, height: 760 } });
  const errors = [];
  let ok = 0;
  const check = (name, cond, detail) => {
    if (!cond) throw new Error(`FAIL ${name}: ${detail}`);
    ok++;
    console.log(`  PASS ${name} — ${detail}`);
  };
  p.on('pageerror', (e) => errors.push(e.message));

  const boot = async (url) => {
    for (let attempt = 0; attempt < 3; attempt++) {
      await p.goto(url, { waitUntil: 'domcontentloaded' });
      try { await p.waitForFunction(() => window.rea?.battle?.running && window.rea.battle.squads.length > 0, null, { timeout: 90000 }); return; } catch (e) {
        if (attempt === 2) throw e;
      }
    }
  };
  const grab = async () => p.screenshot({ type: 'png' });
  // 口径 230：同态噪声必须先冻时间轴（v.render(0)），否则读的是雪/水/衣角在动
  const freeze = () => p.evaluate(() => {
    const v = rea.view;
    if (v.__frozen) return;
    const orig = v.render.bind(v);
    v.render = () => orig(0);
    v.__frozen = true;
  });
  const diff = (a, c) => p.evaluate(async ([b1, b2]) => {
    const load = (s) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = 'data:image/png;base64,' + s; });
    const [i1, i2] = await Promise.all([load(b1), load(b2)]);
    const cv = document.createElement('canvas'); cv.width = i1.width; cv.height = i1.height;
    const g = cv.getContext('2d');
    g.drawImage(i1, 0, 0); const d1 = g.getImageData(0, 0, cv.width, cv.height).data;
    g.clearRect(0, 0, cv.width, cv.height); g.drawImage(i2, 0, 0);
    const d2 = g.getImageData(0, 0, cv.width, cv.height).data;
    let n = 0, sum = 0;
    for (let i = 0; i < d1.length; i += 4) {
      const dd = Math.abs(d1[i] - d2[i]) + Math.abs(d1[i + 1] - d2[i + 1]) + Math.abs(d1[i + 2] - d2[i + 2]);
      if (dd > 12) { n++; sum += dd; }
    }
    return { pixels: n, mean: n ? sum / n / 3 : 0 };
  }, [a.toString('base64'), c.toString('base64')]);

  try {
    // ── 开档 ────────────────────────────────────────────────────────────────
    await boot('http://127.0.0.1:8769/index.html?scene=badnorth&grid=quad&flagdebug=1');
    await freeze();
    const on = await p.evaluate(() => {
      const b = rea.battle; b.paused = true; b.t = 12;
      const dbg = b.flagDebug;
      if (!dbg) throw Error('flagDebug 不存在');
      const st = dbg.stats();
      const rec = dbg.perFlag.values().next().value;
      const cloth = rec.cloth.geometry.attributes.position, wire = rec.wire.geometry.attributes.position;
      let maxDiff = 0;
      for (let i = 0; i < cloth.count; i++) {
        for (const k of ['X', 'Y', 'Z']) maxDiff = Math.max(maxDiff, Math.abs(cloth['get' + k](i) - wire['get' + k](i)));
      }
      // 竖线是「上下成对」：偶数顶点 = 上沿、奇数 = 下沿（同一列）
      let verticalPairs = 0;
      for (let i = 0; i < 11; i++) {
        if (Math.abs(wire.getX(i * 2) - wire.getX(i * 2 + 1)) < 1e-9 && Math.abs(wire.getZ(i * 2) - wire.getZ(i * 2 + 1)) < 1e-9) verticalPairs++;
      }
      const fieldDots = dbg.field ? dbg.field.dots : 0;
      const fp = dbg.field.group.children[0].geometry.attributes.position;
      const ys = [];
      for (let i = 0; i < fp.count; i++) ys.push(+fp.getY(i).toFixed(4));
      return { st, maxDiff, verticalPairs, fieldDots, ys: ys.slice(0, 5), clothY: [...Array(cloth.count)].map((_, i) => +cloth.getY(i).toFixed(4)).slice(0, 4) };
    });
    check('overlay visible', on.st.visible === true, `visible=${on.st.visible}`);
    check('段数 31 = 11 竖 + 20 走线', on.st.perFlag.segments === 31 && on.st.wireSegments === 31, `${on.st.perFlag.segments} / wire ${on.st.wireSegments}`);
    check('竖线 11 根（SEG=10）', on.st.perFlag.vertical === 11 && on.verticalPairs === 11, `vertical ${on.st.perFlag.vertical} / 成对 ${on.verticalPairs}`);
    check('白点 3 个 = 三个虚拟风粒子', on.st.particles === 3, `points=${on.st.particles}`);
    check('红风矢 1 段', on.st.windArrows === 1 && on.st.colors.wind === '#e8563f', `arrows=${on.st.windArrows} color=${on.st.colors.wind}`);
    check('线框抄的是当前旗面顶点（差 0）', on.maxDiff === 0, `maxDiff=${on.maxDiff}`);
    check('每队一面旗都有叠加层', on.st.flags >= 2, `flags=${on.st.flags}`);
    check('风场格点 14×14 黑点', on.fieldDots === 196, `dots=${on.fieldDots}`);
    check('格点邻接边 364', on.st.field.edges === 364, `edges=${on.st.field.edges}`);
    check('格点红短矢 196', on.st.field.arrows === 196, `arrows=${on.st.field.arrows}`);

    // ── 线框是「活的」：改 t 让旗面动，线框必须跟着变 ────────────────────────────
    const live = await p.evaluate(async () => {
      const b = rea.battle, dbg = b.flagDebug, rec = dbg.perFlag.values().next().value;
      const wire = rec.wire.geometry.attributes.position;
      const before = [...Array(wire.count * 3)].map((_, i) => wire.array[i]);
      b.nextWave = 1e9; b.paused = false;
      for (let i = 0; i < 6; i++) b.update(0.05);   // 手推 0.3s 模拟时间（不靠 rAF，避免被冻帧吃掉）
      b.paused = true;
      let moved = 0;
      for (let i = 0; i < before.length; i += 3) {
        moved = Math.max(moved, Math.hypot(before[i] - wire.array[i], before[i + 1] - wire.array[i + 1], before[i + 2] - wire.array[i + 2]));
      }
      return { moved };
    });
    check('旗面动 ⇒ 线框跟着动（非烘焙）', live.moved > 1e-4, `max 位移 ${live.moved.toFixed(5)}`);

    // ── 像素 A/B：先验同态噪声 0，再比开/关 ──────────────────────────────────
    const shotOn1 = await grab();
    const shotOn2 = await grab();
    const noise = await diff(shotOn1, shotOn2);
    check('同态重截噪声 0', noise.pixels === 0, `pixels=${noise.pixels}`);

    await boot('http://127.0.0.1:8769/index.html?scene=badnorth&grid=quad');
    await freeze();
    const off = await p.evaluate(() => {
      const b = rea.battle; b.paused = true; b.t = 12;
      let named = 0; b.group.traverse((o) => { if (o.name === 'flagDebug') named++; });
      return { dbg: b.flagDebug === null, named };
    });
    check('关档：叠加层不建', off.dbg === true && off.named === 0, `null=${off.dbg} named=${off.named}`);
    const shotOff = await grab();
    const ab = await diff(shotOn1, shotOff);
    check('开/关整帧差分 > 1500px', ab.pixels > 1500, `pixels=${ab.pixels} mean=${ab.mean.toFixed(1)}`);

    // 截图存盘（ViewImage 复核用）
    require('fs').writeFileSync('artifacts/coverage/flag-debug-on-r398.png', shotOn1);
    require('fs').writeFileSync('artifacts/coverage/flag-debug-off-r398.png', shotOff);
    console.log(`\n  ✓ flag-debug-overlay ALL PASS ${ok} 项`);
    console.log(`  A/B ${ab.pixels}px（均值 ${ab.mean.toFixed(1)}）, 噪声 ${noise.pixels}px`);
  } finally {
    if (errors.length) console.log('  pageerror: ' + errors.slice(0, 3).join(' | '));
    await b.close();
  }
})().catch((e) => { console.error('EXIT 1 ' + e.message); process.exit(1); });
