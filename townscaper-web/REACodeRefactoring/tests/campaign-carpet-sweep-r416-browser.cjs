// r416: 逐条整边点亮在真页面上必须看得见，而且**不是** r415 的窗口档换配色：
//   · `?sweep=1` 时页面报 sweep.litCount，帧序严格增、末帧 == triEdges；
//   · 像素：绿毯随帧增、白候选网格随帧减，中帧落在两端之间；
//   · 负对照：`?sweep=0`（默认）必须仍走 r415 窗口档（sweep.on=false 且 residueEdges>0），否则开关是假的。
const { chromium } = require('playwright'), fs = require('fs'), assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const probe = () => page.evaluate(() => {
    const cv = document.getElementById('c'), g = cv.getContext('2d'), W = cv.width, H = cv.height;
    const d = g.getImageData(0, 0, W, H).data;
    let white = 0, green = 0, wl = 0, wr = 0, gl = 0, gr = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, r = d[i], gg = d[i + 1], b = d[i + 2];
      if (gg > 140 && gg > r + 25 && gg > b + 10) { green++; if (x < W / 2) gl++; else gr++; }
      if (r > 190 && Math.abs(r - gg) < 14 && Math.abs(gg - b) < 18) { white++; if (x < W / 2) wl++; else wr++; }
    }
    // 本页地图横放（世界 x → 屏幕 x）：片内右端先亮 ⇒ 绿毯在右半、白边在左半。按左右半计数，比质心稳。
    return { white, green, wl, wr, gl, gr };
  });
  const load = async (q) => {
    await page.goto(`http://localhost:8769/campaign.html?${q}`, { waitUntil: 'load' });
    await page.waitForFunction(() => typeof window.campaign === 'function');
    await page.click('[data-s="6"]');
    return page.evaluate(() => campaign());
  };
  try {
    const a = await load('sweep=1&carpetFrame=0'), pa = await probe();
    assert.equal(a.carpet.sweep.on, true, '?sweep=1 必须进逐边档');
    assert(a.carpet.sweep.litCount > 0 && a.carpet.sweep.litCount < a.carpet.triEdges, `第 0 帧的 litCount 应在 (0,total)：${a.carpet.sweep.litCount}/${a.carpet.triEdges}`);
    assert.equal(a.carpet.sweep.litCount + a.carpet.sweep.unlitCount, a.carpet.triEdges, '整边划分必须闭合');
    assert(pa.green > 800, `第 0 帧绿毯必须已在（右半先亮）：${pa.green}`);
    assert(pa.white > 80, `第 0 帧必须还有没亮的白边：${pa.white}`);
    // 方向/整边的判据留在 node 侧（front 单调、lit∪unlit 闭合）；像素侧只认「白在退、绿在长」这两件可见的事。
    assert(pa.white > pa.green, `第 0 帧必须是「多数边还白」：白 ${pa.white} vs 绿 ${pa.green}`);
    await page.screenshot({ path: 'artifacts/coverage/campaign-carpet-sweep-r416-f0.png' });

    const b = await load('sweep=1&carpetFrame=4'), pb = await probe();
    assert(b.carpet.sweep.litCount > a.carpet.sweep.litCount && b.carpet.sweep.litCount < b.carpet.triEdges, `中帧 litCount 应居中：${a.carpet.sweep.litCount} / ${b.carpet.sweep.litCount} / ${b.carpet.triEdges}`);
    assert(b.carpet.sweep.litNodes > a.carpet.sweep.litNodes, `节点环应跟着边一起点亮：${a.carpet.sweep.litNodes} → ${b.carpet.sweep.litNodes}`);
    assert(b.carpet.sweep.boundaryX < a.carpet.sweep.boundaryX, `前沿必须左移：${a.carpet.sweep.boundaryX} → ${b.carpet.sweep.boundaryX}`);
    assert(pb.green > pa.green, `绿毯必须随帧增：${pa.green} → ${pb.green}`);
    assert(pb.white < pa.white, `白边必须随帧减：${pa.white} → ${pb.white}`);
    await page.screenshot({ path: 'artifacts/coverage/campaign-carpet-sweep-r416-f4.png' });

    const c = await load('sweep=1&carpetFrame=8'), pc = await probe();
    assert.equal(c.carpet.sweep.litCount, c.carpet.triEdges, '末帧必须全亮');
    assert.equal(c.carpet.sweep.unlitCount, 0);
    assert.equal(c.carpet.sweep.done, true);
    assert(pc.white < pa.white * 0.25, `末帧白边必须基本消失：${pa.white} → ${pc.white}`);
    assert(pc.green >= pa.green, `末帧绿毯不许比首帧少：${pa.green} → ${pc.green}`);
    await page.screenshot({ path: 'artifacts/coverage/campaign-carpet-sweep-r416-f8.png' });

    // 负对照：默认档必须仍是 r415 的窗口档（不同态，才证明开关真的换了实现）
    const d = await load('carpetFrame=0');
    assert.equal(d.carpet.sweep.on, false, '默认档不许进逐边档');
    assert(d.carpet.residueEdges > 0, `默认档必须仍走 r415 窗口档（残留 > 0）：${d.carpet.residueEdges}`);

    assert.equal(errors.length, 0, errors.join('\n'));
    fs.writeFileSync('artifacts/coverage/campaign-carpet-sweep-r416.json', JSON.stringify({ f0: { ...a.carpet, px: pa }, f4: { ...b.carpet, px: pb }, f8: { ...c.carpet, px: pc }, default415: { sweep: d.carpet.sweep, residueEdges: d.carpet.residueEdges } }, null, 2));
    console.log('PASS carpet per-edge sweep: ' + JSON.stringify({ f0: [a.carpet.sweep.litCount, pa.green, pa.white], f4: [b.carpet.sweep.litCount, pb.green, pb.white], f8: [c.carpet.sweep.litCount, pc.green, pc.white], tri: c.carpet.triEdges, defaultResidue: d.carpet.residueEdges, litNodes: [a.carpet.sweep.litNodes, b.carpet.sweep.litNodes, c.carpet.sweep.litNodes] }));
  } finally { await browser.close(); }
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
