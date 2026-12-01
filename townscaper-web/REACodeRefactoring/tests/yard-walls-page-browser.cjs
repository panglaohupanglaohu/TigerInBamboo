// r288 浏览器验收：1238474550511308800（后院矮墙 + 半圆拱门）
// 片中四件事：封闭院子长草 → 草坪被灰色小径切成小园 → 小径与草地之间起矮石墙 → 每个小园一道带半圆拱的门洞。
// 本测在真实页面上：① 开 ?yardWalls=1 的量具（planYardWalls 的小园/墙边/门数）；
// ② 画出来 vs 关掉 的像素差（证明真的出画，不是只算不画）；③ 与 render 同任务 toDataURL 出图。
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('fs');
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const errors = [];
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) errors.push(m.text()); });
    await p.goto('http://127.0.0.1:8769/index.html?scene=town&yardWalls=1');
    await p.waitForFunction(() => window.rea?.view?.worldMesh?.geometry?.attributes?.color?.count > 0, null, { timeout: 90000 });
    const r = await p.evaluate(async () => {
      const { world, view } = window.rea;
      const Y = await import('./src/build/yard-r56.js');
      const plan = Y.planYardWalls(world);
      const gates = plan.walls.filter((w) => w.gate).length;
      const draw = Y.drawYardWalls({ quad() {}, beam() {}, at() {} }, world, plan, { L: view.worldMesh.L, K: { stone: 0, frame: 0 } });
      const grab = () => { const c = view.renderer.domElement, g = c.getContext('webgl2') || c.getContext('webgl'); const w = c.width, h = c.height, px = new Uint8Array(w * h * 4); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, px); return { px, w, h }; };
      view.changed(); view.render(0);
      const on = grab(), shot = view.renderer.domElement.toDataURL('image/png');
      world.yardWalls = false; world.touch(); view.worldMesh?.invalidate?.(); view.changed(); view.render(0);
      const off = grab();
      let diff = 0; for (let i = 0; i < on.px.length; i += 4) if (Math.abs(on.px[i] - off.px[i]) + Math.abs(on.px[i + 1] - off.px[i + 1]) + Math.abs(on.px[i + 2] - off.px[i + 2]) > 12) diff++;
      world.yardWalls = true; world.touch(); view.worldMesh?.invalidate?.(); view.changed(); view.render(0);
      return { plots: plan.plots.length, walls: plan.walls.length, gates, drawn: draw, diff, shot,
        pathed: plan.walls.filter((w) => w.path >= 0).length, yardCells: plan.yard.reduce((n, v) => n + v, 0) };
    });
    fs.writeFileSync('artifacts/coverage/yard-walls-r288.png', Buffer.from(r.shot.split(',')[1], 'base64'));
    delete r.shot;
    assert.ok(r.yardCells > 0, '场景里应有后院格');
    assert.ok(r.walls > 0 && r.gates > 0, '应排出墙边与门洞');
    assert.equal(r.gates, r.plots, '每个小园恰好一道门');
    assert.ok(r.diff > 500, '开/关矮墙必须有可见像素差，实得 ' + r.diff);
    assert.deepEqual(errors, []);
    fs.writeFileSync('artifacts/coverage/yard-walls-page-browser.json', JSON.stringify({ r, errors }, null, 2));
    console.log('PASS', JSON.stringify(r));
    await p.close();
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
