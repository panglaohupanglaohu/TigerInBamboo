// 1151770831619534848「the black and the white grid are *dual* to each other」
// 页面验收：grids.html?t=infinite 的白线口径（?white=1）与黑网（对偶）开关。
// 断言三件事：① 默认无黑网（faces 0）；② 打开后 faces>0 且画布变暗（黑网真的画了）；③ 白线口径下亮线像素显著增加。
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const stats = (p) => p.evaluate(() => {
  const cv = document.getElementById('c'), g = cv.getContext('2d');
  const d = g.getImageData(0, 0, cv.width, cv.height).data;
  let dark = 0, bright = 0, total = 0;
  for (let i = 0; i < d.length; i += 4 * 5) {
    const r = d[i], gg = d[i + 1], b = d[i + 2];
    total++;
    if (r < 40 && gg < 46 && b < 52) dark++;
    if (r > 214 && gg > 220 && b > 212) bright++;
  }
  return { total, dark, bright };
});

(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  try {
    await p.goto('http://localhost:8769/grids.html?t=infinite');
    await p.waitForFunction(() => window.gridLab?.infiniteDual);

    // ① 默认：无黑网、按块上色
    const d0 = await p.evaluate(() => window.gridLab.infiniteDual);
    assert.equal(d0.dual, false);
    assert.equal(d0.faces, 0, 'default should not draw dual');
    assert.equal(d0.quads, 3946, `quads ${d0.quads}`);
    const s0 = await stats(p);

    // ② 打开黑网：面数 > 0，画布暗像素上升
    await p.getByRole('button', { name: '黑网（对偶）', exact: true }).click();
    const d1 = await p.evaluate(() => window.gridLab.infiniteDual);
    assert.equal(d1.dual, true);
    assert.ok(d1.faces > 50, `dual faces ${d1.faces}`);
    const s1 = await stats(p);
    assert.ok(s1.dark > s0.dark * 1.15, `dark ${s0.dark} -> ${s1.dark} (dual not drawn?)`);

    // ③ 白线口径：亮线像素上升（片内是深底白线，不是按块上色）
    await p.getByRole('button', { name: '白线（片内口径）', exact: true }).click();
    const d2 = await p.evaluate(() => window.gridLab.infiniteDual);
    assert.equal(d2.white, true);
    const s2 = await stats(p);
    assert.ok(s2.bright > s1.bright * 1.5, `bright ${s1.bright} -> ${s2.bright} (white strokes not drawn?)`);

    // ④ 对偶面数在两种模式下都稳定（只取决于主网格拓扑）
    await p.getByRole('button', { name: '只按簇', exact: true }).click();
    const d3 = await p.evaluate(() => window.gridLab.infiniteDual);
    assert.equal(d3.faces, d1.faces, 'dual faces must not depend on relax mode');

    await p.screenshot({ path: 'artifacts/coverage/infinite-dual-r294.png' });

    // ⑤ 高分辨率局部：格子在 1280×900 里只有 8px，双网看不出对偶 → 用 dpr=3 渲染后裁一小块，
    //    让每个主格约 24 设备像素，黑线跨过白边这件事才看得见（同几何，只是更多像素）
    const hi = await b.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 3 });
    hi.on('pageerror', (e) => errors.push(e.message));
    await hi.goto('http://localhost:8769/grids.html?t=infinite&white=1&dual=1');
    await hi.waitForFunction(() => window.gridLab?.infiniteDual?.dual === true);
    await hi.screenshot({ path: 'artifacts/coverage/infinite-dual-r294-zoom.png', clip: { x: 520, y: 300, width: 240, height: 160 } });
    await hi.close();

    assert.deepEqual(errors, []);
    console.log('PASS infinite-dual-page', JSON.stringify({ faces: d1.faces, quads: d1.quads, dark: [s0.dark, s1.dark, s2.dark], bright: [s0.bright, s1.bright, s2.bright] }));
  } finally {
    await b.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
