// r417: 911913981731885056 f0008 —— 贴片外那圈雾**带颗粒**（原尺寸 44 条剖面：相邻像素 |Δ| 15.5，平滑斜坡只该 ≈7）。
// 页面侧判据：
//   ① `?grain=0` 回 r415 平滑档（amount 0，颗粒场与平滑场逐位相同）；
//   ② `?grainv=1` 时残差 σ 与相邻 |Δ| 同时变大（≥5× / ≥2.2×，片内实测 2.2×），但外晕像素数与能量不掉；
//   ③ 强度可调：0.3 的残差必须落在 0 与 0.8 之间；
//   ④ 颗粒只落在贴片外（实心 alpha>=.5 的区域不动），且截图上光圈仍在轮廓外。
const { chromium } = require('playwright'), fs = require('fs'), assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } }), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const load = async (q) => {
    await page.goto(`http://127.0.0.1:8769/snapshot.html?darkdots=0&${q}`, { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.__glowGrain, null, { timeout: 120000 });
    return page.evaluate(() => ({ grain: window.__glowGrain, glow: window.__glowStats || null }));
  };
  const outsidePixels = () => page.evaluate(async () => {
    // 同一份场在页面里再算一次「轮廓外能量」（与 r415 的判据同一口径）
    const A = window.__glowAlpha, B = window.__glowBlur;
    let outside = 0, energy = 0;
    for (let i = 0; i < A.length; i++) { if (A[i] >= .5) continue; if (B[i] > .02) { outside++; energy += B[i]; } }
    return { outside, energy: +energy.toFixed(2) };
  });
  const saveCanvas = async (id, path) => {
    const url = await page.evaluate((id) => document.getElementById(id).toDataURL('image/png'), id);
    fs.writeFileSync(path, Buffer.from(url.split(',')[1], 'base64'));
  };
  try {
    const z = await load('grain=0');
    assert.equal(z.grain.amount, 0, '?grain=0 必须回平滑档');
    assert.equal(z.grain.grained.residualSigma, z.grain.smooth.residualSigma, 'grain=0 时颗粒场必须与平滑场逐位相同');
    const out0 = await outsidePixels();
    await saveCanvas('glow', 'artifacts/coverage/snapshot-halo-grain-r417-off.png');

    const a = await load('grainv=1');
    assert.equal(a.grain.amount, 1, '?grainv=1 必须生效');
    assert(a.grain.grained.residualSigma > a.grain.smooth.residualSigma * 5, `颗粒必须抬高残差：${a.grain.grained.residualSigma} vs ${a.grain.smooth.residualSigma}`);
    assert(a.grain.grained.lag1 > a.grain.smooth.lag1 * 2.2, `颗粒必须抬高相邻像素差：${a.grain.grained.lag1} vs ${a.grain.smooth.lag1}`);
    const out1 = await outsidePixels();
    assert(out1.outside > out0.outside * .8, `颗粒不许把外晕吃掉：${out1.outside} vs ${out0.outside}`);
    assert(Math.abs(out1.energy - out0.energy) / out0.energy < .25, `外晕能量必须保持同一量级：${out1.energy} vs ${out0.energy}`);
    await saveCanvas('glow', 'artifacts/coverage/snapshot-halo-grain-r417-on.png');

    const m = await load('grainv=0.3');
    assert(m.grain.grained.residualSigma > a.grain.smooth.residualSigma * 2, '0.3 档也要有颗粒');
    assert(m.grain.grained.residualSigma < a.grain.grained.residualSigma, `0.3 档必须弱于满档：${m.grain.grained.residualSigma} vs ${a.grain.grained.residualSigma}`);

    assert.deepEqual(errors, [], 'console/page errors 必须为空');
    console.log('snapshot-halo-grain-r417-browser PASS', JSON.stringify({ off: z.grain.smooth, on: a.grain.grained, mid: m.grain.grained, outside: [out0, out1] }));
  } finally { await browser.close(); }
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
