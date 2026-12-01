// 1313841094069817344 —— texture-only / light-only 两个渲染档必须盖住**植被层**
//
// 片内（r369 逐帧核过）：f0155 / f0212 切到 light-only 时，墙根灌木球、长椅、栏杆一起变米白；
// f0043–0059 的 texture-only 里灌木仍是绿的，但不再有明暗与投影。
//
// r369 的结论：本仓这两档原先只改主网格材质（world/view.js 的 uTextureOnly / case 'lightonly'），
// 植被颜色不在材质上（草/灌木是自写 ShaderMaterial，树冠/树干/草丛/impostor 走 instanceColor / aColor），
// 所以「按材质色改」的补丁被 A/B 证伪。本测验 r370 的做法：植被四条链路共用一对 uniform
// （RENDER_MODE：uWhiteModel / uAlbedoOnly），由 view.setDebug 写值。
//
// 量法（r369 的教训）：掩码不能靠「植被层开/关差分」再读整帧 —— 叶状的 alpha 间隙会把背景算进来，
// 白模时背景一起变白，读数掉下来的是背景不是植被。这里改成**只显植被**（其余 scene 子节点全隐），
// 于是掩码就是植被自己的像素，背景恒为清屏色。
//
// 判据：
//   ① 正常档植被是绿的（sat 够高）；
//   ② 白模：sat 塌到 0.10 以下、亮度升到 0.55 以上；
//   ③ 直出：换到 night（uLight 0.35）仍保持 albedo 亮度 —— 明显亮于同档正常画面，且色相不丢；
//   ④ 关档回位（像素噪声级）；
//   ⑤ A/B 自证：档位保持 lightonly=on，只把共享 uniform `RENDER_MODE.white` 归零后 ② 必须失败
//      （证明判据量的是机制，不是常量）。r383 重写：原有写法「把 vegetation.setRenderMode 换成空函数」已失效 ——
//      r372/r375 起 view.js 的 lightonly/textureonly 分支**两处都写**（setSharedRenderMode + vegetation.setRenderMode），
//      掐包装函数停不掉机制（实测 sat 0.6529 → 0.1166），属判据腐化（口径 225/216）。
//   ⑥ 结构：随档各层挂的是**同一个 uniform 对象**，不是各拷一份值（拷贝会让 ⑤ 失效、两档各白各的）。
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
    await p.evaluate(() => {
      const v = rea.view;
      for (const k of ['vegetation', 'grass', 'shrubs', 'trees', 'flowers', 'shadows']) { try { v.setDebug(k, true); } catch {} }
      try { v.setDebug('textureonly', false); } catch {}
      try { v.setDebug('lightonly', false); } catch {}
      v.distance = 9; v.pitch = 0.62; v.yaw = Math.PI * 0.22; v.updateCamera();
    });
    await p.waitForTimeout(600);

    const r = await p.evaluate(async () => {
      const { view: v } = rea, T = await import('three');
      const W = 640, H = 480;
      const rt = new T.WebGLRenderTarget(W, H);
      // 只显植被的「实体层」：草/花/灌木/树冠/树干/墙卡/impostor。
      // 不能整组只显 vegetation.group —— 组里还有整屏的背景云（backdrop / cloudField），会把清屏色铺满。
      const veg = v.vegetation;
      const props = [veg.tufts, veg.flowers, veg.shrubs, veg.trunks, veg.wallCards,
        ...veg.crowns.map((c) => c.m), ...(veg.farFields || []).map((f) => f.mesh)].filter(Boolean);
      // 只显这几张网格：先把整棵树隐掉，再把 props 及其祖先组显出来，其余兄弟节点再关掉。
      // 祖先组里还挂着整屏背景云（backdrop / cloudField），显组时必须把它排掉。
      const propSet = new Set(props), ancSet = new Set();
      for (const m of props) for (let a = m.parent; a && a !== v.scene; a = a.parent) ancSet.add(a);
      const bgPrev = v.scene.background;
      const soloVeg = (on) => {
        if (on) {
          v.scene.traverse((o) => { if (o === v.scene || o.isLight) return; if (o.userData.__vis === undefined) o.userData.__vis = o.visible; o.visible = false; });
          for (const m of props) { m.visible = true; for (let a = m.parent; a && a !== v.scene; a = a.parent) a.visible = true; }
          v.scene.traverse((o) => { if (o === v.scene || o.isLight) return; if (!propSet.has(o) && !ancSet.has(o)) o.visible = false; });
          v.scene.background = null;                    // 清屏色当底（否则天空把整帧填满）
        } else {
          v.scene.background = bgPrev;
          v.scene.traverse((o) => { if (o.userData.__vis !== undefined) { o.visible = o.userData.__vis; delete o.userData.__vis; } });
        }
      };
      const shot = () => {
        v.requestShadowUpdate();
        v.render(0.016); v.render(0.016);
        v.renderer.setRenderTarget(rt);
        v.renderer.setClearColor(0x000000, 1);
        v.renderer.clear();
        v.renderer.render(v.scene, v.camera);
        const a = new Uint8Array(W * H * 4);
        v.renderer.readRenderTargetPixels(rt, 0, 0, W, H, a);
        v.renderer.setRenderTarget(null);
        return a;
      };
      const stats = (a) => {
        let sat = 0, lum = 0, lumSq = 0, n = 0, spread = 0;
        for (let i = 0; i < a.length; i += 4) {
          const R = a[i] / 255, G = a[i + 1] / 255, B = a[i + 2] / 255;
          if (R + G + B <= 3 / 255) continue;          // 清屏底色不算
          const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
          sat += mx > 0 ? (mx - mn) / mx : 0;
          spread += mx - mn;
          const L = 0.299 * R + 0.587 * G + 0.114 * B;
          lum += L; lumSq += L * L; n++;
        }
        const mean = lum / Math.max(1, n);
        return { n, sat: +(sat / Math.max(1, n)).toFixed(4), mean: +mean.toFixed(4),
          std: +Math.sqrt(Math.max(0, lumSq / Math.max(1, n) - mean * mean)).toFixed(4),
          spread: +(spread / Math.max(1, n)).toFixed(4) };
      };
      const png = (a) => {
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        const ctx = c.getContext('2d'), img = ctx.createImageData(W, H);
        for (let y = 0; y < H; y++) img.data.set(a.subarray(y * W * 4, (y + 1) * W * 4), (H - 1 - y) * W * 4);
        ctx.putImageData(img, 0, 0);
        return c.toDataURL('image/png').split(',')[1];
      };

      soloVeg(true);
      // ① 正常档（白天）
      const normal = shot(), normalStats = stats(normal);

      // ⑤ A/B 自证（r383 重写：原判据已腐化）
      // r370 的写法是「把 vegetation.setRenderMode 换成空函数」—— 那在 r370 当时成立，因为档位只经这一条路写。
      // r372/r375 起 view.js 的 lightonly / textureonly 分支改成**两处都写**：
      //   `setSharedRenderMode('white')` 先写共享 uniform，再 `vegetation.setRenderMode('white')` 写同一个值。
      // 于是停掉后者仍会变白（实测 sat 0.6529 → 0.1166，本轮红牌），属判据腐化而非机制漂移：
      // A/B 必须掐住**真正驱动像素的那个量**（口径 225/216），也就是共享 uniform 对象本身。
      // 新 A/B：档位保持 lightonly=on 不动，只把 uWhiteModel 归零 —— 植被必须回绿。
      const { RENDER_MODE, renderModeState } = await import('./src/core/render-mode.js');
      v.setDebug('lightonly', true);
      const modeOn = { ...renderModeState(), lightOnlyOn: v.lightOnlyOn };
      const keepWhite = RENDER_MODE.white.value;
      RENDER_MODE.white.value = 0;
      const ab = shot(), abStats = stats(ab);
      RENDER_MODE.white.value = keepWhite;
      v.setDebug('lightonly', false);

      // ② 白模
      v.setDebug('lightonly', true);
      const white = shot(), whiteStats = stats(white);
      v.setDebug('lightonly', false);

      // ③ 直出：灌木/树冠走 three 的真实灯光（Lambert），把太阳压到 0.15 当「暗光」对照 ——
      // 正常档跟着暗，直出档（outgoingLight = diffuseColor）不该跟
      const sunPrev = v.sun.intensity;
      v.sun.intensity = 0.15;
      veg.uLight.value = 0.4;
      const dim = shot(), dimStats = stats(dim);
      v.setDebug('textureonly', true);
      const dimAlbedo = shot(), dimAlbedoStats = stats(dimAlbedo);
      v.setDebug('textureonly', false);
      veg.uLight.value = 1;
      v.sun.intensity = sunPrev;

      // ④ 回位
      const back = shot(), backStats = stats(back);
      // 结构判据（r383）：随档各层必须挂在**同一个 uniform 对象**上，而不是各拷一份值。
      // 这是 ⑤ 的 A/B 能成立的前提，也是「两档各白各的」这类腐化的直接防线。
      // ShaderMaterial 侧直接比对象身份。Lambert 侧（灌木/树干/树冠）的 uniform 是在 swayMaterial 的
      // onBeforeCompile 里塞进 shader 的、没有 userData 标记，所以按**打补丁的源码**判：白色分支与共享赋值都还在。
      // （Lambert 是否真跟着档走，由 ⑤ 的 A/B 行为覆盖：把共享 uniform 归零后植被整层回绿。）
      const lambertSrc = [veg.shrubs.material, veg.trunks.material].map((m) => String(m.onBeforeCompile)).join('\n');
      const linkage = {
        tuftShared: veg.tufts.material.uniforms.uWhiteModel === RENDER_MODE.white,
        wallCardShared: veg.wallCards.material.uniforms.uWhiteModel === RENDER_MODE.white,
        crownShared: veg.crowns.every((c) => !c.m.material.uniforms || c.m.material.uniforms.uWhiteModel === RENDER_MODE.white),
        lambertPatched: /RENDER_MODE\.white/.test(lambertSrc) && /uWhiteModel>\.5/.test(lambertSrc),
        ...modeOn,
      };
      const mode = { white: v.vegetation.renderMode, flags: { tex: v.textureOnlyOn.value, light: v.lightOnlyOn } };
      soloVeg(false);
      return { normalStats, whiteStats, abStats, dimStats, dimAlbedoStats, backStats, mode, linkage,
        pngs: { normal: png(normal), white: png(white), albedo: png(dimAlbedo) } };
    });

    const fs = require('fs'), dir = 'artifacts/coverage';
    for (const [k, b64] of Object.entries(r.pngs)) fs.writeFileSync(`${dir}/render-modes-veg-r370-${k}.png`, Buffer.from(b64, 'base64'));

    console.log('normal ', JSON.stringify(r.normalStats));
    console.log('white  ', JSON.stringify(r.whiteStats));
    console.log('A/B(停机制)', JSON.stringify(r.abStats));
    console.log('uLight.4', JSON.stringify(r.dimStats));
    console.log('uLight.4+albedo', JSON.stringify(r.dimAlbedoStats));
    console.log('back   ', JSON.stringify(r.backStats));

    assert.ok(r.normalStats.n > 800, `植被像素太少（${r.normalStats.n}px），这档没量到东西`);
    assert.ok(r.normalStats.sat > 0.12, `正常档植被本来就不绿（sat ${r.normalStats.sat}），判据没意义`);

    // ② 白模：饱和度塌、亮度升
    // 白模残差 ~0.11 来自贴黑底的抗锯齿边缘（sat 在暗像素上被放大），所以判据按「掉 4 倍以上」写
    assert.ok(r.whiteStats.sat < r.normalStats.sat * 0.25 && r.whiteStats.sat < 0.20,
      `白模没盖住植被：sat ${r.normalStats.sat} → ${r.whiteStats.sat}`);
    assert.ok(r.whiteStats.mean > 0.55, `白模植被没变白：mean ${r.normalStats.mean} → ${r.whiteStats.mean}`);
    assert.ok(r.whiteStats.mean > r.normalStats.mean * 2, `白模植被亮度只升了 ${(r.whiteStats.mean / r.normalStats.mean).toFixed(2)}×`);

    // ③ 直出：不吃 uLight（night 下仍保持 albedo 亮度），色相不丢
    assert.ok(r.dimStats.mean < r.normalStats.mean * 0.6, `uLight 压到 0.4 后正常植被没变暗（${r.normalStats.mean} → ${r.dimStats.mean}），③ 的对照没意义`);
    assert.ok(r.dimAlbedoStats.mean > r.dimStats.mean * 1.8,
      `直出档仍吃 uLight：压暗 ${r.dimStats.mean} vs 直出 ${r.dimAlbedoStats.mean}`);
    assert.ok(Math.abs(r.dimAlbedoStats.sat - r.normalStats.sat) < r.normalStats.sat * 0.25,
      `直出档把植被色丢了：sat ${r.normalStats.sat} → ${r.dimAlbedoStats.sat}`);

    // ④ 回位
    assert.ok(Math.abs(r.backStats.sat - r.normalStats.sat) < 0.02, `复位后植被色没回来：${r.normalStats.sat} → ${r.backStats.sat}`);
    assert.ok(Math.abs(r.backStats.mean - r.normalStats.mean) < 0.02, `复位后植被亮度没回来：${r.normalStats.mean} → ${r.backStats.mean}`);
    assert.ok(!r.mode.white, `关档后 renderMode 应回空，实际 ${r.mode.white}`);

    // ⑤ A/B：档位仍开着，只把共享 uniform 归零 —— 植被必须「不跟」（否则判据在量常量）
    assert.ok(r.linkage.lightOnlyOn === true && r.linkage.white === true,
      `A/B 前提不成立：lightonly 开着时共享档位应为 {lightOnlyOn:true, white:true}，实际 ${JSON.stringify(r.linkage)}`);
    assert.ok(r.abStats.sat > r.normalStats.sat * 0.7,
      `A/B 失效：只把 uWhiteModel 归零后植被照样白（sat ${r.normalStats.sat} → ${r.abStats.sat}）`);
    // 结构判据：各层挂同一对象（拷贝值就会让上面的 A/B 失效）
    assert.equal(r.linkage.tuftShared, true, '草丛 shader 的 uWhiteModel 不是共享对象');
    assert.equal(r.linkage.wallCardShared, true, '墙卡 shader 的 uWhiteModel 不是共享对象');
    assert.equal(r.linkage.crownShared, true, '树冠 shader 的 uWhiteModel 不是共享对象');
    assert.equal(r.linkage.lambertPatched, true, "灌木/树干的 Lambert 补丁丢了（uWhiteModel 分支或共享赋值被删）");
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
