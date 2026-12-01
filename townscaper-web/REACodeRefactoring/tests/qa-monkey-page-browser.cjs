// r288 浏览器验收：1344290848180203523（"sophisticated QA process"，814 帧）
// 片内四件可观察机制：① 一团复杂建筑上连续加/删/换色；② 悬空平台由细长方柱（吊脚）落到下层；
// ③ 底部色槽条 + 一格白环选中；④ 光标悬停在格上。本测在真实页面上逐件对页：
//   - qa-monkey.html 跑种子化 5 类操作（stack/float/carve/drop/paint），核对增量=整体、墙带未覆盖 0、失支撑 0、还原零残留；
//   - index.html?scene=town 里手工搭「悬空 + 吊脚柱」配置，量 posts 数并用 canvas.toDataURL()（与 render 同任务）出图；
//   - 量 #palette 的格数与 .active 选中环（描边宽度/颜色）。
// 结果 artifacts/coverage/qa-monkey-page-browser.json，图 artifacts/coverage/qa-monkey-stilts-r288.png。
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('fs');
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const errors = [], out = {};
  try {
    // ---------- A. 猴子 QA 页面（片中①：连续加/删/换色 + 断言） ----------
    const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) errors.push(m.text()); });
    await p.goto('http://127.0.0.1:8769/qa-monkey.html');
    await p.waitForFunction(() => window.qaMonkey?.api, null, { timeout: 60000 });
    await p.fill('#seed', '7');
    await p.fill('#steps', '40');
    const mono = await p.evaluate(async () => {
      const r = await window.qaMonkey.run();
      return { steps: r.steps, counts: r.counts, checks: r.checks.length, allSame: r.checks.every((c) => c.same),
        uncovered: r.surfaceChecks.reduce((n, s) => n + s.uncovered, 0),
        unsupported: r.surfaceChecks.reduce((n, s) => n + s.unsupported, 0),
        surfaceChecks: r.surfaceChecks.length, floating: r.endState.floating,
        restored: r.backDigest === r.startDigest, ops: Object.keys(r.counts).sort() };
    });
    out.monkey = mono;
    assert.equal(mono.steps, 40);
    assert.ok(mono.allSame, '增量重建必须等于整体重建');
    assert.equal(mono.uncovered, 0, '墙带不得有未覆盖采样点');
    assert.equal(mono.unsupported, 0, '悬空体块不得失支撑');
    assert.ok(mono.restored, '结束后必须零残留');
    assert.ok(mono.floating >= 1, '序列应真的造出悬空体块');
    for (const op of ['carve', 'drop', 'float', 'paint', 'stack']) assert.ok(mono.ops.includes(op), '缺少操作类型 ' + op);
    await p.waitForTimeout(400);
    out.monkeyStatus = (await p.textContent('#status')).trim();
    await p.close();

    // ---------- B. 主场景：吊脚支柱 + 色槽选中环（片中②③） ----------
    const q = await b.newPage({ viewport: { width: 1280, height: 900 } });
    q.on('pageerror', (e) => errors.push(e.message));
    q.on('console', (m) => { if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) errors.push(m.text()); });
    await q.goto('http://127.0.0.1:8769/index.html?scene=town');
    await q.waitForFunction(() => window.rea?.view?.worldMesh?.geometry?.attributes?.color?.count > 0, null, { timeout: 90000 });
    const stilts = await q.evaluate(async () => {
      const { world, view } = window.rea;
      const Q = await import('./src/core/qa-replay.js');
      const base = world.snapshot(), pal = world.palette;
      const L = view.worldMesh?.L ?? 0.5;
      // 找一格四邻皆空的格，把它抬成 6 层塔、再掏掉 2-4 层 → 上三层悬空，按 underside 规则应落钢柱
      const cells = [...world.cells].sort((a, b) => Math.hypot(a.cx, a.cz) - Math.hypot(b.cx, b.cz) || a.id - b.id);
      const c = cells.find((x) => x.edgeNeighbors.every((id) => id < 0 || world.top(world.cells[id]) === 0)) || cells[0];
      for (let l = 1; l <= 6; l++) world.setSolid(c, l, true);
      for (let l = 2; l <= 4; l++) world.setSolid(c, l, false);
      world.color[c.id] = 3; world.touch();
      view.changed(); view.render(0);
      const vox = Q.floatingVoxels(world, L);
      const now = Q.auditUndersideSupport(world, view.worldMesh.geometry, { L });
      const walls = Q.auditSurfaceCoverage(world, view.worldMesh.geometry, { L });
      // 与 render 同任务取图（无 preserveDrawingBuffer 的 canvas 跨任务 toDataURL 恒黑）
      const cv = view.renderer.domElement;
      const shot = cv.toDataURL('image/png');
      world.restore(base); world.palette = pal; view.changed(); view.render(0);
      // 色槽：格数 + 选中环（.active 描边）
      const btns = [...document.querySelectorAll('#palette > *')];
      const act = btns.find((el) => el.classList.contains('active'));
      const cs = act ? getComputedStyle(act) : null;
      return { cell: c.id, towerLevels: [1, 2, 3, 4, 5, 6], floating: vox.length, posts: vox.reduce((n, v) => n + v.posts.length, 0),
        kinds: vox.map((v) => v.kind), unsupported: now.unsupported.length, wallUncovered: walls.uncovered.length,
        swatches: btns.length, activeIndex: act ? btns.indexOf(act) : -1,
        activeRing: cs ? { width: cs.outlineWidth !== '0px' ? cs.outlineWidth : cs.borderWidth, style: cs.outlineStyle !== 'none' ? cs.outlineStyle : cs.borderStyle, color: cs.outlineColor || cs.borderColor } : null,
        shot };
    });
    fs.writeFileSync('artifacts/coverage/qa-monkey-stilts-r288.png', Buffer.from(stilts.shot.split(',')[1], 'base64'));
    delete stilts.shot;
    out.stilts = stilts;
    assert.ok(stilts.posts >= 2, '悬空塔应落柱（片中吊脚），实得 posts=' + stilts.posts);
    assert.equal(stilts.unsupported, 0, '吊脚配置不应失支撑');
    assert.equal(stilts.wallUncovered, 0, '塔身墙带不应漏面');
    assert.ok(stilts.swatches >= 8, '底部色槽条应有 ≥8 格');
    assert.ok(stilts.activeIndex >= 0, '应有一格被选中（片中白环）');
    await q.close();

    assert.deepEqual(errors, []);
    fs.writeFileSync('artifacts/coverage/qa-monkey-page-browser.json', JSON.stringify({ out, errors }, null, 2));
    console.log('PASS', JSON.stringify(out));
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
