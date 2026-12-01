// tests/town-growth-browser.cjs — 1215642481162887168「水上小镇逐块生长」运行验收。
// 走真实页面 index.html?scene=town&grow=<ms/步>：空水面起播 → 逐块长成整座小镇。
// 断言：① 步骤表来自真实生成器；② 实心格数随时间单调增加且真正「分很多次」；③ 终态格数 == 一次性生成；
//       ④ 相机不跟着每一步跳（回放不抢相机）。另出两张截图（生长中 / 终态）与倒影开合对照图。
const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  try {
    await p.goto('http://127.0.0.1:8769/index.html?scene=town&grow=40');
    await p.waitForFunction(() => window.rea?.growth?.total > 0, null, { polling: 100 });
    const meta = await p.evaluate(() => {
      const g = window.rea.growth;
      return { total: g.total, stats: g.stats, interval: g.interval, cam: window.rea.view.camera.position.toArray() };
    });
    if (meta.total < 60) throw new Error('steps too few: ' + meta.total);
    if (meta.stats.fill < 40) throw new Error('no quay fills recorded');

    const samples = [];
    const read = () => p.evaluate(() => {
      const { world, growth } = window.rea;
      let solid = 0;
      for (const v of world.solid) if (v) solid++;
      return { cursor: growth.cursor, progress: growth.progress, solid, cam: window.rea.view.camera.position.toArray() };
    });
    samples.push(await read());
    await p.waitForTimeout(2500);
    samples.push(await read());
    await p.screenshot({ path: 'artifacts/coverage/town-growth-mid-r263.png' });
    await p.waitForFunction(() => window.rea.growth.cursor === window.rea.growth.total, null, { polling: 100 });
    samples.push(await read());
    await p.waitForTimeout(400);
    await p.screenshot({ path: 'artifacts/coverage/town-growth-final-r263.png' });

    // ② 单调 + 分很多次（不是一步到位）
    const solids = samples.map((s) => s.solid);
    for (let i = 1; i < solids.length; i++) if (solids[i] < solids[i - 1]) throw new Error('solid count went down: ' + JSON.stringify(solids));
    if (!(solids[0] < solids[1] && solids[1] <= solids[2])) throw new Error('growth not progressive: ' + JSON.stringify(solids));
    if (solids[0] > solids[2] * 0.4) throw new Error('did not start from (near) empty water: ' + JSON.stringify(solids));
    const cursors = samples.map((s) => s.cursor);
    if (!(cursors[0] < cursors[1] && cursors[1] <= cursors[2])) throw new Error('cursor not advancing: ' + JSON.stringify(cursors));

    // ④ 相机稳定（回放不抢相机）
    const cam0 = samples[0].cam;
    for (const s of samples) {
      const d = Math.hypot(s.cam[0] - cam0[0], s.cam[1] - cam0[1], s.cam[2] - cam0[2]);
      if (d > 1e-6) throw new Error('camera moved during playback: ' + d);
    }

    // ③ 终态 == 一次性生成：同页 import 真实生成器再跑一遍（不另开 page —— swiftshader 下第二个 page 必超时）
    const cmp = await p.evaluate(async () => {
      const { world } = window.rea;
      const { generateTown } = await import('./src/world/townDemo.js');
      const count = (w) => { let cells = 0, bits = 0; for (const v of w.solid) { if (v) cells++; bits += v.toString(2).split('1').length - 1; } return { cells, bits }; };
      const grown = count(world);
      const snap = world.snapshot();
      generateTown(world, 7, 0);
      const oneShot = count(world);
      world.restore(snap);
      return { grown, oneShot };
    });
    if (cmp.grown.cells !== cmp.oneShot.cells || cmp.grown.bits !== cmp.oneShot.bits) {
      throw new Error('grown town differs from one-shot: ' + JSON.stringify(cmp));
    }
    const final = cmp.grown, oneShot = cmp.oneShot;

    // 附：倒影开合对照（同一机位、冻时间轴），两张图交给 evidence 做定量对照
    await p.evaluate(() => {
      const { view } = window.rea;
      view.frameTown();
      view.distance *= 1.75;            // 原片是「孤岛 + 一圈水面」，不是贴满画面
      view.pitch = 1.02;
      view.updateCamera();
      const orig = view.render.bind(view);
      view.render = () => orig(0);
      view.setDebug('reflection', true);
      view.render();
    });
    await p.waitForTimeout(500);
    await p.screenshot({ path: '/tmp/town-growth-refl-on-r263.png' });
    await p.evaluate(() => { window.rea.view.setDebug('reflection', false); window.rea.view.render(); });
    await p.waitForTimeout(500);
    await p.screenshot({ path: '/tmp/town-growth-refl-off-r263.png' });
    await p.evaluate(() => { window.rea.view.setDebug('reflection', true); window.rea.view.render(); });
    await p.waitForTimeout(500);
    await p.screenshot({ path: '/tmp/town-growth-refl-on2-r263.png' });

    if (errors.length) throw new Error(errors.join('\n'));
    const out = { meta, samples, final, oneShot, errors };
    fs.writeFileSync('artifacts/coverage/town-growth-browser.json', JSON.stringify(out, null, 2));
    console.log('PASS 空水面起播 → 逐块生长 → 终态与一次性生成一致；相机不动；' + JSON.stringify({ total: meta.total, solids, cursors }));
  } finally {
    await b.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
