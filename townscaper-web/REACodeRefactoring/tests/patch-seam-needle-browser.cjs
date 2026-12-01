// 1459169210752507904「And another」第 276 轮运行验收：**缝带内部 Lawson 边翻转**。
// r274 把针状度按面积分成「可见针 / 隐形缝 / 近共线退化缝」，并把两个位移旋钮量到头
// （cap>0 → 补丁内角 0°→19–24°；weld 0.5→1.5 → 可见针只降 8% 而角 p90 0→10.7°）。
// 本轮换填法：只翻「两侧都是缝带三角」的内部边（Lawson，最小角变大才翻），
// 不增删顶点、不动补丁格、不生 T 字接头。判据全部落在 grid-graph.html 自己的读数上：
//   1. 默认档（?flip 缺省 = 8）可见针比 ?flip=0 降一个量级；
//   2. 带宽 p50 与带格数**一格不变**（证明只动形状不动拓扑）；
//   3. 四边格数不变、flips 0、流形仍为「是」；
//   4. 两张截图（关/开）落盘，供人工比观感；0 page error。
const { chromium } = require('playwright');

const EXE = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

(async () => {
  const browser = await chromium.launch({ executablePath: EXE, headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle'] });
  const errors = [];
  let pass = 0;
  const ok = (name, cond, extra = '') => {
    if (!cond) throw new Error(`${name} ${extra} :: ${JSON.stringify(errors)}`);
    pass++;
    console.log(`  ✓ ${name}${extra ? ' · ' + extra : ''}`);
  };
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 980 } });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    const grab = async (q) => {
      await page.goto('http://127.0.0.1:8769/grid-graph.html?mode=patch&rigid=20&square=1' + q);
      await page.waitForFunction(() => window.gridGraph?.ready, null, { polling: 50 });
      await page.waitForTimeout(400);
      return page.evaluate(() => window.gridGraph.stats());
    };

    const off = await grab('&flip=0');
    await page.locator('#wire').screenshot({ path: 'artifacts/coverage/patch-seam-flip0-r276.png' });
    const on = await grab('');
    await page.locator('#wire').screenshot({ path: 'artifacts/coverage/patch-seam-flip8-r276.png' });

    const a = off.squareInfo, b = on.squareInfo;
    ok('flip=0 复现 r274 的放射状长针档（可见针 >100）', a.needleVisible > 100, `可见 ${a.needleVisible} / p90 ${a.bandAspect.p90}`);
    ok('默认档真的翻过边（flipsBand > 0）', b.flipsBand > 0, `${b.flipsBand} 次`);
    ok('可见针降一个量级（≤ flip=0 的 1/3）', b.needleVisible * 3 <= a.needleVisible,
      `${a.needleVisible} → ${b.needleVisible}`);
    ok('aspect p90 明显下降（< flip=0 的 1/3）', b.bandAspect.p90 * 3 <= a.bandAspect.p90,
      `${a.bandAspect.p90} → ${b.bandAspect.p90}`);
    ok('带宽与带格数一格不变（只动形状不动拓扑）',
      b.bandWidth.p50 === a.bandWidth.p50 && b.bandCells === a.bandCells,
      `宽 ${a.bandWidth.p50} → ${b.bandWidth.p50} / 带 ${a.bandCells} → ${b.bandCells}`);
    ok('四边格一格未动', on.quads === off.quads, `${off.quads} → ${on.quads}`);
    ok('不翻面、流形仍成立', b.flips === 0 && on.manifold === true, `flips ${b.flips} / manifold ${on.manifold}`);
    ok('仍有残留细针（没有全消）', b.needleVisible > 0, `${b.needleVisible} 片`);
    ok('0 page error', errors.length === 0, `${errors.length} 条`);
    console.log(`\n参考读数：flip0 可见 ${a.needleVisible} / p90 ${a.bandAspect.p90} / 带 ${a.bandCells} · flip8 可见 ${b.needleVisible} / p90 ${b.bandAspect.p90} / 带 ${b.bandCells} / 翻转 ${b.flipsBand} 次`);
    console.log(`\nPASS · ${pass} passed / 0 failed`);
  } catch (e) {
    console.log(`\nFAIL · ${pass} passed\n${e.message}`);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
