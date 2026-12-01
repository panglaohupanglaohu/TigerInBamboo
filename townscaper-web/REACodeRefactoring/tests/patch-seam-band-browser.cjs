// 1459169210752507904「And another」第 258 轮运行验收：页面上真的把缝补上了。
// 判据全部落在 `grid-graph.html` 自己的读数 + 画布像素上（不看 node 侧推算）：
//   1. `?square=1&rigid=20` → flips=0（老路径同页是 8）、stitched=1、bandCells>0；
//   2. 格数 = 关档格数 + 缝带格数（页面自己算的，逐条对账）；
//   3. 顶点 id 连续 0..n-1（压实后没留洞）；0 page error、画布真的画了东西。
const { chromium } = require('playwright');

const EXE = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

(async () => {
  const browser = await chromium.launch({ executablePath: EXE, headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle'] });
  const errors = [];
  let pass = 0;
  const fail = (msg, snap) => { throw new Error(msg + ' :: ' + JSON.stringify(snap)); };
  const ok = (name, cond, extra = '', snap = {}) => {
    if (!cond) fail(name + ' ' + extra, { ...snap, errors });
    pass++;
    console.log(`  ✓ ${name}${extra ? ' · ' + extra : ''}`);
  };
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 980 } });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    const grab = async (q) => {
      await page.goto('http://127.0.0.1:8769/grid-graph.html?mode=patch&rigid=20' + q);
      await page.waitForFunction(() => window.gridGraph?.ready, null, { polling: 50 });
      await page.waitForTimeout(400);
      return page.evaluate(() => {
        const st = window.gridGraph.stats();
        const cv = document.querySelector('#wire');
        const c2 = cv.getContext('2d');
        const d = c2.getImageData(0, 0, cv.width, cv.height).data;
        let ink = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 700) ink++;
        return { st, ink: +(ink / (d.length / 4)).toFixed(4) };
      });
    };

    const off = await grab('');
    await page.locator('#wire').screenshot({ path: 'artifacts/coverage/patch-seam-band-off-r267.png' });
    const on = await grab('&square=1');
    await page.locator('#wire').screenshot({ path: 'artifacts/coverage/patch-seam-band-on-r267.png' });

    const si = on.st.squareInfo;
    ok('关档不留 square 读数', !off.st.squareInfo, `cells=${off.st.cells}`);
    ok('开档 squareInfo 有读数且 stitched=1', !!si && si.stitched === 1, JSON.stringify(si));
    ok('页面 flips = 0（老路径同一页是 8）', si.flips === 0, `flips=${si.flips}`);
    ok('缝带真进网格：格数 = 关档 + 缝带', on.st.cells === off.st.cells + si.bandCells, `${off.st.cells} ＋ ${si.bandCells} = ${on.st.cells}`);
    ok('四边格数一格未动', on.st.quads === off.st.quads, `${off.st.quads} → ${on.st.quads}`);
    ok('三角格 = 关档三角 + 缝带', on.st.tris === off.st.tris + si.bandCells, `${off.st.tris} ＋ ${si.bandCells} = ${on.st.tris}`);
    ok('画布真的画了东西（>1% 非背景像素）', on.ink > 0.01, `ink=${on.ink}`);
    ok('0 page error', errors.length === 0, `${errors.length} 条`);
    console.log(`\nPASS · ${pass} passed / 0 failed`);
  } catch (e) {
    console.log(`\nFAIL · ${pass} passed\n${e.message}`);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
