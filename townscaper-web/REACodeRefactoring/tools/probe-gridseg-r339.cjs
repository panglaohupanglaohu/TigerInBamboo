/**
 * probe-gridseg-r339.cjs — 第 339 轮 · next[0] 量具诊断
 * 目的：把 gridLines 的段按形态分类（水平 / 竖直 / 斜），核实「1893 段 / 576 陆地格 = 3.286」
 * 到底是「格线层多画」还是「分子把竖边也数进去了 + 分母只数陆地格」。
 * 只读，不改页面状态之外的任何东西。
 */
const { chromium } = require('playwright');
const fs = require('fs');

const BASE = 'http://127.0.0.1:8769';
const URL = process.argv[2] || `${BASE}/index.html?grid=tri&scene=terrain`;

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  try {
    await page.goto(URL, { waitUntil: 'load' });
    await page.waitForFunction(() => (window.rea?.world?.cells?.length || 0) > 10, null, { timeout: 120000 });
    const rep = await page.evaluate(() => {
      const g = rea.grid, w = rea.world, v = rea.view;
      const L = v.levelHeight || 1;
      const sides = {}; for (const c of g.cells) sides[c.n] = (sides[c.n] || 0) + 1;
      let land = 0; const lv = new Map();
      for (const c of g.cells) { const t = w.top(c); if (t > 0) { land++; lv.set(+t.toFixed(3), (lv.get(+t.toFixed(3)) || 0) + 1); } }
      v.setDebug('grid', true); v.setGridSurface?.(true);
      const arr = v.gridLines.geometry.attributes.position.array;
      const nseg = arr.length / 6;
      const horiz = new Set(), vert = new Set(), slant = new Set();
      let hRaw = 0, vRaw = 0, sRaw = 0;
      const f = (x) => x.toFixed(3);
      for (let i = 0; i < arr.length; i += 6) {
        const x0 = arr[i], y0 = arr[i + 1], z0 = arr[i + 2], x1 = arr[i + 3], y1 = arr[i + 4], z1 = arr[i + 5];
        const a = [f(x0), f(y0), f(z0)].join(','), b = [f(x1), f(y1), f(z1)].join(',');
        const k = a < b ? a + '|' + b : b + '|' + a;
        if (Math.abs(y0 - y1) < 1e-6) { hRaw++; horiz.add(a + '|' + b); }
        else if (Math.abs(x0 - x1) < 1e-6 && Math.abs(z0 - z1) < 1e-6) { vRaw++; vert.add(a + '|' + b); }
        else { sRaw++; slant.add(k); }
      }
      // 水平段按 (x,z) 忽略 y 的唯一边数（真·图上边的数量）
      const edgeXZ = new Set();
      for (const key of horiz) {
        const [a, b] = key.split('|');
        const pa = a.split(','), pb = b.split(',');
        const ka = f(+pa[0]) + ',' + f(+pa[2]), kb = f(+pb[0]) + ',' + f(+pb[2]);
        edgeXZ.add(ka < kb ? ka + '>' + kb : kb + '>' + ka);
      }
      // 同一条 XZ 边被不同 y 层重复画的次数分布
      const perEdge = new Map();
      for (const key of horiz) {
        const [a, b] = key.split('|');
        const pa = a.split(','), pb = b.split(',');
        const ka = f(+pa[0]) + ',' + f(+pa[2]), kb = f(+pb[0]) + ',' + f(+pb[2]);
        const ek = ka < kb ? ka + '>' + kb : kb + '>' + ka;
        perEdge.set(ek, (perEdge.get(ek) || 0) + 1);
      }
      const hist = {};
      for (const n of perEdge.values()) hist[n] = (hist[n] || 0) + 1;
      // 真实图上的边：内部边（两陆地格共用）+ 边界边
      let dropEdges = 0, bndEdges = 0;
      const edgeCells = new Map();
      for (const c of g.cells) {
        const t = w.top(c); if (!(t > 0)) continue;
        for (let i = 0; i < c.n; i++) {
          const a = c.pts[i], b = c.pts[(i + 1) % c.n];
          const ka = f(a.x) + ',' + f(a.z), kb = f(b.x) + ',' + f(b.z);
          const ek = ka < kb ? ka + '>' + kb : kb + '>' + ka;
          edgeCells.set(ek, (edgeCells.get(ek) || 0) + 1);
        }
      }
      for (const [ek, n] of edgeCells) { if (n > 1) bndEdges++; else dropEdges++; }
      return {
        cells: g.cells.length, sides, land, levels: lv.size, levelHist: Object.fromEntries([...lv].sort((a, b) => a[0] - b[0])),
        L, nseg, hRaw, vRaw, sRaw, hUniq: horiz.size, vUniq: vert.size, sUniq: slant.size,
        hUniqXZ: edgeXZ.size, perEdgeHist: hist,
        incidences: 3 * land, graphEdges: 3 * land - (3 * land - (bndEdges + dropEdges)) / 1 || null,
        edgeCellShare: { shared: bndEdges, single: dropEdges, total: edgeCells.size },
        ratioAll: +(nseg / land).toFixed(3), ratioH: +(edgeXZ.size / land).toFixed(3),
        gridStats: v.gridStats ? { regular: v.gridStats.regular, rims: !!v.gridStats.rims } : null,
        gridSurface: v.gridSurface, gridDrape: v.gridDrape,
      };
    });
    const out = { url: URL, errs, rep };
    const tag = (URL.match(/grid=(\w+)/) || [, 'x'])[1];
    fs.writeFileSync(`artifacts/coverage/gridseg-probe-r339-${tag}.json`, JSON.stringify(out, null, 2));
    console.log(JSON.stringify(out, null, 2));
  } finally {
    await page.close().catch(() => {});
    await browser.close().catch(() => {});
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
