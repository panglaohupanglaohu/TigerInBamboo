// r414: 1078792665980915714 的两条显示档 —— ① 「终态整带绿毯」（f0569 起上图几乎全部候选边+节点同时点亮，
// 不是 used 子图）；② 「双带对照」（上=本轮、下=上一轮完成态，f0000–f0592 全程保留下图）。
// 判据读像素：两个带各自都要有足量绿色，且绿毯面积必须显著大于 step 3 的 used 子图。
const { chromium } = require('playwright'), fs = require('fs'), assert = require('node:assert/strict');
const GREEN = ([r, g, b]) => g > 140 && g > r + 25 && g > b + 10;
(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const greenCount = () => page.evaluate(() => {
    const cv = document.getElementById('c'), g = cv.getContext('2d'), W = cv.width, H = cv.height;
    const d = g.getImageData(0, 0, W, H).data, band = { top: 0, bottom: 0, all: 0 }, centroid = { top: 0, bottom: 0 };
    const isGreen = (r, gg, b) => gg > 140 && gg > r + 25 && gg > b + 10;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (!isGreen(d[i], d[i + 1], d[i + 2])) continue;
      band.all++; if (y < H / 2) { band.top++; centroid.top += y; } else { band.bottom++; centroid.bottom += y; }
    }
    if (band.top) centroid.top /= band.top; if (band.bottom) centroid.bottom /= band.bottom;
    return { band, centroid, W, H };
  });
  try {
    await page.goto('http://localhost:8769/campaign.html?dual=1', { waitUntil: 'load' });
    await page.waitForFunction(() => typeof window.campaign === 'function' && window.campaign().dualPrevious);
    const base = await page.evaluate(() => campaign());
    assert.equal(base.dual, true, '?dual=1 应开双带');
    assert(base.dualPrevious && base.dualPrevious.tri > 50, '上一轮完成态必须真的有图');
    assert.notEqual(base.dualPrevious.seed, 4, '下图是 seed-1，不是同一条');
    // step 6：绿毯
    await page.click('[data-s="6"]');
    const carpet = await page.evaluate(() => campaign());
    assert.equal(carpet.carpet.lane, 'current');
    assert.equal(carpet.carpet.triEdges, carpet.tri, '绿毯画的是全部候选边（tri），不是 used 子图');
    assert.equal(carpet.carpet.nodeRings, carpet.nodes * 2, '每个节点两圈');
    assert(carpet.carpet.used < carpet.nodes, 'used 子图必须小于全部节点（否则这条判据没有区分力）');
    assert(carpet.carpet.mainEdges > 0, '主路要压在绿毯上');
    const dual = await greenCount();
    assert(dual.band.top > 4000 && dual.band.bottom > 4000, `两带都要有绿网 ${JSON.stringify(dual.band)}`);
    assert(dual.centroid.top < dual.H * 0.42 && dual.centroid.bottom > dual.H * 0.58, `两带纵向分离 ${JSON.stringify(dual.centroid)}`);
    await page.screenshot({ path: 'artifacts/coverage/campaign-dual-r414.png' });
    // 单画布 + 同色同态负对照：?carpet=used 只把 used 子图染绿，绿毯面积必须显著更大
    await page.uncheck('#dual');
    await page.click('[data-s="6"]');
    const single = await greenCount();
    assert.equal((await page.evaluate(() => campaign())).dual, false);
    assert(single.band.bottom < dual.band.bottom * 0.6, `单画布不应再有下半带：${single.band.bottom}`);
    await page.goto('http://localhost:8769/campaign.html?carpet=used', { waitUntil: 'load' });
    await page.waitForFunction(() => typeof window.campaign === 'function');
    await page.click('[data-s="6"]');
    const subset = await greenCount();
    assert.equal((await page.evaluate(() => campaign())).carpet.subsetMode, true);
    assert(single.band.all > subset.band.all * 2.5, `绿毯必须显著大于 used 子图：subset ${subset.band.all} → carpet ${single.band.all}`);
    await page.screenshot({ path: 'artifacts/coverage/campaign-carpet-r414.png' });
    assert.equal(errors.length, 0, errors.join('\n'));
    fs.writeFileSync('artifacts/coverage/campaign-dual-r414.json', JSON.stringify({ dual, subset: subset.band, single: single.band, carpet, dualPrevious: base.dualPrevious }, null, 2));
    console.log('PASS campaign dual band + terminal green carpet', { dual: dual.band, subset: subset.band.all, single: single.band.all, tri: carpet.tri, used: carpet.used, prevTri: base.dualPrevious.tri });
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
