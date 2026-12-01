// 1671840905957978113 的运行验收（第 106 轮）：崖面墙裙残留 + 檐下缺口联动。
// 判据来自页面内部计数 + 真画布像素（#7a705f 的墙裙带必须真的画出来）。
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1500, height: 1400 } });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto('http://127.0.0.1:8769/terrain-stages.html');
    await page.waitForFunction(() => window.terrainStages?.ready, null, { polling: 50 });
    await page.waitForTimeout(400);

    const sk = await page.evaluate(() => window.terrainStages.skirt());
    const burial = await page.evaluate(() => window.terrainStages.burial());
    const snap = { sk, burial, errors };
    const fail = (m) => { throw new Error(m + ' :: ' + JSON.stringify(snap)); };

    // 1. 规则层：真的算出了墙裙面，且与檐下缺口一一对应
    if (!(sk.faces > 0)) fail('崖面上必须算出墙裙面');
    if (sk.bands !== sk.faces) fail('bands 必须等于 faces');
    if (sk.notches !== sk.bands) fail('墙裙面与檐下缺口必须一一对应（联动）');
    if (!sk.linked) fail('存在配不到缺口配对的墙裙面');
    if (!(sk.buriedCells >= 1)) fail('台账里必须有被埋过的格子');
    if (sk.depth <= 0 || sk.inset <= 0) fail('墙裙深度/内缩必须为正');
    if (!(sk.setback > sk.inset)) fail('檐口必须比墙裙挑得更深');

    // 2. 绘制层：画出来的面数必须等于规则算出的面数
    if (!sk.painted) fail('画布没留下 painted 计数');
    if (sk.painted.skirtFaces !== sk.bands) fail('画出的墙裙面数不等于算出的面数');
    if (sk.painted.eaveNotches !== sk.notches) fail('画出的缺口数不等于算出的缺口数');
    if (!(sk.painted.roofs >= 1)) fail('必须还有露头的屋顶');

    // 3. 像素层：墙裙带（#7a705f = 122,112,95）必须真的出现在画布上
    const pix = await page.evaluate(() => {
      const c = document.querySelector('#bury');
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let skirt = 0, skirtRows = new Set(), shadow = 0;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        if (Math.abs(r - 122) < 12 && Math.abs(g - 112) < 12 && Math.abs(b - 95) < 12) {
          skirt++; skirtRows.add(Math.floor((i / 4 / c.width) / 4));
        }
        // 檐下暗带：墙侧色 (232,196,106) 压 24% 黑 → ~(177,149,81)
        if (Math.abs(r - 177) < 9 && Math.abs(g - 149) < 9 && Math.abs(b - 81) < 9) shadow++;
      }
      return { skirt, shadow, rows: skirtRows.size, total: d.length / 4 };
    });
    snap.pix = pix;
    if (!(pix.skirt > 150)) fail('画布上墙裙色像素太少，等于没画：' + JSON.stringify(pix));
    if (!(pix.rows >= 3)) fail('墙裙必须出现在多条水平带里（几面崖壁都有）：' + JSON.stringify(pix));
    if (!(pix.shadow > 80)) fail('檐下缺口必须画出来（岩石被压暗）：' + JSON.stringify(pix));

    // 4. 掩埋本身不能因此退化
    if (!(burial.peeking >= 1)) fail('只露屋顶的柱子消失了：' + JSON.stringify(burial));
    if (!(burial.swallowedLevels >= 1)) fail('被吞的层数没了');

    /* 5. r397 · A/B 关档 + 同状态重复读（口径 252/253/255）：
     * 原来这一支只有绝对下界（skirt>150 / rows>=3 / shadow>80），证不了「这些像素来自墙裙层」——
     * 关掉墙裙层后仍有 13 个墙裙色像素、4 行（岩石/屋顶混色落进容差），所以 rows>=3 单靠下界是**不区分**的。
     * 关档由页面 `?skirt=0` 提供（只停画，规则层 faces/bands/notches 不动）。全部界都取自实测（先量再设界）。 */
    const measurePix = () => page.evaluate(() => {
      const c = document.querySelector('#bury');
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let skirt = 0, shadow = 0; const rows = new Set();
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        if (Math.abs(r - 122) < 12 && Math.abs(g - 112) < 12 && Math.abs(b - 95) < 12) {
          skirt++; rows.add(Math.floor((i / 4 / c.width) / 4));
        }
        if (Math.abs(r - 177) < 9 && Math.abs(g - 149) < 9 && Math.abs(b - 81) < 9) shadow++;
      }
      const s = window.terrainStages.skirt();
      return { skirt, shadow, rows: rows.size, useSkirt: s.useSkirt, faces: s.faces, bands: s.bands, notches: s.notches, painted: s.painted };
    });
    const noise = await measurePix();
    snap.noise = noise;
    if (!(noise.skirt === pix.skirt && noise.shadow === pix.shadow && noise.rows === pix.rows)) {
      fail('同 URL 重读不稳定（噪声非 0，A/B 不可比）：' + JSON.stringify({ pix, noise }));
    }

    await page.goto('http://127.0.0.1:8769/terrain-stages.html?skirt=0');
    await page.waitForFunction(() => window.terrainStages?.ready, null, { polling: 50 });
    await page.waitForTimeout(400);
    const off = await measurePix();
    snap.off = off;
    await page.locator('#bury').screenshot({ path: 'artifacts/coverage/terrain-burial-skirt-off-r397.png' });
    if (off.useSkirt !== false) fail('?skirt=0 没被页面接受：' + JSON.stringify(off));
    if (off.skirt * 5 >= pix.skirt) fail('关档后墙裙色像素没有掉下来（像素不是来自墙裙层）：' + JSON.stringify({ on: pix.skirt, off: off.skirt }));
    if (off.shadow * 5 >= pix.shadow) fail('关档后檐下暗带没有掉下来：' + JSON.stringify({ on: pix.shadow, off: off.shadow }));
    if (!(off.rows < pix.rows)) fail('关档后仍占同样多的水平带（rows 判据不区分）：' + JSON.stringify({ on: pix.rows, off: off.rows }));
    // 规则层不因关档改变；绘制层如实归零（painted 是「画了几个」，不是「算了几个」）
    if (!(off.faces === sk.faces && off.bands === sk.bands && off.notches === sk.notches)) {
      fail('关档不该改规则层：' + JSON.stringify({ on: { f: sk.faces, b: sk.bands, n: sk.notches }, off }));
    }
    if (off.painted.skirtFaces !== 0 || off.painted.eaveNotches !== 0) {
      fail('关档时「画了几个面」必须为 0（painted 计的是绘制数）：' + JSON.stringify(off.painted));
    }
    if (sk.painted.eaveNotches !== sk.notches) fail('开档时绘制缺口数应等于规则缺口数：' + JSON.stringify(sk.painted));

    await page.goto('http://127.0.0.1:8769/terrain-stages.html');
    await page.waitForFunction(() => window.terrainStages?.ready, null, { polling: 50 });
    await page.waitForTimeout(400);
    const back = await measurePix();
    snap.back = back;
    if (!(back.skirt === pix.skirt && back.rows === pix.rows)) {
      fail('开→关→开 没回位：' + JSON.stringify({ on: pix.skirt, back: back.skirt }));
    }

    await page.locator('#bury').screenshot({ path: 'artifacts/coverage/terrain-burial-skirt-r106.png' });
    await page.screenshot({ path: 'artifacts/coverage/terrain-burial-skirt-page-r106.png', fullPage: true });
    if (errors.length) fail('控制台有错误：' + errors.join(' | '));

    console.log('terrain-burial-skirt-browser PASS · 墙裙面 ' + sk.bands
      + ' · 檐下缺口 ' + sk.notches + ' · 画布墙裙像素 ' + pix.skirt
      + ' · 墙裙带行数 ' + pix.rows + ' · 檐影像素 ' + pix.shadow
      + ' · A/B 关档 skirt ' + pix.skirt + '→' + off.skirt + '（' + (pix.skirt / Math.max(1, off.skirt)).toFixed(1) + '×）'
      + ' shadow ' + pix.shadow + '→' + off.shadow + ' rows ' + pix.rows + '→' + off.rows
      + ' · 噪声 ' + (noise.skirt - pix.skirt) + ' · 回位 ' + (back.skirt - pix.skirt));
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
