// slope-grass-density-browser.cjs — 1063115611289645057（593f 坡面草）的**可重跑**密度量具
//
// r305 的坑：那条证据里「坡面 vs 平地每格几丛」是手动页面读数，补的浏览器量具要把全岛格遍历 +
// 最近格质心归簇，在 swiftshader 下 4.5 分钟无输出（撤文件、不留红测）。本轮把量具做进
// `vegetation.js` 的 build 统计：`stats.byKind = {grass|slope|dry}` 各带 cells / clumps / perCell，
// 读一次就是 O(1)，于是这条断言终于能挂在测试里。
//
// 片内口径（r305 已看过 6 张联系表）：草不是均匀撒的 —— **坡面上小团密集、平地几乎空着**，
// 因为坡上的草是用来「读出可走的面」的。所以判据是**方向**（坡 > 平），不是复述历史数值。
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const p = await browser.newPage({ viewport: { width: 1120, height: 800 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const dir = path.resolve(__dirname, '../artifacts/coverage');
  let ok = 0;
  const check = (name, cond, detail) => {
    assert.ok(cond, `FAIL ${name}: ${detail}`);
    ok++; console.log(`  PASS ${name} — ${detail}`);
  };
  const boot = async () => {
    await p.goto('http://127.0.0.1:8769/index.html?scene=badnorth&grid=quad', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.rea?.view?.vegetation?.stats?.byKind, null, { timeout: 120000 });
    return p.evaluate(() => window.rea.view.vegetation.stats);
  };

  try {
    const s1 = await boot();
    const k = s1.byKind;
    console.log('  byKind', JSON.stringify(k));
    check('坡面每格草丛 > 平地', k.slope.perCell > k.grass.perCell,
      `slope ${k.slope.perCell} 丛/格（${k.slope.clumps} 团 / ${k.slope.cells} 格）vs grass ${k.grass.perCell}（${k.grass.clumps} / ${k.grass.cells}）`);
    check('坡面至少密两倍', k.slope.perCell >= k.grass.perCell * 2, `倍数 ${(k.slope.perCell / Math.max(k.grass.perCell, 1e-6)).toFixed(2)}×`);
    check('三类顶面都有格', k.grass.cells > 0 && k.slope.cells > 0 && k.dry.cells > 0,
      `grass ${k.grass.cells} / slope ${k.slope.cells} / dry ${k.dry.cells}`);
    check('账面自洽（团数 = 三类之和）', k.grass.clumps + k.slope.clumps + k.dry.clumps === s1.clumps,
      `${k.grass.clumps}+${k.slope.clumps}+${k.dry.clumps} vs stats.clumps ${s1.clumps}`);
    check('每格草丛 ≥1 团（三团起算）', Object.values(k).every((x) => x.perCell === 0 || x.tuftsPerCell >= x.perCell * 3),
      JSON.stringify(Object.fromEntries(Object.entries(k).map(([n, x]) => [n, [x.perCell, x.tuftsPerCell]]))));

    // 同 seed 再开一次：读数必须一模一样（量具本身是确定的，才能当回归判据）
    const s2 = await boot();
    check('同 seed 读数确定', JSON.stringify(s2.byKind) === JSON.stringify(s1.byKind),
      `二次 ${JSON.stringify(s2.byKind.slope)} vs 首次 ${JSON.stringify(s1.byKind.slope)}`);

    // 画面：把相机怼到一块坡面格上，看草是不是真的长在坡上
    const cam = await p.evaluate(() => {
      const w = rea.world;
      // slope = 顶就是地表、有高低邻格、但落差不是 2+ 的格（与 vegetation.js 的 capKind 同一判据）
      const slope = w.cells.find((c) => {
        const g = w.ground(c);
        if (g <= 1 || w.top(c) !== g || w.river[c.id]) return false;
        let flat = true, drop = 0;
        for (let i = 0; i < c.n; i++) { const o = w.neighbor(c, i); const og = o ? w.top(o) : 0; if (og !== g) flat = false; drop = Math.max(drop, g - og); }
        return !flat && drop < 2;
      });
      const v = rea.view, g = w.ground(slope);
      v.target.set(slope.cx, g * 0.5 + 0.35, slope.cz);
      v.distance = 5.2; v.pitch = 0.55; v.updateCamera();
      return { cell: slope.id, g };
    });
    await p.waitForTimeout(900);
    const shot = path.join(dir, 'slope-grass-density-r307.png');
    fs.writeFileSync(shot, await p.screenshot());
    check('截图落盘', fs.statSync(shot).size > 20000, `${shot} ${fs.statSync(shot).size}B`);
    check('零控制台 error', errors.length === 0, `${errors.length} 条 ${errors.slice(0, 2).join(' | ')}`);

    fs.writeFileSync(path.join(dir, 'slope-grass-density-r307.json'), JSON.stringify({ stats: s1, cam, errors }, null, 2));
    console.log(`ALL PASS · ${ok} checks · slope ${k.slope.perCell} 丛/格 vs grass ${k.grass.perCell}（${(k.slope.perCell / Math.max(k.grass.perCell, 1e-6)).toFixed(2)}×）`);
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
