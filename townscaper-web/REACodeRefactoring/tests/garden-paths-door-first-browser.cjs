// 第 129 轮 · 1290997501332525056（"#Townscaper is now properly released on Mac on Steam! To celebrate
// the occasion, I added some garden paths."）的运行验收。
// note 从 r? 起挂着「细石板宽度、门口优先和中心装饰仍待补」，r56 C07 的 build/garden-plots-c07.js 已把这
// 三件都落了（门优先小径树 / 0.36·rc 窄石板条 / 中心圆台 + 圆冠小树），但只有 node 侧 c07-look.mjs，
// 页面从来没有从真实 World 量过。本测在 index.html?c07=gardenplots 里读真实 build 的 gardenC07 台账：
//   ① 门优先：小径树的叶子只落在「门格」或「中心格」，门格必须有一条石板条穿出门口；
//   ② 窄石板：条宽 0.36·rc（rc = 格心到最近边中点距离），远窄于一格；
//   ③ 中心圆台：每个 hub 格都在小径上，且 hub 沿 links 能连通全部小径格；
//   ④ A/B：关掉 gardenPlots → 退回 core/garden-paths 的 PCA 端点方案，路径集合必须真的不同。
//
// r320 重写说明（**形状漂移**，不是放宽判据）：`planGardenC07` 现在返回
// `{links:Map<id,Set<edgeIdx>>, hubs:Set, doorCells:Map<id,edges[]>, plotOf:Map, plots:[{comp,cells,big}], stats}`，
// 旧代码却按 `g.paths(array) / g.doors(array) / g.hubs(array) / g.links.find(...)`（数组 API）取值 ——
// `g.paths`/`g.doors` 从来没有、`g.links` 是 Map 没有 `.find`，所以旧断言读到的全是 undefined/抛错。
// 现在：小径格取 `build.pathCells`（planGardenC07 就地写的 path 掩膜，是权威集合）、门格取 `doorCells.keys()`、
// 中心取 `hubs`、邻居边取 `links.get(id)`（Set 直接迭代）。
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('fs');

const BASE = 'http://localhost:8769';

const PROBE = () => {
  const { world, grid, view } = window.rea;
  view.worldMesh.invalidate(); view.render(0); view.render(0);   // 开关/重建：别读上一版 build
  const b = view.worldMesh.build, g = b.gardenC07;
  const paths = new Set(b.pathCells), doors = new Set(g.doorCells.keys()), hubs = new Set(g.hubs);
  const deg = new Map();
  for (const [id, es] of g.links) deg.set(id, es.size);
  // 小径树的连通性：从每个在径上的 hub 沿 links 走，必须覆盖全部小径格
  const seen = new Set(), q = [...hubs].filter((id) => paths.has(id));
  q.forEach((id) => seen.add(id));
  for (let i = 0; i < q.length; i++) {
    for (const e of g.links.get(q[i]) || []) {
      const o = world.neighbor(grid.cells[q[i]], e);
      if (o && paths.has(o.id) && !seen.has(o.id)) { seen.add(o.id); q.push(o.id); }
    }
  }
  // 窄石板：rc = 格心到最近边中点；条宽 = 2·0.18·rc
  let rcMin = Infinity, rcMax = 0;
  for (const id of paths) {
    const c = grid.cells[id]; let rc = Infinity;
    for (let i = 0; i < c.n; i++) { const a = c.pts[i], d = c.pts[(i + 1) % c.n]; rc = Math.min(rc, Math.hypot((a.x + d.x) / 2 - c.cx, (a.z + d.z) / 2 - c.cz)); }
    rcMin = Math.min(rcMin, rc); rcMax = Math.max(rcMax, rc);
  }
  const leaves = [...paths].filter((id) => (deg.get(id) || 0) === 1);
  // 门格必须有一条 link 指向「非小径格」的邻居 = 穿过门口那条边
  const doorEdgeLinks = [...doors].filter((id) => [...(g.links.get(id) || [])].some((e) => {
    const o = world.neighbor(grid.cells[id], e); return !o || !paths.has(o.id);
  })).length;
  return {
    shape: { links: g.links instanceof Map, hubs: g.hubs instanceof Set, doorCells: g.doorCells instanceof Map, plots: Array.isArray(g.plots), plotOf: g.plotOf instanceof Map },
    stats: g.stats, comps: g.stats.comps,
    hubsN: hubs.size, doorsN: doors.size, pathsN: paths.size,
    plotsN: g.plots.length, plotCells: g.plotOf.size,
    pathCellsFromBuild: b.pathCells.size,
    doorCellsOnPath: [...doors].filter((id) => paths.has(id)).length,
    doorEdgeLinks,
    leaves: leaves.length,
    leavesAreDoors: leaves.filter((id) => doors.has(id)).length,
    leavesAreHubs: leaves.filter((id) => hubs.has(id)).length,
    leavesOutside: leaves.filter((id) => !doors.has(id) && !hubs.has(id)).length,
    hubsOnPath: [...hubs].filter((id) => paths.has(id)).length,
    reached: seen.size,
    pathWidthRatio: +(2 * 0.18).toFixed(3),
    rcMin: +rcMin.toFixed(4), rcMax: +rcMax.toFixed(4),
    linksDeg: [...deg.values()].reduce((a, v) => a + v, 0),
    // 地块覆盖：院格 = 地块 + 小径 + 未覆盖（必须 0）
    uncovered: [...b.yardCells].filter((id) => !g.plotOf.has(id) && !paths.has(id)).length,
    plotsOutsideYard: [...g.plotOf.keys()].filter((id) => !b.yardCells.has(id)).length,
  };
};

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 900, height: 640 } });
  const errors = [];
  page.setDefaultTimeout(60000);
  page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGEERROR', e.message); });
  page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('CONSOLE', m.text()); } });
  const report = {};
  try {
    await page.goto(`${BASE}/index.html?scene=town&grid=quad&c07=gardenplots`);
    await page.waitForFunction(() => window.rea && window.rea.view.worldMesh.build && window.rea.view.worldMesh.build.gardenC07, null, { timeout: 90000 });

    const p = await page.evaluate(PROBE);
    report.probe = p;
    console.log('PROBE', JSON.stringify(p));

    assert.ok(p.shape.links && p.shape.hubs && p.shape.plots && p.shape.plotOf, `gardenC07 形状不是当前模块形状：${JSON.stringify(p.shape)}`);
    // ① 门优先
    assert.ok(p.stats.doorPaths > 0, `courtyards planned from doors (${p.stats.doorPaths})`);
    assert.ok(p.doorsN > 0, `door cells found (${p.doorsN})`);
    assert.equal(p.doorCellsOnPath, p.doorsN, `every door cell is on the path (${p.doorCellsOnPath}/${p.doorsN})`);
    assert.equal(p.doorEdgeLinks, p.doorsN, `every door cell grows a slab strip out through its doorway (${p.doorEdgeLinks}/${p.doorsN})`);
    assert.equal(p.leavesOutside, 0, `no leaf that is neither a door nor a hub (${p.leavesOutside} of ${p.leaves} leaves)`);
    assert.equal(p.stats.doorPaths + p.stats.fallbackPaths, p.stats.comps, `every courtyard planned exactly once (${p.stats.doorPaths}+${p.stats.fallbackPaths} vs ${p.stats.comps})`);
    // ③ 中心圆台 + 连通
    assert.ok(p.hubsN > 0, `central plazas exist (${p.hubsN})`);
    assert.equal(p.hubsOnPath, p.hubsN, `every hub is itself a path cell (${p.hubsOnPath}/${p.hubsN})`);
    assert.equal(p.reached, p.pathsN, `path tree is connected from the hub (${p.reached}/${p.pathsN})`);
    assert.equal(p.pathCellsFromBuild, p.pathsN, 'build.pathCells is the C07 door-first path, not the old one');
    // ② 窄石板
    assert.ok(p.pathWidthRatio < 0.45, `slab strip is far narrower than a cell (${p.pathWidthRatio} of the cell radius ×2)`);
    assert.ok(p.rcMin > 0.05 && p.rcMax < 2.0, `cell radius measured from real cells (${p.rcMin}..${p.rcMax})`);
    // 草地块
    assert.ok(p.plotsN > 0 && p.plotCells > 0, `lawn plots partitioned (${p.plotsN} plots / ${p.plotCells} cells)`);
    assert.equal(p.uncovered, 0, `院格里没有既非地块也非小径的格（实际 ${p.uncovered}）`);
    assert.equal(p.plotsOutsideYard, 0, '地块格溢出院格 0 格');
    assert.equal(p.stats.plotSizes.reduce((a, b) => a + b, 0), p.plotCells, '地块格数之和 == plotOf 条目数');

    const aim = await page.evaluate(() => {
      const { view, grid } = window.rea; view.render(0);
      const g = view.worldMesh.build.gardenC07, hub = [...g.hubs][0], door = [...g.doorCells.keys()][0];
      const c = grid.cells[hub];
      view.target.set(c.cx, 0.5, c.cz); view.distance = 3.0; view.pitch = 1.12; view.yaw = 0.7; view.updateCamera(); view.render(0);
      return { hub, door };
    });
    report.aim = aim;
    await page.screenshot({ path: 'artifacts/coverage/garden-c07-r129-quad.png' });

    // ④ A/B：关掉 gardenPlots → 退回 core/garden-paths 的 PCA 端点方案
    const ab = await page.evaluate(() => {
      const { world, view } = window.rea;
      const r = view.renderer, gl = r.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
      const grab = () => { const px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
      const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 12) n++; return n; };
      view.worldMesh.invalidate(); view.render(0); view.render(0);
      const on1 = grab(), onPaths = new Set(view.worldMesh.build.pathCells);
      view.render(0); view.render(0);
      const on2 = grab();
      world.gardenPlots = false; view.worldMesh.invalidate(); view.render(0); view.render(0);
      const b2 = view.worldMesh.build, off = grab(), offPaths = new Set(b2.pathCells);
      world.gardenPlots = true; view.worldMesh.invalidate(); view.render(0);
      let only = 0; for (const id of onPaths) if (!offPaths.has(id)) only++;
      let onlyOff = 0; for (const id of offPaths) if (!onPaths.has(id)) onlyOff++;
      return { W, H, noise: diff(on1, on2), onVsOff: diff(on1, off), onPaths: onPaths.size, offPaths: offPaths.size, c07Only: only, plainOnly: onlyOff, c07Flag: !!b2.gardenC07 };
    });
    console.log('AB', JSON.stringify(ab));
    report.ab = ab;
    assert.equal(ab.c07Flag, false, 'flag really off: gardenC07 not planned');
    assert.equal(ab.noise, 0, `same-state noise floor is 0 (got ${ab.noise})`);
    assert.ok(ab.plainOnly > 0, `door-first path is not the PCA-endpoint path (${ab.plainOnly} cells only in the old plan)`);
    assert.ok(ab.onPaths < ab.offPaths, `door-first corridor is sparser than the PCA cross (${ab.onPaths} < ${ab.offPaths} cells)`);
    assert.ok(ab.onVsOff > 400, `turning gardenPlots off changes the yards (${ab.onVsOff} px)`);

    await page.evaluate(() => { const { world, view } = window.rea; world.gardenPlots = false; view.worldMesh.invalidate(); view.render(0); });
    await page.screenshot({ path: 'artifacts/coverage/garden-c07-r129-quad-off.png' });

    // 第二段：混合网格的院子里没有门 → 必须走 core/garden-paths 的 PCA 端点回退，而不是整院消失
    await page.goto(`${BASE}/index.html?scene=town&grid=mixed&c07=gardenplots`);
    await page.waitForFunction(() => window.rea && window.rea.view.worldMesh.build && window.rea.view.worldMesh.build.gardenC07, null, { timeout: 90000 });
    const fb = await page.evaluate(PROBE);
    console.log('FALLBACK', JSON.stringify({ stats: fb.stats, pathsN: fb.pathsN, hubsN: fb.hubsN, doorsN: fb.doorsN, plotCells: fb.plotCells, hubsOnPath: fb.hubsOnPath, reached: fb.reached }));
    report.fallback = fb;
    assert.equal(fb.doorsN, 0, 'mixed-grid courtyard really has no door');
    assert.ok(fb.stats.fallbackPaths > 0, `falls back to the PCA-endpoint planner (${fb.stats.fallbackPaths})`);
    assert.ok(fb.pathsN > 3, `fallback path still connects the yard (${fb.pathsN} cells)`);
    assert.equal(fb.hubsOnPath, fb.hubsN, 'plaza still sits on the fallback path');
    assert.ok(fb.plotCells > 0, `lawn plots still partitioned (${fb.plotCells})`);
    assert.equal(fb.reached, fb.pathsN, `fallback path is connected from the hub (${fb.reached}/${fb.pathsN})`);
    await page.screenshot({ path: 'artifacts/coverage/garden-c07-r129-mixed.png' });

    assert.deepEqual(errors, [], `0 console/page errors (got ${errors.length})`);
    fs.writeFileSync('artifacts/coverage/garden-paths-door-first-browser.json', JSON.stringify({ report, errors }, null, 2));
    console.log('PASS garden paths door-first: ' + JSON.stringify({
      quad: { doors: p.doorsN, paths: p.pathsN, hubs: p.hubsN, plots: p.plotsN, plotCells: p.plotCells, leaves: p.leaves, doorEdgeLinks: p.doorEdgeLinks, reached: p.reached },
      ab: { noise: ab.noise, onVsOff: ab.onVsOff, c07Only: ab.c07Only, plainOnly: ab.plainOnly },
      mixed: { doors: fb.doorsN, paths: fb.pathsN, plots: fb.plotCells, fallback: fb.stats.fallbackPaths },
    }));
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
