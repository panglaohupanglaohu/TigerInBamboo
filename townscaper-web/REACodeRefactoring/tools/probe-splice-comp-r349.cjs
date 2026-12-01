// r349 探针：prepareFootprintSplices 的收集集为什么「不闭合」。
// 复刻 src/build/splice-polygon-c09.js:189-197 的收集逻辑（同层 g、非实心、非河、半径 R=max|p-c|+3），
// 然后量三件事：① 收集到几格；② 按共享角点 id 分几个连通块；③ 边界环有几个（singleLoop 只接受 1 个）。
// 用法：node tools/probe-splice-comp-r349.cjs [grid] [pick] [rot]
const { chromium } = require('/Users/panglaohu/Downloads/TigerInBamboo/REA-agent/node_modules/playwright-core');
const BASE = 'http://localhost:8769';
const grid = process.argv[2] || 'mixed';
const pick = +(process.argv[3] || 0);
const rot = +(process.argv[4] || 0.35);

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1000, height: 760 } });
  await page.goto(`${BASE}/splice-c09.html?grid=${grid}&clean=1&mode=wire&step=6&dist=3.2&pitch=.75&soft=0&pick=${pick}&rot=${rot}`);
  await page.waitForFunction(() => window.__c09splice || window.__c09ctr, null, { timeout: 45000 }).catch(() => {});
  await page.waitForTimeout(2500);
  const out = await page.evaluate(() => {
    const r = document.getElementById('scene').contentWindow.rea;
    const w = r.world, v = r.view, shape = v.worldMesh.shape;
    const at = (p, s) => (shape ? shape.at(p, s) : [p.x, p.z]);
    const ctr = window.__c09ctr && window.__c09ctr.ctr;
    if (!ctr) return { error: 'no __c09ctr' };
    const [cx, cz] = ctr;
    const g = window.__c09ctr.g;
    // 占地半径（与页面 SHAPE 一致，1.6×1.1 ⇒ 半对角 0.97）
    const R = 0.97 + 3;
    const cells = [];
    for (const c of w.cells) {
      if (w.ground(c) !== g || w.isSolid(c, g + 1) || w.river?.[c.id] || w.splicedHouses?.has(c.id)) continue;
      if (Math.hypot(c.cx - cx, c.cz - cz) > R) continue;
      cells.push(c);
    }
    // 共享角点 id 连通块
    const byV = new Map();
    for (const c of cells) for (const p of c.pts) { if (!byV.has(p.id)) byV.set(p.id, []); byV.get(p.id).push(c.id); }
    const parent = new Map(cells.map((c) => [c.id, c.id]));
    const find = (x) => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
    for (const [, ids] of byV) for (let i = 1; i < ids.length; i++) { const a = find(ids[0]), b = find(ids[i]); if (a !== b) parent.set(a, b); }
    const comps = new Map();
    for (const c of cells) { const k = find(c.id); if (!comps.has(k)) comps.set(k, 0); comps.set(k, comps.get(k) + 1); }
    // 边界边：同层相邻格共享的边去掉，剩下的就是外边界
    const edgeKey = (a, b) => (a < b ? a + ',' + b : b + ',' + a);
    const cnt = new Map();
    for (const c of cells) for (let i = 0; i < c.n; i++) { const k = edgeKey(c.pts[i].id, c.pts[(i + 1) % c.n].id); cnt.set(k, (cnt.get(k) || 0) + 1); }
    const boundary = [...cnt].filter(([, n]) => n === 1).map(([k]) => k);
    // 边界图里有几个环（每个连通块各算）
    const adj = new Map();
    for (const k of boundary) { const [a, b] = k.split(','); if (!adj.has(a)) adj.set(a, []); if (!adj.has(b)) adj.set(b, []); adj.get(a).push(b); adj.get(b).push(a); }
    const seen = new Set(); let loops = 0;
    for (const n of adj.keys()) {
      if (seen.has(n)) continue;
      loops++; const st = [n]; seen.add(n);
      while (st.length) { const x = st.pop(); for (const y of adj.get(x) || []) if (!seen.has(y)) { seen.add(y); st.push(y); } }
    }
    const big = [...comps.values()].sort((a, b) => b - a);
    return {
      grid: window.__c09splice?.grid, pick: window.__c09splice?.cell, g, ctr: ctr.map((x) => +x.toFixed(3)), R: +R.toFixed(3),
      collected: cells.length, components: comps.size, compSizes: big.slice(0, 8), boundaryEdges: boundary.length, boundaryLoops: loops,
      pageErrors: window.__c09splice?.errors ?? null, pageOk: window.__c09splice?.ok ?? null,
    };
  });
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})().catch((e) => { console.error('PROBE FAIL', e.message); process.exit(1); });
