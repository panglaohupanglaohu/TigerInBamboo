// 1751932427272909032「I can now force specific modules to appear. To do this I first generate the specific bit of grid they need」
// 页面验收：prefab.html 的「整岛线框 + 青色足迹」（?island=1 · r295 补的页面入口）。
// 片内口径（f0138–0147 / f0372–0380）：整岛三角网线框（土黄 rgb≈212,215,88）+ 一小簇边涂青（≈105,191,177）
// + 灰绿平涂背景 rgb(100,140,113)、无面填充。断言：结构读数（边去重、足迹边数/外轮廓数）+ 像素读数 + ?cyan=0 A/B。
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const px = (p) => p.evaluate(() => {
  const cv = document.getElementById('c'), g = cv.getContext('2d');
  const d = g.getImageData(0, 0, cv.width, cv.height).data;
  let khaki = 0, cyan = 0, bg = 0, total = 0, ks = [0, 0, 0], cs = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], gg = d[i + 1], b = d[i + 2];
    total++;
    if (Math.abs(r - 100) < 6 && Math.abs(gg - 140) < 6 && Math.abs(b - 113) < 6) bg++;
    if (r > 170 && gg > 170 && b < 140) { khaki++; ks[0] += r; ks[1] += gg; ks[2] += b; }
    if (b > 140 && gg > 140 && r < 150 && b > r + 40) { cyan++; cs[0] += r; cs[1] += gg; cs[2] += b; }
  }
  const mean = (s, n) => (n ? s.map((v) => +(v / n).toFixed(1)) : [0, 0, 0]);
  return { total, khaki, cyan, bg, khakiMean: mean(ks, khaki), cyanMean: mean(cs, cyan), w: cv.width, h: cv.height };
});

const load = async (p, url) => {
  await p.goto(url);
  await p.waitForFunction(() => !!window.__prefab);
  return p.evaluate(() => window.__prefab);
};

(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  try {
    // ① 默认档没有这条入口（不改既有三面板版式）
    const s0 = await load(p, 'http://localhost:8769/prefab.html?splice=1');
    assert.equal(s0.island, null, 'default layout must not draw the island panel');

    // ② 整岛线框 + 青色足迹
    const s1 = await load(p, 'http://localhost:8769/prefab.html?island=1&splice=1');
    const is = s1.island;
    assert.equal(is.cyanOn, true);
    assert.equal(is.patchCells, 7, `patch cells ${is.patchCells} (CLIP = 4 方 + 3 三角)`);
    assert.equal(s1.removed > 0, true, 'splice must have removed cells');
    // 边去重：每个格每条边都报一次 → rawEdges = Σn，去重后应约为一半（岛边界边只被数一次）
    assert.ok(is.rawEdges > is.edges * 1.6, `rawEdges ${is.rawEdges} vs edges ${is.edges}`);
    // 足迹边数 > 外轮廓边数（说明内部共享边也算进足迹，不是只描一圈）
    assert.ok(is.cyanEdges > is.cyanBoundary, `cyan ${is.cyanEdges} boundary ${is.cyanBoundary}`);
    assert.ok(is.cyanBoundary >= 5, `boundary ${is.cyanBoundary}`);
    const p1 = await px(p);
    assert.equal(p1.w, 1260);
    assert.equal(p1.h, 700);
    assert.ok(p1.bg / p1.total > 0.9, `background coverage ${(p1.bg / p1.total).toFixed(3)}`);
    assert.ok(p1.khaki > 2000, `khaki px ${p1.khaki}`);
    assert.ok(p1.cyan > 200, `cyan px ${p1.cyan}`);
    // 与片内取色对齐（片内土黄 rgb(212,215,88)、青 ≈(105,191,177)、底 (100,140,113)）
    for (let i = 0; i < 3; i++) assert.ok(Math.abs(p1.khakiMean[i] - [212, 215, 88][i]) < 30, `khaki mean ${p1.khakiMean} vs clip 212,215,88`);
    await p.screenshot({ path: 'artifacts/coverage/prefab-island-r295.png' });

    // ③ A/B：?cyan=0 只画线框 —— 青像素归零、土黄像素补上等量、背景不变
    const s2 = await load(p, 'http://localhost:8769/prefab.html?island=1&splice=1&cyan=0');
    assert.equal(s2.island.cyanOn, false);
    assert.equal(s2.island.cyanEdges, 0, 'cyan off must report 0 cyan edges');
    assert.equal(s2.island.cyanCandidate, is.cyanEdges, 'candidate edges must not depend on the toggle');
    assert.equal(s2.island.patchCells, is.patchCells);
    const p2 = await px(p);
    assert.ok(p2.cyan < 20, `cyan px with ?cyan=0 should be ~0, got ${p2.cyan}`);
    assert.ok(p2.khaki > p1.khaki + is.cyanEdges * 10, `khaki ${p1.khaki} -> ${p2.khaki} (cyan strokes not folded back?)`);
    // 青线比土黄线粗（2.0/2.8 vs 1.5），关掉后覆盖的像素略少 → 背景只允许 0.2% 以内的漂移
    assert.ok(Math.abs(p2.bg - p1.bg) / p1.total < 0.002, `bg ${p1.bg} -> ${p2.bg}`);
    await p.screenshot({ path: 'artifacts/coverage/prefab-island-r295-cyan0.png' });

    // ④ dpr=3 局部：足迹只有 7 格，1280 宽里每格约 30px → 放大看「青边压着土黄线框、内部共享边也青」
    const hi = await b.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 3 });
    hi.on('pageerror', (e) => errors.push(e.message));
    await hi.goto('http://localhost:8769/prefab.html?island=1&splice=1');
    await hi.waitForFunction(() => window.__prefab?.island);
    const box = await hi.evaluate(() => {
      const cv = document.getElementById('c'), g = cv.getContext('2d'), rc = cv.getBoundingClientRect();
      const d = g.getImageData(0, 0, cv.width, cv.height).data;
      let mnx = 1e9, mny = 1e9, mxx = -1e9, mxy = -1e9;
      for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
        const i = (y * cv.width + x) * 4, r = d[i], gg = d[i + 1], b = d[i + 2];
        if (b > 140 && gg > 140 && r < 150 && b > r + 40) { mnx = Math.min(mnx, x); mxx = Math.max(mxx, x); mny = Math.min(mny, y); mxy = Math.max(mxy, y); }
      }
      // 画布像素 → 页面坐标（截图 clip 用的是页面坐标，少加这一步就会裁到左上角去）
      return { x: mnx + rc.left, y: mny + rc.top, width: mxx - mnx, height: mxy - mny };
    });
    assert.ok(box.width > 10 && box.height > 10, `cyan bbox ${JSON.stringify(box)}`);
    await hi.screenshot({ path: 'artifacts/coverage/prefab-island-r295-zoom.png', clip: { x: Math.max(0, box.x - 20), y: Math.max(0, box.y - 20), width: box.width + 40, height: box.height + 40 } });
    await hi.close();

    assert.deepEqual(errors, []);
    console.log('PASS prefab-island-wire', JSON.stringify({
      cells: is.cells, edges: [is.rawEdges, is.edges], patchCells: is.patchCells,
      cyan: [is.cyanEdges, is.cyanBoundary], px: { khaki: [p1.khaki, p2.khaki], cyan: [p1.cyan, p2.cyan], bg: p1.bg },
      khakiMean: p1.khakiMean, cyanMean: p1.cyanMean,
    }));
  } finally {
    await b.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
