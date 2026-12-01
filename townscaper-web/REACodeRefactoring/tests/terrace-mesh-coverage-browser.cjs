// 815236105079398400 · 台地剖面「实际网格」读数在真页面上的运行验收（r275）
//
// 旧 note 残差「未含变形坡面/洞内/悬垂面积」在本轮被拆成：逻辑列读数之外，另出**已画网格**读数
// （顶面按真实倾角分 flat/soft/steep、墙按朝向分 side/under/up）。本测试证明：
//   ① 勾选「实际网格剖面」真的会打开 world.terrainCollide 记录并让页面出读数（不是只有函数没有接线）；
//   ② quad / mixed 两种网格上都量到非零顶面积与墙面，且悬垂面（under/up）为 0 —— 高度柱地形按构造如此，
//      不是量具坏了（量具本身的解析校验见 tests/terrace-facing.mjs）；
//   ③ 逻辑列读数与网格读数同时在场、互不覆盖；0 console error。
const { chromium } = require('playwright'), fs = require('fs');

(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const errors = [], reports = [];
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !m.location().url.endsWith('favicon.ico')) errors.push(m.text()); });
  const ready = async (grid) => {
    await p.waitForFunction((g) => {
      const r = document.querySelector('#scene')?.contentWindow?.rea;
      return !!r?.view?.town && (g === 'quad' || r.view.gridKind !== 'quad');
    }, grid, { timeout: 90000 });
    await p.waitForTimeout(1200);
  };
  try {
    await p.goto('http://127.0.0.1:8769/terraces.html');
    await ready('quad');
    await p.check('#mesh');
    for (const grid of ['quad', 'mixed']) {
      if (grid === 'mixed') { await p.click('#mixed'); await ready('mixed'); }
      await p.waitForFunction(() => window.terraceReview?.mesh, null, { timeout: 90000 });
      const r = await p.evaluate(() => {
        const t = window.terraceReview, s = t.mesh.slope, f = t.mesh.face;
        return {
          gridKind: t.rea.view.gridKind, statsText: document.querySelector('#stats').textContent,
          meshText: document.querySelector('#meshStats').textContent,
          logical: { landCells: t.report.landCells, patches: t.report.patches.length, topArea: +t.report.topArea.toFixed(2), stepArea: +t.report.stepArea.toFixed(2) },
          mesh: { tops: s.topArea, flat: s.top.flat, soft: s.top.soft, steep: s.top.steep, maxDeg: s.maxTopDeg, softShare: s.softShare,
                  wallTotal: f.total, side: f.side, under: f.under, up: f.up, overhangFaces: f.overhangFaces },
          terraced: !!t.rea.view.terraceEdges, mode: t.rea.view.terraceEdges.mode,
        };
      });
      const m = r.mesh;
      if (!(r.logical.landCells > 0 && r.logical.patches > 0)) throw new Error(grid + ' 逻辑列读数为空');
      if (!(m.tops > 0 && m.wallTotal > 0)) throw new Error(grid + ' 实际网格读数为空（terrainCollide 未生效）');
      if (!(m.flat > 0)) throw new Error(grid + ' 顶面全是斜的');
      if (m.under !== 0 || m.up !== 0 || m.overhangFaces !== 0) throw new Error(grid + ' 出现悬垂面，必须单列：' + JSON.stringify(m));
      if (Math.abs(m.side / m.wallTotal - 1) > 1e-3) throw new Error(grid + ' 侧墙占比不是 1：' + (m.side / m.wallTotal));
      if (!/实际网格/.test(r.meshText)) throw new Error(grid + ' 页面没出实际网格读数');
      await p.screenshot({ path: `artifacts/coverage/terrace-mesh-${grid}-r275.png`, fullPage: true });
      reports.push(r);
    }
    // 关掉再开：读数要能回到「没有实际网格行」，说明这是开关而不是一次性的副作用
    await p.uncheck('#mesh');
    const off = await p.evaluate(() => ({ text: document.querySelector('#meshStats').textContent, mesh: window.terraceReview?.mesh ?? null }));
    if (off.mesh !== null) throw new Error('取消勾选后仍在算网格读数');
    if (errors.length) throw new Error('console error: ' + errors.join(' | '));
    fs.writeFileSync('artifacts/coverage/terrace-mesh-coverage-browser.json', JSON.stringify({ reports, off, errors }, null, 2));
    console.log('PASS terrace mesh coverage readings on real page', JSON.stringify(reports.map((r) => ({ grid: r.gridKind, logical: r.logical, mesh: r.mesh })), null, 1));
  } finally { await b.close(); }
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
