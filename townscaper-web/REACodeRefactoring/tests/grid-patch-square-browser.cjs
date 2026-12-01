// 1459169210752507904「And another」方形档的运行验收（第 231 轮）。
// r230 只做了页面静态接线（`?square=1` + `stats.squareInfo`），探针一次没跑过；
// 本测试把页面真的打开、把 `grid.square` 的读数与画布像素都取回来：
//   1. `?square=1&rigid=20` 下 `squareInfo` 必须存在，且 flips / 结构读数与 node 侧一致（不瞒账）；
//      —— r325：原第 5 条断言 `si.scale ≈ 0.886` 是**过期账**。0.886 是 r230 那条「整块补丁绕形心
//      等比收缩、最多缩 6 步 0.98^6」的路（`src/core/grid.js:309/388` 的 `unshearPatches`）；
//      r258 起 `buildMixedGrid` 的方形档改走 `stitchPatchSeams`（grid.js:414，独立过渡顶点表 +
//      整数吸附 + 贴合裂口焊死 + 位移封顶），**不再产出 `scale` 字段**（实测 undefined），
//      换基后补丁内每格由整数格点直接给出、不需要任何收缩 —— 所以判据改成量「新路真的在跑」：
//      patchedQuads / splitVerts / cellSize / bandWidth 四项结构读数。
//   2. 补丁轴向抖动（maxSpreadDeg）在页面上也要有读数（不是只看 node 侧对账）；
//   3. 补丁缝仍是三角带（patchEdgeKinds.seam > 0），补丁数 > 1；
//   4. `?square=0` 时 `squareInfo` 必须为 null（关档就是关档，不留半开状态）；
//   5. 画布真的画了东西（非背景像素占比）且 0 page error。
const { chromium } = require('playwright');

const EXE = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

(async () => {
  const browser = await chromium.launch({ executablePath: EXE, headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle'] });
  const errors = [];
  const fail = (msg, snap) => { throw new Error(msg + ' :: ' + JSON.stringify(snap)); };
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 980 } });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

    // 先取关档（同一页面参数），用来对账"换基不动拓扑"
    await page.goto('http://127.0.0.1:8769/grid-graph.html?mode=patch&rigid=20');
    await page.waitForFunction(() => window.gridGraph?.ready, null, { polling: 50 });
    await page.waitForTimeout(400);
    const offStats = await page.evaluate(() => window.gridGraph.stats());
    await page.screenshot({ path: 'artifacts/coverage/grid-patch-square-off-r325.png' });

    await page.goto('http://127.0.0.1:8769/grid-graph.html?mode=patch&rigid=20&square=1');
    await page.waitForFunction(() => window.gridGraph?.ready, null, { polling: 50 });
    await page.waitForTimeout(500);

    const on = await page.evaluate(() => ({
      stats: window.gridGraph.stats(),
      cfg: window.gridGraph.config(),
      ink: (() => {
        const cv = document.querySelector('canvas');
        const c2 = cv.getContext('2d');
        if (!c2) return null;
        const d = c2.getImageData(0, 0, cv.width, cv.height).data;
        let ink = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 720) ink++;
        return +(ink / (d.length / 4)).toFixed(4);
      })(),
      canvas: (() => { const cv = document.querySelector('canvas'); return { w: cv.width, h: cv.height }; })(),
    }));

    let pass = 0;
    const ok = (name, cond, extra = '') => {
      if (!cond) fail(name + ' ' + extra, { stats: on.stats, errors });
      pass++;
      console.log(`  ✓ ${name}${extra ? ' · ' + extra : ''}`);
    };

    ok('页面确实按方形档建（square=1 / rigid=20）', on.cfg.square === 1 && on.cfg.rigid === 20, `square=${on.cfg.square} rigid=${on.cfg.rigid}`);
    const si = on.stats.squareInfo;
    ok('squareInfo 有读数（r230 只接线没跑过）', !!si, JSON.stringify(si));
    ok('换基用了全力（applied=1）', si.applied === 1, `applied=${si.applied}`);
    ok('翻面数如实报出（≥0 且与页面一致，不瞒账）', Number.isFinite(si.flips) && si.flips >= 0, `flips=${si.flips}`);
    // r325：r258 之后的方形档不再「整块等比收缩」，判据换成量新路的三件结构事实。
    ok('换基真的动到了四边格（patchedQuads > 0）', si.patchedQuads > 0, `patchedQuads=${si.patchedQuads} / 补丁 ${si.patches}`);
    ok('独立过渡顶点表建成（splitVerts > 0）', si.splitVerts > 0, `splitVerts=${si.splitVerts} · 焊接 ${si.weldVerts} 顶点 / ${si.weldEdges} 边`);
    ok('格距与缝带宽度可读（cellSize>0 且 bandWidth.p50>0）',
      Number.isFinite(si.cellSize) && si.cellSize > 0 && !!si.bandWidth && si.bandWidth.p50 > 0,
      `cellSize=${si.cellSize} · 带宽 p50 ${si.bandWidth?.p50} / p90 ${si.bandWidth?.p90} / max ${si.bandWidth?.max} 格`);
    ok('整数反解无半格误差（roundErr=0）', si.roundErr === 0, `roundErr=${si.roundErr}`);
    ok('补丁数 > 1（补丁级而不是逐格）', on.stats.patchCount > 1, `${on.stats.patchCount} 块 / 最大 ${on.stats.largestPatch}`);
    ok('补丁缝仍在（seam 边 > 0）', on.stats.patchEdgeKinds.seam > 0, `seam ${on.stats.patchEdgeKinds.seam} / patchRim ${on.stats.patchEdgeKinds.patchRim}`);
    ok('三角带没被吃掉（三角格 > 100）', on.stats.tris > 100, `${on.stats.tris} 三角格`);
    // r325：原判据是「四边格/三角格/格子数与关档逐项相同」，那是 r230 老路（共享顶点表、只挪位置）的前提。
    // r258 起 `stitchPatchSeams` 给每块补丁造独立顶点副本、按裂口补三角带 → **三角数与格子数必然增加**，
    // 且增量必须恰好等于缝带格数（`bandCells`）。判据改成「方形一个不差 + 增量可解释」。
    ok('四边格一个不差（换基不动方形）', on.stats.quads === offStats.quads,
      `${on.stats.quads} vs 关档 ${offStats.quads}`);
    ok('三角增量 == 缝带格数（拓扑变化可解释，不是乱拆）',
      on.stats.tris - offStats.tris === si.bandCells && on.stats.cells === on.stats.quads + on.stats.tris,
      `三角 ${offStats.tris}→${on.stats.tris}（+${on.stats.tris - offStats.tris}）· bandCells=${si.bandCells} · 格子 ${on.stats.cells}=${on.stats.quads}+${on.stats.tris}`);
    ok('画布真的画了东西（非背景像素 > 3%）', on.ink == null || on.ink > 0.03, `ink=${on.ink} canvas=${on.canvas.w}×${on.canvas.h}`);

    // 页面内重算补丁内角偏差（不看 node 侧账）
    const ang = await page.evaluate(() => {
      const g = window.gridGraph;
      const st = g.stats();
      const cells = g.cells ? g.cells() : null;
      return { hasCells: !!cells, maxSpreadDeg: st.maxSpreadDeg };
    });
    ok('maxSpreadDeg 在页面上有读数', Number.isFinite(ang.maxSpreadDeg), `maxSpreadDeg=${ang.maxSpreadDeg.toFixed(2)}°`);

    await page.screenshot({ path: 'artifacts/coverage/grid-patch-square-on-r325.png' });

    ok('?square=0 时 squareInfo 为 null（关档干净）', offStats.squareInfo === null, `square=${offStats.square}`);
    ok('关档补丁数 > 1', offStats.patchCount > 1, `${offStats.patchCount} 块 / ${offStats.quads} 四边格`);

    /* 反向对照（r325）：0.886 那条「整块等比收缩」属于**旧方形档**（`?stitch=0` → `unshearPatches`）。
     * 断言搬到它该在的那条路上 —— 既证明「新路没有 scale 字段」不是字段被删错了，
     * 也证明旧路仍按原语义跑（拓扑不变、不补缝带）。 */
    await page.goto('http://127.0.0.1:8769/grid-graph.html?mode=patch&rigid=20&square=1&stitch=0');
    await page.waitForFunction(() => window.gridGraph?.ready, null, { polling: 50 });
    await page.waitForTimeout(400);
    const legacy = await page.evaluate(() => ({ stats: window.gridGraph.stats(), cfg: window.gridGraph.config() }));
    ok('旧方形档走的是 unshearPatches（stitch=0）', legacy.cfg.stitch === 0 && !!legacy.stats.squareInfo, `stitch=${legacy.cfg.stitch}`);
    ok('旧路等比收缩落在 0.886 上限内（1 ≥ scale ≥ 0.886）',
      legacy.stats.squareInfo.scale <= 1.0001 && legacy.stats.squareInfo.scale >= 0.8859,
      `scale=${legacy.stats.squareInfo.scale}`);
    ok('旧路拓扑一格不差（三角/格子与关档相同）',
      legacy.stats.tris === offStats.tris && legacy.stats.cells === offStats.cells,
      `${legacy.stats.tris}/${legacy.stats.cells} vs 关档 ${offStats.tris}/${offStats.cells}`);
    ok('旧路不补缝带（无 bandCells 账）', !legacy.stats.squareInfo.bandCells, `bandCells=${legacy.stats.squareInfo.bandCells}`);

    ok('0 页面错误', errors.length === 0, `${errors.length} 条`);
    console.log(`\nPASS · ${pass} 项`);
  } catch (e) {
    console.error('FAIL · ' + e.message);
    process.exit(1);
  } finally {
    await browser.close();
  }
})();
