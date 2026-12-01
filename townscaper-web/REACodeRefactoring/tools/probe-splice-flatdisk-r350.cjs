// r350 探针：当前世界（软顶关）里「同层平顶区」到底能有多大 —— 决定实验页要自造平顶还是换硬顶 scene。
// 对每个陆地格 c 量 rFree(c) = min{ dist(c, o) : o 与 c 不同层（或水/实心遮挡） }，即「以 c 为心能画出的最大同层圆」。
// 再报告 top 候选与其连通块格数。用法：node tools/probe-splice-flatdisk-r350.cjs [grid] [seed]
const { chromium } = require('/Users/panglaohu/Downloads/TigerInBamboo/REA-agent/node_modules/playwright-core');
const BASE = 'http://localhost:8769';
const grid = process.argv[2] || 'mixed';
const seed = +(process.argv[3] || 7);

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  await page.goto(`${BASE}/index.html?scene=terrain&grid=${grid}&seed=${seed}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.rea?.view?.worldMesh, null, { timeout: 45000 }).catch(() => {});
  await page.waitForTimeout(2000);
  const out = await page.evaluate(() => {
    const r = window.rea, w = r.world, v = r.view;
    const shape = v.worldMesh.shape, L = v.levelHeight;
    w.softTops = false;   // 与 splice-c09.html 做法一致：本页要整数层平顶
    const at = (p, s) => (shape ? shape.at(p, s) : [p.x, p.z]);
    // 格心用「同层环角均值」= prepareFootprintSplices 的 xz（不是 c.cx/c.cz）
    const cen = (c, g) => {
      let x = 0, z = 0;
      for (const p of c.pts) { const q = at(p, g); x += q[0]; z += q[1]; }
      return [x / c.n, z / c.n];
    };
    const land = [];
    for (const c of w.cells) { const g = w.ground(c); if (!g) continue; land.push({ c, g, xz: cen(c, g) }); }
    const blockOf = (o) => w.isSolid(o, w.ground(o) + 1) || w.river?.[o.id] ? true : false;
    // 同层、顶面裸露、非河 ⇒ 可作为平顶邻格
    const usable = (o, g) => o && w.ground(o) === g && !w.isSolid(o, g + 1) && !w.river?.[o.id];
    const top = [];
    for (const a of land) {
      const g = a.g;
      if (blockOf(a.c)) continue;
      let best = Infinity;
      for (const b of land) {
        if (b.c.id === a.c.id) continue;
        if (b.g === g) continue;          // 同层不算障碍
        const d = Math.hypot(b.xz[0] - a.xz[0], b.xz[1] - a.xz[1]);
        if (d < best) best = d;
      }
      // 水/空格的格心按 0 层估
      for (const c of w.cells) {
        if (w.ground(c)) continue;
        const q = [c.cx, c.cz];
        const d = Math.hypot(q[0] - a.xz[0], q[1] - a.xz[1]);
        if (d < best) best = d;
      }
      top.push({ id: a.c.id, g, xz: a.xz.map((x) => +x.toFixed(3)), rFree: +best.toFixed(3) });
    }
    top.sort((p, q) => q.rFree - p.rFree);
    // 对 top5 量「同层连通块格数」（按共享角点 id）
    const compSize = (startId, g) => {
      const seen = new Set([startId]); const st = [startId];
      while (st.length) {
        const c = w.cells[st.pop()];
        for (const n of c.edgeNeighbors) { if (n < 0 || seen.has(n)) continue; if (!usable(w.cells[n], g)) continue; seen.add(n); st.push(n); }
      }
      return seen.size;
    };
    const report = top.slice(0, 6).map((t) => ({ ...t, comp: compSize(t.id, t.g) }));
    return {
      grid: w.gridKind || w.kind || '?', cells: w.cells.length, levelHeight: +L.toFixed(3),
      softTops: !!w.softTops, needR: 3.97, best: report,
      histogram: { g2: w.cells.filter((c) => w.ground(c) === 2).length, g3: w.cells.filter((c) => w.ground(c) === 3).length, g4: w.cells.filter((c) => w.ground(c) === 4).length, g5: w.cells.filter((c) => w.ground(c) === 5).length },
    };
  });
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})();
