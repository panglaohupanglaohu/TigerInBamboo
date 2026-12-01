/**
 * grid-kinds-hex-island-browser.cjs — 第 121 轮 · 1670790425232175108
 *   「I made my generator also output pure triangle/hex and square grids,
 *     to illustrate why I'm going for my mixed approach」
 *
 * 缺口史：note 连挂「独立六边地形/原模块仍缺」，r56 C08 已新建 src/core/grid-kinds-c08.js
 *   （PURE_GRIDS：共享 buildHexGrid / buildSquareGrid / buildMixedGrid mergeRate 0）+ app.js 一行挂钩
 *   `?grid=hex|square|tri`；但那批只出了 node 级测试（tests/grid-kinds-c08.mjs），**没有一支运行验收**，
 *   所以 learn/data.js 一直是 partial。本轮补的正是「从真实主场景页跑出来并量出来」。
 *
 * 判据（全部读活对象，不看 exit code）：
 *   ① 页面入口：主场景页 5 个网格按钮，`?grid=hex` 时「纯六边形」高亮；点「纯方格」换网格后**场景仍是地形**；
 *   ② 格型纯净：三种网格的每格边数分别恒为 6 / 4 / 3（无一例外）；
 *   ③ 晶格类型（几何判据，不看名字）：顶点被最多格共用的数量 = 3（六边）/ 4（方）/ 6（三角）——
 *      这是六边形铺砌与三角/方格铺砌的区别本身；V−E+F 都 = 1（圆盘拓扑）；
 *   ④ 六边岛真的被这条管线生成：陆地占比、台地层数、渲染提交数；
 *   ⑤ 格线层跟着晶格走：**边集与图同源** —— 2×内部边 + 边界边 == n×陆地格（精确恒等），
 *      水平段去重后 == 图上的边，每边最多画 2 次（两侧格顶不同高才画 2 次），竖墙边只落在崖顶点；
 *      水平密度落在 n/2–n/2+0.75（六边 3 / 方 2 / 三角 1.5 加边界余量）。
 *      第 339 轮改：原判据「唯一段数 ÷ 陆地格」把**竖墙边**和**逐层重复的沿口边**都算进分子，
 *      而分母只数陆地格 ⇒ 读数随世界的崖量漂（三角档 r126 2.80 → 现 3.286，其实段数 = 1323 水平 + 570 竖）。
 *   ⑥ 0 页面错误。
 */
const { chromium } = require('playwright');
const fs = require('fs');

const KINDS = [
  { kind: 'hex', label: '纯六边形', n: 6, perVertex: 3, segLow: 7.4, segHigh: 9.2 },
  { kind: 'square', label: '纯方格', n: 4, perVertex: 4, segLow: 3.7, segHigh: 4.5 },
  { kind: 'tri', label: '纯三角', n: 3, perVertex: 6, segLow: 2.5, segHigh: 3.1 },
];

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console:' + m.text()); });

  const out = { ok: true, checks: [], kinds: {} };
  const check = (n, c, d) => { out.checks.push({ name: n, pass: !!c, detail: d }); if (!c) out.ok = false; console.log(`  ${c ? 'PASS' : 'FAIL'} ${n} — ${d}`); };

  try {
    for (const k of KINDS) {
      await page.goto(`http://127.0.0.1:8769/index.html?grid=${k.kind}&scene=terrain`, { waitUntil: 'load' });
      await page.waitForFunction(() => (window.rea?.world?.cells?.length || 0) > 10 && window.rea.view.renderer.info.render.calls > 0, null, { timeout: 90000 });
      const m = await page.evaluate(() => {
        const g = rea.grid, w = rea.world, v = rea.view;
        // ③ 顶点/边关联直方图 → 晶格类型
        const byV = new Map(), byE = new Map();
        for (const c of g.cells) {
          for (const q of c.pts) byV.set(q.id, (byV.get(q.id) || 0) + 1);
          for (let i = 0; i < c.n; i++) {
            const a = c.pts[i].id, b = c.pts[(i + 1) % c.n].id;
            byE.set(a < b ? a + ':' + b : b + ':' + a, (byE.get(a < b ? a + ':' + b : b + ':' + a) || 0) + 1);
          }
        }
        const sides = {}; for (const c of g.cells) sides[c.n] = (sides[c.n] || 0) + 1;
        const levels = new Set(); let land = 0;
        for (const c of g.cells) { const t = w.top(c); if (t > 0) { land++; levels.add(+t.toFixed(3)); } }
        // 半边互反（六边铺砌的邻接契约与 quad/mixed 同一条）
        let reciprocalBad = 0, nbChecked = 0;
        for (const c of g.cells) c.edgeNeighbors.forEach((ni, ei) => {
          if (ni < 0) return; nbChecked++;
          const o = g.cells[ni], j = c.edgeTwins?.[ei] ?? o.edgeNeighbors.indexOf(c.id);
          if (o.edgeNeighbors[j] !== c.id) reciprocalBad++;
        });
        // ⑤ 格线层（第 339 轮：先分类再比 —— 分子混了「两侧格高不同各画一次」与落崖竖边）
        v.setDebug('grid', true);
        const st = v.setGridSurface ? v.setGridSurface(true) : null;
        const arr = v.gridLines.geometry.attributes.position.array;
        const f3 = (x) => x.toFixed(3);
        const perEdge = new Map(), cellByEdge = new Map(), vtxLower = new Set();
        for (const c of g.cells) {
          const t = w.top(c); if (!(t > 0)) continue;
          for (let i = 0; i < c.n; i++) {
            const a = c.pts[i], b = c.pts[(i + 1) % c.n];
            const ka = f3(a.x) + ',' + f3(a.z), kb = f3(b.x) + ',' + f3(b.z);
            const ek = ka < kb ? ka + '>' + kb : kb + '>' + ka;
            (cellByEdge.get(ek) || cellByEdge.set(ek, []).get(ek)).push(+w.top(c).toFixed(3));
            const nb = w.neighbor(c, i);
            if (nb && w.top(nb) < t) { vtxLower.add(f3(a.x) + ',' + f3(a.z)); vtxLower.add(f3(b.x) + ',' + f3(b.z)); }
          }
        }
        let hDrawn = 0, vSegs = 0, vertOff = 0, hDrawnSum = 0;
        const seenH = new Set();
        for (let i = 0; i < arr.length; i += 6) {
          const x0 = arr[i], y0 = arr[i + 1], z0 = arr[i + 2], x1 = arr[i + 3], y1 = arr[i + 4], z1 = arr[i + 5];
          if (Math.abs(y0 - y1) < 1e-6) {
            const ka = f3(x0) + ',' + f3(z0), kb = f3(x1) + ',' + f3(z1);
            const ek = ka < kb ? ka + '>' + kb : kb + '>' + ka;
            const up = [x0, y0, z0, x1, y1, z1].map(f3).join(','), dn = [x1, y1, z1, x0, y0, z0].map(f3).join(',');
            const sk = up < dn ? up + '|' + dn : dn + '|' + up;
            if (!seenH.has(sk)) { seenH.add(sk); hDrawn++; }
            perEdge.set(ek, (perEdge.get(ek) || 0) + 1);
          } else {
            vSegs++;
            if (!(vtxLower.has(f3(x0) + ',' + f3(z0)) && Math.abs(x0 - x1) < 1e-6 && Math.abs(z0 - z1) < 1e-6)) vertOff++;
          }
        }
        for (const v of perEdge.values()) hDrawnSum += v;
        let shared = 0, single = 0;
        for (const arr2 of cellByEdge.values()) { if (arr2.length > 1) shared++; else single++; }
        const hXZ = perEdge.size;
        let multBad = 0, multChecked = 0, multMax = 0;
        for (const [ek, n] of perEdge) {
          multMax = Math.max(multMax, n);
          const ts = cellByEdge.get(ek) || []; if (ts.length !== 2) continue;
          multChecked++;
          if ((n === 2) !== (Math.abs(ts[0] - ts[1]) > 1e-6)) multBad++;
        }
        const singleMax = Math.max(0, ...[...perEdge].filter(([ek]) => (cellByEdge.get(ek) || []).length === 1).map(([, n]) => n));
        const btns = [...document.querySelectorAll('.gridswitch button')].map((x) => ({ t: x.textContent, on: x.classList.contains('active') }));
        return {
          gridKind: rea.gridKind, cells: g.cells.length, sides,
          v: byV.size, e: byE.size, euler: byV.size - byE.size + g.cells.length,
          perVertex: Math.max(...byV.values()),
          vHist: Object.fromEntries([...new Set(byV.values())].sort((a, b) => a - b).map((n) => [n, [...byV.values()].filter((x) => x === n).length])),
          land, landRatio: +(land / g.cells.length).toFixed(4), terraces: levels.size, levels: [...levels].sort((a, b) => a - b),
          nbChecked, reciprocalBad, btns,
          calls: v.renderer.info.render.calls, tris: v.renderer.info.render.triangles,
          lineSegs: hDrawn + vSegs, hSegs: hDrawn, hXZ, hDrawnSum, vSegs, vertOff, shared, single,
          edgesXZ: shared + single, perEdgeMaxMult: multMax, multBad, multChecked, singleMax,
          segPerCell: st?.cells ? +((hDrawn + vSegs) / st.cells).toFixed(3) : null,
          hPerCell: st?.cells ? +(hXZ / st.cells).toFixed(3) : null,
          url: location.search,
        };
      });
      out.kinds[k.kind] = m;
      console.log(`  [${k.kind}] ` + JSON.stringify({ cells: m.cells, sides: m.sides, land: m.land, terraces: m.terraces, perVertex: m.perVertex, euler: m.euler, segPerCell: m.segPerCell, tris: m.tris }));

      check(`①[${k.kind}] 页面按 ?grid=${k.kind} 选中「${k.label}」且是地形场景`,
        m.gridKind === k.kind && m.btns.length === 5 && m.btns.find((b) => b.on)?.t === k.label && /scene=terrain/.test(m.url),
        `gridKind=${m.gridKind} 高亮=${m.btns.find((b) => b.on)?.t} 按钮=${m.btns.map((b) => b.t).join('/')}`);
      check(`②[${k.kind}] 每格恒为 ${k.n} 边（纯净格型）`,
        Object.keys(m.sides).length === 1 && Number(Object.keys(m.sides)[0]) === k.n,
        JSON.stringify(m.sides));
      check(`③[${k.kind}] 顶点最多被 ${k.perVertex} 格共用 + V−E+F=1（晶格类型与圆盘拓扑）`,
        m.perVertex === k.perVertex && m.euler === 1 && m.reciprocalBad === 0,
        `perVertex=${m.perVertex} V=${m.v} E=${m.e} F=${m.cells} euler=${m.euler} 互反违例=${m.reciprocalBad}/${m.nbChecked}`);
      check(`④[${k.kind}] 同一套地形管线真的生成出岛（陆地占比 / 台地层数 / 渲染提交）`,
        m.landRatio > 0.15 && m.landRatio < 0.95 && m.terraces >= 3 && m.calls > 0 && m.tris > 1000,
        `陆地 ${m.land}/${m.cells}=${m.landRatio} 台地 ${m.terraces} 层 ${JSON.stringify(m.levels)} calls=${m.calls} tris=${m.tris}`);
      check(`⑤[${k.kind}] 格线层边集与图同源：2×内部边 + 边界边 == ${k.n}×陆地格（精确恒等）`,
        (2 * m.shared + m.single) === k.n * m.land && m.edgesXZ === m.shared + m.single && m.hXZ === m.edgesXZ,
        `2×${m.shared} + ${m.single} = ${2 * m.shared + m.single} vs ${k.n}×${m.land} = ${k.n * m.land} · 图边 ${m.edgesXZ} · 水平图边 ${m.hXZ}`);
      check(`⑤[${k.kind}] 每条水平边最多画 2 次，且只在两侧格顶不同高时画 2 次`,
        m.perEdgeMaxMult <= 2 && m.multBad === 0 && m.singleMax <= 1 && m.hDrawnSum === m.hSegs,
        `画出的水平段 ${m.hSegs} = Σ每条边重数 ${m.hDrawnSum} · 最大重数 ${m.perEdgeMaxMult} · 违例 ${m.multBad}/${m.multChecked} · 边界最大重数 ${m.singleMax}`);
      check(`⑤[${k.kind}] 竖墙边全部落在崖顶点 + 水平图边密度落在 ${k.n / 2}–${k.n / 2 + 0.75}（${k.n}/2 加边界余量）`,
        m.vertOff === 0 && m.vSegs > 0 && m.hXZ / m.land >= k.n / 2 && m.hXZ / m.land <= k.n / 2 + 0.75,
        `竖边 ${m.vSegs} 根（其它 ${m.vertOff}）· 水平图边 ${m.hXZ} / 陆地 ${m.land} = ${(m.hXZ / m.land).toFixed(3)} · 总段 ${m.lineSegs} = ${m.hSegs}+${m.vSegs}`);

      await page.screenshot({ path: `artifacts/coverage/grid-kinds-${k.kind}-island.png` });
    }

    // ① 页面内换网格：hex → 点「纯方格」→ 换网格后场景仍是地形
    await page.goto('http://127.0.0.1:8769/index.html?grid=hex&scene=terrain', { waitUntil: 'load' });
    await page.waitForFunction(() => (window.rea?.world?.cells?.length || 0) > 10, null, { timeout: 90000 });
    await page.getByRole('button', { name: '纯方格', exact: true }).click();
    await page.waitForURL(/grid=square/, { timeout: 60000 });
    await page.waitForFunction(() => (window.rea?.world?.cells?.length || 0) > 10, null, { timeout: 120000 });
    const after = await page.evaluate(() => ({ url: location.search, kind: rea.gridKind, sides: rea.grid.cells.reduce((m, c) => (m[c.n] = (m[c.n] || 0) + 1, m), {}) }));
    check('① 页面内「纯六边形 → 纯方格」换网格后场景不丢',
      after.kind === 'square' && /grid=square/.test(after.url) && /scene=terrain/.test(after.url) && Object.keys(after.sides).join() === '4',
      `url=${after.url} kind=${after.kind} sides=${JSON.stringify(after.sides)}`);

    check('⑥ 0 页面/控制台错误', errors.length === 0, errors.slice(0, 3).join(' | ') || 'none');
  } catch (e) {
    check('运行', false, e.message);
  } finally {
    await browser.close();
  }
  fs.writeFileSync('artifacts/coverage/grid-kinds-hex-island.json', JSON.stringify({ ok: out.ok, checks: out.checks, kinds: out.kinds }, null, 2));
  console.log(out.ok ? 'grid-kinds-hex-island ALL PASS' : 'grid-kinds-hex-island FAILED');
  process.exit(out.ok ? 0 : 1);
})();
