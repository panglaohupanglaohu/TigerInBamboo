// r417: 926890207298899969 f0020–0029 / f0104–0116 / f0277–0287 —— 片内三次硬切进「只有地形的白模档」：
// 整片米白几何、无贴图无顶点色、**没有单位/植被/旗绳蝶**，只留几何轮廓与投影。
// 本仓原来只有 lightonly（白模 + 光照），没有「只留地形」的入口。判据：
//   ① `?clay=1` 时 clayOn/lightOnlyOn 为真，且植被、旗绳、蝴蝶、单位组全部不可见；
//   ② 像素：同一机位下饱和度大幅下降、亮度上升（米白），但**仍保留明暗**（std 不塌成 0）；
//   ③ 关档必须按进入前的可见性还原（不是一律 true）；
//   ④ 默认档（不带 clay）饱和度仍在原位 —— 负对照。
const { chromium } = require('playwright'), fs = require('fs'), assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const state = () => page.evaluate(() => {
    const v = window.rea.view, b = window.rea.battle;
    return {
      clayOn: !!v.clayOn, lightOnly: !!v.lightOnlyOn,
      veg: v.vegetation.group.visible, flags: v.decor.flags.visible, poles: v.decor.poles.visible,
      wires: v.decor.wires.visible, butterflies: v.decor.butterflies.visible,
      units: b ? b.group.visible : null,
    };
  });
  // 渲染到离屏 RT 再读像素（与 render-modes-veg-browser 同一套办法：黑底、显式 render）
  const readPixels = () => page.evaluate(async () => {
    const THREE = await import('/vendor/three.module.js');
    const v = window.rea.view, W = 320, H = 220;
    const rt = new THREE.WebGLRenderTarget(W, H);
    const prevTarget = v.renderer.getRenderTarget(), prevClear = v.renderer.getClearColor(new THREE.Color()), prevAlpha = v.renderer.getClearAlpha();
    v.renderer.setRenderTarget(rt);
    v.renderer.setClearColor(0x000000, 1);
    v.renderer.clear();
    v.renderer.render(v.scene, v.camera);
    const a = new Uint8Array(W * H * 4);
    v.renderer.readRenderTargetPixels(rt, 0, 0, W, H, a);
    v.renderer.setRenderTarget(prevTarget);
    v.renderer.setClearColor(prevClear, prevAlpha);
    rt.dispose();
    let n = 0, sat = 0, lum = 0, lumSq = 0, colored = 0;
    for (let i = 0; i < a.length; i += 4) {
      const R = a[i] / 255, G = a[i + 1] / 255, B = a[i + 2] / 255;
      if (R + G + B <= 3 / 255) continue;
      const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
      const s = mx > 0 ? (mx - mn) / mx : 0;
      sat += s; if (s > .25) colored++;   // 「有彩度」像素占比：树/屋/旗这类贴色物件的代理量
      const L = 0.299 * R + 0.587 * G + 0.114 * B;
      lum += L; lumSq += L * L; n++;
    }
    const mean = lum / Math.max(1, n);
    return { n, sat: +(sat / Math.max(1, n)).toFixed(4), coloredShare: +(colored / Math.max(1, n)).toFixed(4), mean: +mean.toFixed(4), std: +Math.sqrt(Math.max(0, lumSq / Math.max(1, n) - mean * mean)).toFixed(4) };
  });
  const load = async (q) => {
    await page.goto(`http://127.0.0.1:8769/index.html?scene=badnorth${q}`, { waitUntil: 'load' });
    await page.waitForFunction(() => (window.rea?.battle?.squads?.length ?? 0) >= 3, null, { timeout: 90000 });
    await page.waitForTimeout(1200);
  };
  try {
    await load('');
    const normal = await state(), np = await readPixels();
    assert.equal(normal.clayOn, false, '默认档不许进白模地形档');
    assert.equal(normal.veg, true);
    assert.equal(normal.units, true);
    assert(np.sat > .12, `默认档地形应有颜色（sat ${np.sat}）`);
    await page.screenshot({ path: 'artifacts/coverage/clay-terrain-r417-off.png' });

    await load('&clay=1');
    const clay = await state(), cp = await readPixels();
    assert.equal(clay.clayOn, true, '?clay=1 必须进白模地形档');
    assert.equal(clay.lightOnly, true, '白模档必须打开 lightonly');
    assert.equal(clay.veg, false, '地形白模档里植被必须收起');
    assert.equal(clay.flags, false, '旗帜必须收起');
    assert.equal(clay.poles, false, '旗杆必须收起');
    assert.equal(clay.wires, false, '彩旗绳必须收起');
    assert.equal(clay.butterflies, false, '蝴蝶必须收起');
    assert.equal(clay.units, false, '单位组必须收起');
    // 读数（r417 实测）：sat 0.2406→0.1775（−26%）、**有彩度像素占比 0.2838→0.0924（−67%）**、
    // 亮度 0.3967→0.4766（+20%）、std 0.1796→0.1962（明暗没塌）。剩的彩度主要是水面/天空，片内那几帧也有。
    assert(cp.sat < np.sat * .85, `白模档饱和度必须下降：${cp.sat} vs ${np.sat}`);
    assert(cp.coloredShare < np.coloredShare * .5, `贴色物件必须大半变米白：${cp.coloredShare} vs ${np.coloredShare}`);
    assert(cp.mean > np.mean + .03, `白模档必须更亮：${cp.mean} vs ${np.mean}`);
    assert(cp.std > np.std * .8, `白模档仍是几何 + 阴影，不许塌成纯色（std ${cp.std} vs ${np.std}）`);
    await page.screenshot({ path: 'artifacts/coverage/clay-terrain-r417-on.png' });

    // 关档还原
    await page.evaluate(() => window.rea.view.setDebug('clay', false));
    await page.waitForTimeout(300);
    const back = await state();
    assert.equal(back.clayOn, false);
    assert.equal(back.veg, true, '关档必须还原植被');
    assert.equal(back.flags, true);
    assert.equal(back.units, true, '关档必须还原单位组');
    const bp = await readPixels();
    assert(Math.abs(bp.sat - np.sat) < .03, `关档后饱和度应回到原值：${bp.sat} vs ${np.sat}`);
    assert(Math.abs(bp.coloredShare - np.coloredShare) < .05, `关档后有彩度占比应回到原值：${bp.coloredShare} vs ${np.coloredShare}`);

    assert.deepEqual(errors, [], 'console/page errors 必须为空');
    console.log('clay-terrain-r417-browser PASS', JSON.stringify({ normal: np, clay: cp, back: bp }));
  } finally { await browser.close(); }
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
