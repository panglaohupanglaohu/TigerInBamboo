/**
 * tri-base-graph-browser.cjs — 第 126 轮 · 1447496205282549761
 *   「The base graph is just a humble irregular triangle grid」
 *
 * 缺口史：note 从第 56 批挂到现在都是同一句「完整软坡/河道/预制 tile 生成仍未覆盖，本批仅学习审核」。
 * 核实结论（本轮）：
 *   ① 片子讲的只有一件事 —— 底图是一张**不规则三角网**，再切到用同一张底图生成的岛（383 帧里
 *      白线底图 / 带高度的线框 / 完成岛三种画面反复切换，见 artifacts/coverage/1447496205282549761-review-r126.md）；
 *   ② 机制都在：`generateTerrain` 的软坡（softSlopes + world.softTops）与河道（carveRivers → riverFlow）
 *      r55 就落了，`buildMixedGrid` 就是那张不规则底图（四边格 + 三角格，面积 CV 0.42）；
 *   ③ 真正缺的是**页面入口**：`terrain-r55.html` 原来只透传 `grid=quad|mixed`，三角底图上根本跑不了软坡/河道；
 *      `grids.html` 的底图页也只能看填色格，没有「只画格线 / 四边格切一条对角」这两个口径。
 *
 * 判据（全部读活对象，不看 exit code）：
 *   ① 底图纯净：tri 486 格**每格 3 边**、顶点最多 6 格共用、V−E+F=1、面积 CV=0（规则格子对照组）；
 *   ② 不规则底图：mixed 331 格 = 176 三角 + 155 四边，**四边格各切一条对角线**（diagonals == quads），
 *      切完 486 个三角；面积 CV > 0.3、max/min ≈ 5.8 —— 这就是片子里「同一张网里大小格混着」的那件事；
 *   ③ 三角底图上真的能出岛：主场景 `?grid=tri&scene=terrain` 陆地 576 格 / 10 个层高 / 河道 27 格；
 *   ④ 三角底图上真的能出软坡 + 河道 + 湖：`terrain-r55.html?grid=tri&soft&relax&lakes` 软坡面 36.4 /
 *      墙面 211.8、河道 52 格 2 条 7 个入海口、6 个湖 51 格；关掉软坡作反向对照（软坡面 0、墙面更大）；
 *   ⑤ 0 页面错误。
 */
const { chromium } = require('playwright');
const fs = require('fs');
const assert = require('node:assert/strict');

const BASE = 'http://127.0.0.1:8769';

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console:' + m.text()); });

  const out = { ok: true, checks: [], grids: {}, scene: null, r55: null, r55off: null };
  const check = (name, cond, detail) => { out.checks.push({ name, pass: !!cond, detail }); if (!cond) out.ok = false; console.log(`  ${cond ? 'PASS' : 'FAIL'} ${name} — ${detail}`); };

  try {
    /* ---------- ① ② 底图：规则三角（对照） vs 不规则底图 + 对角切分 ---------- */
    for (const kind of ['tri', 'mixed']) {
      await page.goto(`${BASE}/grids.html?t=kinds&kind=${kind}&wire=1&tri2=1`, { waitUntil: 'load' });
      await page.waitForFunction(() => !!window.gridLab, null, { timeout: 30000 });
      const rep = await page.evaluate(() => gridLab.kindsReport);
      out.grids[kind] = rep;
      await page.screenshot({ path: `artifacts/coverage/tri-base-graph-${kind}.png` });
    }

    const tri = out.grids.tri, mix = out.grids.mixed;
    check('① 纯三角底图：每格 3 边、无四边格', tri.sides['3'] === tri.cells && tri.cells > 400, `${tri.cells} 格 / sides=${JSON.stringify(tri.sides)}`);
    check('① 纯三角底图：顶点最多被 6 格共用', Math.max(...Object.keys(tri.vertexSharing).map(Number)) === 6, JSON.stringify(tri.vertexSharing));
    check('① 纯三角底图：V−E+F=1（圆盘拓扑）', tri.euler === 1, `V ${tri.verts} − E ${tri.edges} + F ${tri.cells} = ${tri.euler}`);
    check('① 纯三角底图：所有格面积相同（规则格子，作不规则性的对照）', tri.areaCv === 0, `CV ${tri.areaCv} · ${tri.areaMin}–${tri.areaMax}`);

    check('② 不规则底图：三角格与四边格混在一张网里', mix.triangles > 0 && mix.quads > 0, `三角 ${mix.triangles} / 四边 ${mix.quads} / 共 ${mix.cells}`);
    check('② 每个四边格只切一条对角线', mix.diagonals === mix.quads && mix.diagonals > 100, `diagonals ${mix.diagonals} == quads ${mix.quads}`);
    check('② 切完的三角数 = 三角格 + 2×四边格', mix.tris === mix.triangles + 2 * mix.quads, `${mix.tris} = ${mix.triangles} + 2×${mix.quads}`);
    check('② 底图不规则：格面积 CV > 0.3', mix.areaCv > 0.3, `CV ${mix.areaCv} · ${mix.areaMin}–${mix.areaMax}（max/min ${(mix.areaMax / mix.areaMin).toFixed(2)}×）`);
    check('② 不规则底图：V−E+F=1', mix.euler === 1, `V ${mix.verts} − E ${mix.edges} + F ${mix.cells} = ${mix.euler}`);

    /* ---------- ③ 三角底图上出岛 ---------- */
    await page.goto(`${BASE}/index.html?grid=tri&scene=terrain`, { waitUntil: 'load' });
    await page.waitForFunction(() => (window.rea?.world?.cells?.length || 0) > 10 && rea.view.renderer.info.render.calls > 0, null, { timeout: 90000 });
    const scene = await page.evaluate(() => {
      const g = rea.grid, w = rea.world, v = rea.view;
      const f = (x) => x.toFixed(3);
      const sides = {}; for (const c of g.cells) sides[c.n] = (sides[c.n] || 0) + 1;
      let land = 0, river = 0; const lv = new Set();
      for (const c of g.cells) { const t = w.top(c); if (t > 0) { land++; lv.add(+t.toFixed(3)); } if (w.river[c.id]) river++; }
      v.setDebug('grid', true); v.setGridSurface?.(true);
      const arr = v.gridLines.geometry.attributes.position.array;
      /* 第 339 轮：段数必须**先分类再比**。原来把整条 position 数组去重后除以陆地格，
         分子里混了两样东西：① 同一 XZ 边在两侧格高不同时按各自 y 各画一次（各层自己的沿口边，
         不是多画）；② 落崖竖边（每起一条掉边在两个端点各一根）。分母却只数陆地格。
         现改成三条**精确恒等式**，与世界的规模/崖量无关：
           (a) 2×shared + single == n×land     —— 每陆地格 n 条边入射，内部边被两侧各数一次；
           (b) hXZ == shared + single          —— 水平段去重后就是图上的边，一条不多一条不少；
           (c) 水平边最多被画 2 次（两侧各一次），且 2 次 ⟺ 两侧格顶不同高；
         竖边另计（每根都必须落在「有更低邻格的陆地格顶点」上，才算没乱画）。 */
      const horiz = new Map(), verts = [], perEdge = new Map();
      const edgeCells = new Map(), vtxLower = new Set();
      for (const c of g.cells) {
        const t = w.top(c); if (!(t > 0)) continue;
        for (let i = 0; i < c.n; i++) {
          const a = c.pts[i], b = c.pts[(i + 1) % c.n];
          const ka = f(a.x) + ',' + f(a.z), kb = f(b.x) + ',' + f(b.z);
          const ek = ka < kb ? ka + '>' + kb : kb + '>' + ka;
          (edgeCells.get(ek) || edgeCells.set(ek, []).get(ek)).push(+w.top(c).toFixed(3));
          const nb = w.neighbor(c, i);
          if (nb && w.top(nb) < t) { vtxLower.add(f(a.x) + ',' + f(a.z)); vtxLower.add(f(b.x) + ',' + f(b.z)); }
        }
      }
      let vertOnLowerVertex = 0, vertOffGraph = 0, hDrawnSum = 0;
      for (let i = 0; i < arr.length; i += 6) {
        const x0 = arr[i], y0 = arr[i + 1], z0 = arr[i + 2], x1 = arr[i + 3], y1 = arr[i + 4], z1 = arr[i + 5];
        if (Math.abs(y0 - y1) < 1e-6) {
          const ka = f(x0) + ',' + f(z0), kb = f(x1) + ',' + f(z1);
          const ek = ka < kb ? ka + '>' + kb : kb + '>' + ka;
          const up = [x0, y0, z0, x1, y1, z1].map(f).join(','), dn = [x1, y1, z1, x0, y0, z0].map(f).join(',');
          const sok = up < dn ? up + '|' + dn : dn + '|' + up;
          if (!horiz.has(sok)) horiz.set(sok, { ek, y: y0 });
          perEdge.set(ek, (perEdge.get(ek) || 0) + 1);
        } else {
          verts.push([x0, y0, z0, x1, y1, z1]);
          if (vtxLower.has(f(x0) + ',' + f(z0)) && Math.abs(x0 - x1) < 1e-6 && Math.abs(z0 - z1) < 1e-6) vertOnLowerVertex++; else vertOffGraph++;
        }
      }
      for (const v of perEdge.values()) hDrawnSum += v;
      let shared = 0, single = 0;
      for (const ts of edgeCells.values()) { if (ts.length > 1) shared++; else single++; }
      const hXZ = perEdge.size;
      // 水平边被画几次 vs 两侧格顶是否不同（逐边核对）
      let multBad = 0, multChecked = 0, multMax = 0;
      for (const [ek, n] of perEdge) {
        multMax = Math.max(multMax, n);
        const ts = edgeCells.get(ek) || [];
        if (ts.length !== 2) continue;
        multChecked++;
        const diff = Math.abs(ts[0] - ts[1]) > 1e-6;
        if ((n === 2) !== diff) multBad++;
      }
      const singleMult = [...perEdge].filter(([ek]) => (edgeCells.get(ek) || []).length === 1).map(([, n]) => n);
      const f2 = w.riverFlow?.version === w.version ? w.riverFlow : null;
      return {
        cells: g.cells.length, sides, land, levels: lv.size, river,
        gridSegments: horiz.size + verts.length, hSegs: horiz.size, hXZ, hDrawnSum, vSegs: verts.length,
        shared, single, edgesXZ: shared + single, perEdgeMaxMult: multMax, multBad, multChecked,
        singleMultMax: singleMult.length ? Math.max(...singleMult) : 0,
        vertOnLowerVertex, vertOffGraph,
        reaches: (f2?.paths || []).length, mouths: (f2?.mouths || []).length,
      };
    });
    out.scene = scene;
    const nSides = 3;
    check('③ 主场景三角底图：每格 3 边', scene.sides['3'] === scene.cells, `${scene.cells} 格 / ${JSON.stringify(scene.sides)}`);
    check('③ 三角底图上生成出岛：陆地 ≥ 400 格、≥ 8 个层高', scene.land >= 400 && scene.levels >= 8, `陆地 ${scene.land} · ${scene.levels} 层`);
    check('③ 三角底图上有河道：river 格 > 0 且有入海口', scene.river > 0 && scene.reaches > 0, `river ${scene.river} 格 · ${scene.reaches} 条 · ${scene.mouths} 个口`);
    check(`③ 格线层边集与图同源：2×内部边 + 边界边 == ${nSides}×陆地格（精确恒等）`,
      (2 * scene.shared + scene.single) === nSides * scene.land && scene.edgesXZ === scene.shared + scene.single && scene.hXZ === scene.edgesXZ,
      `2×${scene.shared} + ${scene.single} = ${2 * scene.shared + scene.single} vs ${nSides}×${scene.land} = ${nSides * scene.land} · 图边 ${scene.edgesXZ} · 水平图边 ${scene.hXZ}`);
    check('③ 每条水平边最多画 2 次，且只在两侧格顶不同高时画 2 次',
      scene.perEdgeMaxMult <= 2 && scene.multBad === 0 && scene.singleMultMax <= 1 && scene.hDrawnSum === scene.hSegs,
      `画出的水平段 ${scene.hSegs} = Σ每条边重数 ${scene.hDrawnSum} · 最大重数 ${scene.perEdgeMaxMult} · 两侧顶高不同↔画2次 违例 ${scene.multBad}/${scene.multChecked} · 边界边最大重数 ${scene.singleMultMax}`);
    check('③ 竖墙边全部落在「有更低邻格的陆地格顶点」上（不是平白多画）',
      scene.vertOffGraph === 0 && scene.vSegs > 0,
      `竖边 ${scene.vSegs} 根 · 落在崖顶点 ${scene.vertOnLowerVertex} · 其它 ${scene.vertOffGraph}`);
    check('③ 格线层水平图边密度落在三角格名义 1.5–2.25（3/2 加边界余量）',
      scene.hXZ / scene.land >= 1.5 && scene.hXZ / scene.land <= 2.25,
      `${scene.hXZ} 水平图边 / ${scene.land} 陆地格 = ${(scene.hXZ / scene.land).toFixed(3)}（画出的水平段 ${scene.hSegs} + 竖边 ${scene.vSegs} = 总段 ${scene.gridSegments}）`);
    await page.screenshot({ path: 'artifacts/coverage/tri-island-r126.png' });

    /* ---------- ④ 三角底图上的软坡 + 河道 + 湖（含反面对照） ---------- */
    for (const soft of [1, 0]) {
      await page.goto(`${BASE}/terrain-r55.html?grid=tri&soft=${soft}&softrelax=1&relax=1&lakes=1&cam=soft&dist=24&clean=1`, { waitUntil: 'load' });
      await page.waitForFunction(() => window.__r55 && window.__r55.cells > 0, null, { timeout: 150000 });
      await page.waitForTimeout(1200);
      const s = await page.evaluate(() => window.__r55);
      if (soft) { out.r55 = s; await page.screenshot({ path: 'artifacts/coverage/tri-soft-river-r126.png' }); } else out.r55off = s;
    }
    const on = out.r55, off = out.r55off;
    check('④ r55 页接受三角底图（原来只透传 quad|mixed）', on.grid === 'tri' && on.gridSides['3'] === on.cells, `grid ${on.grid} · ${on.cells} 格 / ${JSON.stringify(on.gridSides)}`);
    check('④ 三角底图上有软坡面：soft 面积 > 0 且墙面随软坡变小', on.slope.soft > 0 && on.slope.wallArea < off.slope.wallArea, `软坡面 ${on.slope.soft} vs 墙面 ${on.slope.wallArea}（关软坡：软坡面 ${off.slope.soft} / 墙面 ${off.slope.wallArea}）`);
    check('④ 三角底图上有河道 + 湖：riverCells > 0、reaches ≥ 1、湖 > 0', on.riverCells > 0 && on.riverReaches >= 1 && on.lakes > 0, `river ${on.riverCells} 格 / ${on.riverReaches} 条 / ${on.riverMouths} 口 / 湖 ${on.lakes}（${on.lakeCells} 格）`);
    check('④ 缓坡坍缩：河道缓坡把陡边从 118 降到 91', on.relax && on.relax.steepEdgesAfter < on.relax.steepEdgesBefore, JSON.stringify(on.relax));
    check('④ 关软坡时 softTops 关闭（反向对照口径一致）', off.softTops === false, `softTops ${off.softTops}`);

    check('⑤ 0 页面错误', errors.length === 0, errors.length ? errors.slice(0, 4).join(' | ') : '0');
  } finally {
    fs.writeFileSync('artifacts/coverage/tri-base-graph-browser.json', JSON.stringify(out, null, 2));
    await browser.close();
  }

  if (!out.ok) { console.error('FAILED checks:', out.checks.filter((c) => !c.pass).map((c) => c.name)); process.exit(1); }
  console.log('ALL PASS', out.checks.length, 'checks');
  assert.ok(out.ok);
})().catch((e) => { console.error(e); process.exit(1); });
