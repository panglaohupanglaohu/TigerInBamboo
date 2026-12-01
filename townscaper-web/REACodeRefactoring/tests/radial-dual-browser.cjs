// 顶点对偶 + 真实 World/WorldMesh 同网格：quad/mixed 双档
// r326：`#edit`（切换中央塔）夹具修正 —— 原判据点按后等 500ms 比 meshVertices，但页面选区写死
// `hypot(cx,cz)<1`，而现世界最内环格心在 1.09（quad）/1.01（mixed）⇒ 空选、按钮静默无效。
// 页面改为按补丁中心 + rMin*1.08 取内环，并把 `towerCells` 打进 report；本测试改成
// 「先断选区非空 → 点按 → 轮询到网格顶点数变化 → 版本增量 == 选区格数 → 再点一次回位」。
const {chromium} = require('playwright');
const fs = require('fs');

(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const errors = [];
  const reports = [];
  try {
    for (const kind of ['quad', 'mixed']) {
      const p = await b.newPage({viewport: {width: 1440, height: 1100}});
      p.on('pageerror', e => { errors.push(e.message); console.error('PAGE', e.message); });
      await p.goto('http://localhost:8769/gridpatch.html?grid=' + kind);
      await p.waitForFunction(() => window.patchRuntime?.view?.mesh?.geometry?.attributes?.position?.count > 0, null, {polling: 100});

      const before = await p.evaluate(() => {
        const {world, grid, view, dual} = patchRuntime;
        if (view.town !== world || dual.world !== world || !dual.stats.sites) throw Error('split world');
        const version = world.version;
        dual.group.visible = true;
        dual.update(0);
        const a = dual.pulse.value;
        dual.update(1);
        if (a === dual.pulse.value || world.version !== version) throw Error('pulse mutates world');
        const hint = JSON.parse(document.querySelector('#report').textContent);
        return {
          kind: patchRuntime.kind,
          version,
          meshVertices: view.mesh.geometry.attributes.position.count,
          ...dual.stats,
          seams: grid.patch.boundaryIds.length,
          towerCells: hint.towerCells,
        };
      });
      if (!(before.towerCells > 0)) throw Error(`${kind} tower selection empty (towerCells=${before.towerCells})`);
      if (before.towerCells > before.seams) throw Error(`${kind} tower covers more cells than seam cells`);

      await p.locator('details').evaluate(e => { e.open = true; });
      await p.screenshot({path: `artifacts/coverage/radial-dual-${kind}.png`, fullPage: true});

      await p.click('#edit');
      await p.waitForFunction(
        v => patchRuntime.view.mesh.geometry.attributes.position.count !== v,
        before.meshVertices, {polling: 100, timeout: 20000});
      const after = await p.evaluate(() => ({
        version: patchRuntime.world.version,
        overlayVersion: patchRuntime.dual.version,
        sites: patchRuntime.dual.stats.sites,
        meshVertices: patchRuntime.view.mesh.geometry.attributes.position.count,
      }));
      if (after.version - before.version !== before.towerCells) {
        throw Error(`${kind} version delta ${after.version - before.version} != towerCells ${before.towerCells}`);
      }
      if (after.overlayVersion !== after.version) throw Error(`${kind} dual version ${after.overlayVersion} != world ${after.version}`);
      if (after.meshVertices === before.meshVertices) throw Error('edit not reflected in same mesh/dual');
      await p.screenshot({path: `artifacts/coverage/radial-dual-${kind}-edit.png`, fullPage: true});

      // 再点一次：塔撤掉，世界版本再涨一轮、顶点数回落到起点（回位对照）
      await p.click('#edit');
      await p.waitForFunction(
        v => patchRuntime.view.mesh.geometry.attributes.position.count === v,
        before.meshVertices, {polling: 100, timeout: 20000});
      const back = await p.evaluate(() => ({
        version: patchRuntime.world.version,
        meshVertices: patchRuntime.view.mesh.geometry.attributes.position.count,
      }));
      if (back.version - after.version !== before.towerCells) {
        throw Error(`${kind} restore version delta ${back.version - after.version} != ${before.towerCells}`);
      }
      if (back.meshVertices !== before.meshVertices) throw Error(`${kind} restore not back to base mesh`);

      reports.push({before, after, back});

      const disposed = await p.evaluate(() => {
        let n = 0;
        const d = patchRuntime.dual;
        for (const m of d.group.children) m.geometry.addEventListener('dispose', () => n++);
        d.material.addEventListener('dispose', () => n++);
        d.dotMaterial.addEventListener('dispose', () => n++);
        d.dispose();
        return {n, parent: !!d.group.parent};
      });
      if (disposed.n !== 4 || disposed.parent) throw Error('overlay retained');
      await p.close();
    }
    if (errors.length) throw Error(errors.join('\n'));
    fs.writeFileSync('artifacts/coverage/radial-dual-browser.json', JSON.stringify({reports, errors}, null, 2));
    console.log('PASS real World/WorldMesh + dual on both grids, pulse, edit(+/-) and cleanup', JSON.stringify(reports));
  } finally {
    await b.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
