// r280 · 1010979395719319552 第 6 档 gear（金冠圈）运行验收：
// 六档 gear 各画一张卡（同种子、只钉 gear），要求 6 张像素互异、金冠圈那张确有金色像素，
// 并落一张对照图 artifacts/coverage/portrait-gear-r280.png。
const { chromium } = require('playwright'), fs = require('fs'), assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  try {
    await p.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, options) {
        return original.call(this, kind, kind === '2d' ? { ...options, willReadFrequently: true } : options);
      };
    });
    await p.goto('http://127.0.0.1:8769/ui.html');
    await p.waitForFunction(() => window.uiLab);
    const out = await p.evaluate(async () => {
      const mod = await import('/src/ui/game-portrait-c01.js');
      const gears = mod.GAME_SLOTS.find((s) => s.key === 'gear').variants;
      const S = 176, c = document.createElement('canvas');
      c.width = S * gears.length; c.height = S; c.id = 'cgear';
      document.body.appendChild(c);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#4a4a4a'; ctx.fillRect(0, 0, c.width, c.height);
      const hash = (a) => { let h = 2166136261; for (const x of a) h = Math.imul(h ^ x, 16777619); return h >>> 0; };
      const res = [];
      gears.forEach((g, i) => {
        mod.drawGamePortrait(ctx, 4242, { x: i * S, y: 0, w: S, h: S }, { pin: { gear: g, bg: 'pink' } });
        const d = ctx.getImageData(i * S, 0, S, S).data;
        // 金色：r 高、g 中高、b 明显低
        let gold = 0;
        for (let k = 0; k < d.length; k += 4) if (d[k] > 150 && d[k + 1] > 120 && d[k + 2] < 140 && d[k] - d[k + 2] > 55) gold++;
        res.push({ gear: g, hash: hash(d), gold });
      });
      return { gears, res, png: c.toDataURL('image/png') };
    });
    const hashes = out.res.map((r) => r.hash);
    assert.equal(new Set(hashes).size, out.gears.length, '六档 gear 像素互异：' + JSON.stringify(out.res));
    const circ = out.res.find((r) => r.gear === 'circlet');
    const none = out.res.find((r) => r.gear === 'none');
    assert.ok(circ.gold > 50 && circ.gold > none.gold * 5, `金冠圈金色像素应显著多于无装备（circlet ${circ.gold} vs none ${none.gold}）`);
    assert.deepEqual(errors, []);
    await p.locator('#cgear').screenshot({ path: 'artifacts/coverage/portrait-gear-r280.png' })
      .catch(() => {});
    // 页面面板会盖住画布，证据图直接落画布像素（2× 渲染，无 overlay）
    fs.writeFileSync('artifacts/coverage/portrait-gear-r280.png', Buffer.from(out.png.split(',')[1], 'base64'));
    fs.writeFileSync('artifacts/coverage/portrait-gear-r280.json', JSON.stringify({ gears: out.gears, res: out.res }, null, 2));
    console.log('PASS portrait gear 六档', JSON.stringify(out.res));
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
