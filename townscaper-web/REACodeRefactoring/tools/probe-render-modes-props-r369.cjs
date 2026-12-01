// 探针（不是验收）：1313841094069817344 的道具层到底吃不吃 texture-only / light-only
// 验收口径：片内 f0148–0163 / f0207–0219 切到 light-only 时，连墙根灌木、长椅、栏杆都一起变白；
// f0043–0059 的 texture-only 里道具仍在（贴图色在）但不再有明暗与投影。
// 本仓原先两个开关只改主网格材质（view.js 的 uTextureOnly / vertexColors），道具自带 Lambert 材质不跟。
// 断言只量「道具掩码」内的读数，掩码由「关掉这几个层前后的差分」得到，不写死坐标。
const { chromium } = require('playwright'), assert = require('node:assert/strict');

(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const p = await b.newPage({ viewport: { width: 900, height: 700 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) errors.push(m.text()); });
  const t0 = Date.now();
  try {
    await p.goto('http://127.0.0.1:8769/index.html?scene=town&grid=quad');
    await p.waitForFunction(() => window.rea?.view?.mesh?.geometry?.attributes?.position?.count > 1000, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    // 道具层先全开，否则掩码里没有东西
    await p.evaluate(() => {
      const v = rea.view;
      for (const k of ['vegetation', 'birds', 'lighthouses', 'boats', 'butterflies']) { try { v.setDebug(k, true); } catch {} }
      try { v.setDebug('textureonly', false); } catch {}
      try { v.setDebug('lightonly', false); } catch {}
      try { v.setDebug('shadows', true); } catch {}
    });
    await p.waitForTimeout(400);

    const AB = process.env.R369_AB === '1';   // A/B：把 r369 的道具补丁停掉，验判据真的抓得住缺口
    const r = await p.evaluate(async (ab) => {
      const { view: v } = rea, T = await import('three');
      if (ab) v.setPropRenderMode = () => {};
      v.distance = 16; v.pitch = 0.52; v.yaw = Math.PI * 0.22; v.updateCamera();
      const W = 640, H = 480;
      const rt = new T.WebGLRenderTarget(W, H);
      const showMain = (on) => { v.mesh.visible = on; v.outline.group.visible = on; };
      const shot = () => {
        v.requestShadowUpdate();
        v.render(0.016); v.render(0.016);
        v.renderer.setRenderTarget(rt);
        v.renderer.render(v.scene, v.camera);
        const a = new Uint8Array(W * H * 4);
        v.renderer.readRenderTargetPixels(rt, 0, 0, W, H, a);
        v.renderer.setRenderTarget(null);
        return a;
      };
      const diffMask = (a, b) => {
        const m = new Uint8Array(W * H);
        let n = 0;
        for (let i = 0; i < a.length; i += 4) {
          if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 8) { m[i >> 2] = 1; n++; }
        }
        return { m, n };
      };
      const stats = (a, mask) => {
        let sat = 0, lum = 0, lumSq = 0, n = 0, spread = 0;
        for (let i = 0; i < a.length; i += 4) {
          if (!mask[i >> 2]) continue;
          const R = a[i] / 255, G = a[i + 1] / 255, B = a[i + 2] / 255;
          const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
          sat += mx > 0 ? (mx - mn) / mx : 0;
          spread += mx - mn;
          const L = 0.299 * R + 0.587 * G + 0.114 * B;
          lum += L; lumSq += L * L; n++;
        }
        const mean = lum / Math.max(1, n);
        return {
          n, sat: +(sat / Math.max(1, n)).toFixed(4), mean: +mean.toFixed(4),
          std: +Math.sqrt(Math.max(0, lumSq / Math.max(1, n) - mean * mean)).toFixed(4),
          spread: +(spread / Math.max(1, n)).toFixed(4),
        };
      };
      const png = (a) => {
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        const ctx = c.getContext('2d'), img = ctx.createImageData(W, H);
        for (let y = 0; y < H; y++) img.data.set(a.subarray(y * W * 4, (y + 1) * W * 4), (H - 1 - y) * W * 4);
        ctx.putImageData(img, 0, 0);
        return c.toDataURL('image/png').split(',')[1];
      };

      // 正常档（主网格隐藏：本档只量道具，别把被遮挡的地形算进掩码）
      showMain(false);
      const normal = shot();
      // 道具掩码：只取「自带 Lambert/Standard 材质」的道具网格（树 impostor、海鸥、灯塔、船、长椅），
      // 自写 shader 的草/灌木层不在本档口径内（那一层要各自加 uniform，见证据里的剩余项）
      const targets = [];
      for (const g of [v.vegetation?.group, v.birds?.group, v.lighthouses?.group, v.boats?.group, v.decor?.group]) {
        g?.traverse((o) => {
          const m = Array.isArray(o.material) ? o.material[0] : o.material;
          if ((o.isMesh || o.isInstancedMesh) && m && (m.isMeshLambertMaterial || m.isMeshStandardMaterial) && o.visible) targets.push(o);
        });
      }
      for (const o of targets) o.visible = false;
      const noProps = shot();
      for (const o of targets) o.visible = true;
      showMain(true);
      showMain(false);
      const { m: mask, n: maskPx } = diffMask(normal, noProps);
      const normalStats = stats(normal, mask);
      // 正常档的投影差（用于和 texture-only 比）
      v.setDebug('shadows', false); const normalNoShadow = shot(); v.setDebug('shadows', true);
      const shadowDelta = diffMask(normal, normalNoShadow).n;

      // light-only：道具应变白模（饱和度掉、亮度升、通道展布收窄）
      v.setDebug('lightonly', true);
      const lightOnly = shot(), lightStats = stats(lightOnly, mask);
      // 对照：白模整帧的读数（暖光会给白模本身带一点色，道具该和它同一量级，不该是原色）
      const all = new Uint8Array(W * H).fill(1);
      const lightGlobal = stats(lightOnly, all), normalGlobal = stats(normal, all);
      v.setDebug('lightonly', false);

      // texture-only：道具应保住贴图色（饱和度不变），但不再吃投影
      v.setDebug('textureonly', true);
      const texOnly = shot(), texStats = stats(texOnly, mask);
      v.setDebug('shadows', false); const texNoShadow = shot();
      const texShadowDelta = diffMask(texOnly, texNoShadow).n;
      v.setDebug('shadows', true); v.setDebug('textureonly', false);

      // 复位
      const back = shot(), backStats = stats(back, mask);
      showMain(true);
      return {
        maskPx, targets: targets.length, shadowDelta, texShadowDelta,
        normalStats, lightStats, texStats, backStats, lightGlobal, normalGlobal,
        pngs: { light: png(lightOnly), tex: png(texOnly), normal: png(normal) },
        flags: { textureOnly: v.textureOnlyOn.value, light: v.lightOnlyOn },
      };
    }, AB);

    const fs = require('fs'), dir = 'artifacts/coverage';
    for (const [k, b64] of Object.entries(r.pngs)) fs.writeFileSync(`${dir}/render-modes-props-r369-${k}.png`, Buffer.from(b64, 'base64'));

    console.log('maskPx', r.maskPx, '| targets', r.targets, '| shadowDelta', r.shadowDelta, '| texShadowDelta', r.texShadowDelta);
    console.log('normal ', JSON.stringify(r.normalStats));
    console.log('light  ', JSON.stringify(r.lightStats));
    console.log('texture', JSON.stringify(r.texStats));
    console.log('back   ', JSON.stringify(r.backStats));
    console.log('lightGlobal', JSON.stringify(r.lightGlobal), '| normalGlobal', JSON.stringify(r.normalGlobal));

    assert.ok(r.maskPx > 400, `道具掩码太小（${r.maskPx}px），这档没量到东西`);
    assert.ok(r.normalStats.sat > 0.10, `正常档道具本来就不太有颜色（sat ${r.normalStats.sat}），这档判据没意义`);
    // ① 白模：饱和度至少掉一半、平均亮度升、通道展布收窄到原来 1/3 以下
    assert.ok(r.lightStats.sat < r.normalStats.sat * 0.5, `light-only 道具没变白：sat ${r.normalStats.sat} → ${r.lightStats.sat}`);
    assert.ok(r.lightStats.mean > r.normalStats.mean, `light-only 道具没变亮：mean ${r.normalStats.mean} → ${r.lightStats.mean}`);
    // 白模的「白」是暖光下的白，整帧本身就有 0.2 上下的饱和度 ⇒ 判据跟整帧对齐，而不是要求 0
    assert.ok(r.lightStats.sat < r.lightGlobal.sat * 1.35, `light-only 道具比白模整帧还彩：道具 ${r.lightStats.sat} vs 整帧 ${r.lightGlobal.sat}`);
    assert.ok(r.lightStats.spread < r.lightGlobal.spread * 1.35, `light-only 道具通道展布超白模：道具 ${r.lightStats.spread} vs 整帧 ${r.lightGlobal.spread}`);
    assert.ok(r.lightStats.sat < r.normalStats.sat * 0.55, `light-only 道具没变白：sat ${r.normalStats.sat} → ${r.lightStats.sat}`);
    // ② 只看贴图：颜色还在（±25%），明暗明显变平
    assert.ok(Math.abs(r.texStats.sat - r.normalStats.sat) < r.normalStats.sat * 0.25, `texture-only 道具丢色：sat ${r.normalStats.sat} → ${r.texStats.sat}`);
    assert.ok(r.shadowDelta > 200, `正常档道具掩码里本来就没有投影（${r.shadowDelta}px），这条判据没意义`);
    // 残留来自掩码里与自写 shader 草/灌木重叠的像素（那层不换材质，仍在吃投影）
    assert.ok(r.texShadowDelta < r.shadowDelta * 0.35, `texture-only 道具仍吃投影：${r.shadowDelta} → ${r.texShadowDelta}`);
    // ③ 关档要干净复位
    // 复位判据按像素噪声定（同一帧连拍两次 sat 会差 0.01 上下）
    assert.ok(Math.abs(r.backStats.sat - r.normalStats.sat) < 0.02, `复位后道具色没回来：${r.normalStats.sat} → ${r.backStats.sat}`);
    assert.ok(Math.abs(r.backStats.std - r.normalStats.std) < 0.02, `复位后道具明暗没回来：${r.normalStats.std} → ${r.backStats.std}`);
    assert.equal(errors.length, 0, 'console/page errors: ' + errors.slice(0, 3).join(' | '));
    console.log(`PASS ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    process.exitCode = 0;
  } catch (e) {
    console.error('FAIL', e.message);
    if (errors.length) console.error('page errors:', errors.slice(0, 3));
    process.exitCode = 1;
  } finally {
    await b.close();
  }
})();
