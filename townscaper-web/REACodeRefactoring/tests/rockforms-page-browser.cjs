// r288 浏览器验收：1708815475801505819（岩脊 / 岩柱群 / 架空岩盖 · "a cool cliff I came across"）
// 片内五件：① 贯穿拱洞（两柱 + 岩盖，洞下有空间）② 圆岩柱成列 ③ 斜向崖脊 ④ 苔只长朝上平顶 ⑤ 房子只站平顶。
// 本测在真实页面上对页：rockforms-c09.html 的 ridge / dolmen 两档各取一次读数 + 画面，
// 并核「苔格必须 4 邻同高」这条硬约束（mesa-field.mossCells 的调用方判据）。
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('fs');
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const out = {}, errors = [];
  try {
    for (const kind of ['dolmen', 'ridge']) {
      const p = await b.newPage({ viewport: { width: 1100, height: 900 } });
      p.on('pageerror', (e) => errors.push(kind + ': ' + e.message));
      p.on('console', (m) => { if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) errors.push(kind + ': ' + m.text()); });
      await p.goto(`http://127.0.0.1:8769/rockforms-c09.html?kind=${kind}&cam=${kind === 'dolmen' ? 'low' : 'orbit'}`);
      await p.waitForFunction(() => window.__c09rock, null, { timeout: 120000 });
      const stats = await p.evaluate(() => window.__c09rock);
      const shot = await p.evaluate(() => {
        const f = document.querySelector('#scene'), r = f.contentWindow.rea, v = r.view;
        v.render(0);                                   // 与取图同任务，否则无 preserveDrawingBuffer 会全黑
        return v.renderer.domElement.toDataURL('image/png');
      });
      fs.writeFileSync(`artifacts/coverage/rockforms-${kind}-r288.png`, Buffer.from(shot.split(',')[1], 'base64'));
      // 苔只长平顶：直接调 mossCells，逐格验 4 邻同高
      // 苔只长平顶：mesaMossAudit 要 top/neighborTop/colors 三个口径，给真实 World 套一层 shim
      const moss = await p.evaluate(async () => {
        const f = document.querySelector('#scene'), r = f.contentWindow.rea;
        const M = await import('./src/terrain/mesa-field.js');
        const w = r.world;
        const shim = { cells: w.cells, colors: w.color,
          top: (c) => w.top(c),
          neighborTop: (c, i) => { const id = c.edgeNeighbors[i]; return id >= 0 ? w.top(w.cells[id]) : -99; } };
        return M.mesaMossAudit(shim);
      });
      out[kind] = { ...stats, moss };
      assert.ok(stats.rock.unsupported === 0, kind + ': 岩块必须全部连到地面');
      assert.ok(Object.keys(stats.parts).length >= 2, kind + ': 至少两类岩件');
      if (kind === 'dolmen') assert.ok(stats.rock.cavityColumns >= 1, 'dolmen 必须有贯穿拱洞（洞下有空间）');
      if (kind === 'ridge') assert.ok(stats.houses >= 1, 'ridge 档应有平顶小屋');
      assert.equal(moss.offFlat, 0, '苔不得长在非平顶（offFlat 必须 0）');
      await p.close();
    }
    assert.deepEqual(errors, []);
    fs.writeFileSync('artifacts/coverage/rockforms-page-browser-r288.json', JSON.stringify({ out, errors }, null, 2));
    console.log('PASS', JSON.stringify(out));
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
