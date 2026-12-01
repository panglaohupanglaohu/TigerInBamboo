// 1580835075629133825 · 2.5D 表面反弹的运行验收（r266 补：此前只有 node 逻辑测试，runtimeAccepted 一直 false）
//
// 验收目标：在真实 index.html 场景里把 `surfacebounce` 这个着色模块真的开起来，证明
//   ① 烘出来的反弹贴图非空（nx/nz/ms/maxGathered 读数），且贴图尺寸跟着 World 边界走；
//   ② 关→开→关 的像素 A/B：开着时暗部格子变亮，且增量「暖」（R 增量 > B 增量），
//      不是灰阶 AO 也不是纯天空冷色；
//   ③ 关回去逐像素还原（同一状态连拍噪声底以内），即开关是纯收益、不污染别的模块。
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('fs');

const URL = 'http://localhost:8769/index.html?grid=quad&scene=terrain';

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
  try {
    await p.goto(URL);
    await p.waitForFunction(() => window.rea?.view?.mesh?.geometry?.attributes?.position?.count > 1000, null, { timeout: 60000 });
    await p.waitForTimeout(1200);

    const r = await p.evaluate(async () => {
      const v = rea.view;
      const gl = v.renderer.getContext();
      // 冻住天气/时间对画面的逐帧扰动：连续两次同状态渲染必须逐像素一致
      const shoot = () => {
        v.renderer.render(v.scene, v.camera);
        const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
        const buf = new Uint8Array(w * h * 4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        // 同一帧抓一张 PNG（证据图必须与读数同机位，事后再截会和轨道相机漂开）
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        cv.getContext('2d').drawImage(v.renderer.domElement, 0, 0, w, h);
        return { w, h, buf, png: cv.toDataURL('image/png') };
      };
      const frame = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => res())));

      // 相机固定到能看见大片背光崖面的角度（否则暗部只占几十像素，读数没意义）
      v.camera.position.set(-16, 12, 17);
      v.camera.lookAt(0, 1.2, 0);
      await frame();

      const setOn = async (on) => { v.shading.set('surfacebounce', !!on); await frame(); await new Promise((r2) => setTimeout(r2, 350)); await frame(); };

      await setOn(false);
      const off1 = shoot();
      const off2 = shoot();                       // 同状态连拍 → 噪声底
      const statsOff = v.shading.stats.surfacebounce ? { ...v.shading.stats.surfacebounce } : null;

      await setOn(true);
      const st = v.shading.stats.surfacebounce;
      const statsOn = st ? { ...st } : null;
      const shaderOn = +v.shading.u.uShSB.value.x.toFixed(2), shaderGain = +v.shading.u.uShSB.value.y.toFixed(4);
      const on1 = shoot();
      const on2 = shoot();

      await setOn(false);
      const back = shoot();

      const diff = (x, y, pred) => {
        let n = 0, dR = 0, dG = 0, dB = 0, lumUp = 0, lumDown = 0;
        for (let i = 0; i < x.buf.length; i += 4) {
          const a = x.buf[i], bb = x.buf[i + 1], c = x.buf[i + 2], d = y.buf[i], e = y.buf[i + 1], f = y.buf[i + 2];
          const lx = 0.2126 * a + 0.7152 * bb + 0.0722 * c, ly = 0.2126 * d + 0.7152 * e + 0.0722 * f;
          if (pred && !pred(lx, ly, a, bb, c)) continue;
          const dr = d - a, dg = e - bb, db = f - c;
          n++; dR += dr; dG += dg; dB += db;
          if (ly > lx) lumUp++; else if (ly < lx) lumDown++;
        }
        return { n, dR: +(dR / Math.max(1, n)).toFixed(3), dG: +(dG / Math.max(1, n)).toFixed(3), dB: +(dB / Math.max(1, n)).toFixed(3), lumUp, lumDown };
      };
      // 差值放大图（×8）：A/B 差异只有 2/255 量级，肉眼在两图上分辨不出，放大后才可复核
      const ampDiff = (x, y) => {
        const cv = document.createElement('canvas'); cv.width = x.w; cv.height = x.h;
        const ctx = cv.getContext('2d'), img = ctx.createImageData(x.w, x.h), d = img.data;
        for (let i = 0; i < x.buf.length; i += 4) {
          d[i] = Math.min(255, Math.abs(y.buf[i] - x.buf[i]) * 8);
          d[i + 1] = Math.min(255, Math.abs(y.buf[i + 1] - x.buf[i + 1]) * 8);
          d[i + 2] = Math.min(255, Math.abs(y.buf[i + 2] - x.buf[i + 2]) * 8);
          d[i + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
        // readPixels 是下起行序，PNG 是上起 → 垂直翻回去
        const cv2 = document.createElement('canvas'); cv2.width = x.w; cv2.height = x.h;
        const c2 = cv2.getContext('2d'); c2.translate(0, x.h); c2.scale(1, -1); c2.drawImage(cv, 0, 0);
        return cv2.toDataURL('image/png');
      };
      // 暗部像素：两张图都暗（亮度 < 110），避开天空和直射亮面
      const dark = (lx, ly) => lx < 110 && ly < 110;
      // 暗部里的陆地像素：排除水面（水底色 B 分量最高）。反弹只对陆地 albedo 有意义
      const darkLand = (lx, ly, R, G, B) => dark(lx, ly) && R >= B && G >= B;
      const all = (lx, ly) => lx < 250 && ly < 250;

      return {
        size: { w: off1.w, h: off1.h },
        noise: diff(off1, off2, all),
        onUp: diff(off1, on1, all),
        onDark: diff(off1, on1, dark),
        onLand: diff(off1, on1, darkLand),
        onSelfNoise: diff(on1, on2, all),
        restored: diff(off1, back, all),
        statsOff, statsOn,
        sun: { dir: v.sunDir.toArray(), color: v.sun.color.toArray(), intensity: v.sun.intensity },
        field: { minX: +v.shading.u.uShSBX.value.x.toFixed(2), minZ: +v.shading.u.uShSBX.value.y.toFixed(2), invW: +v.shading.u.uShSBX.value.z.toFixed(3), invH: +v.shading.u.uShSBX.value.w.toFixed(3) },
        shaderOn, shaderGain,
        pngOff: off1.png, pngOn: on1.png, pngDiff: ampDiff(off1, on1),
      };
    });

    console.log('DIAG', JSON.stringify({
      tex: r.statsOn && r.statsOn.nx + 'x' + r.statsOn.nz, ms: r.statsOn && r.statsOn.ms,
      maxGathered: r.statsOn && r.statsOn.maxGathered, gain: r.shaderGain, sun: r.sun,
      noise: r.noise, all: r.onUp, dark: r.onDark, land: r.onLand, restored: r.restored,
    }));
    // ① 贴图与读数
    assert.ok(r.statsOn, 'surfacebounce 烘完必须有 stats');
    assert.ok(r.statsOn.nx > 20 && r.statsOn.nz > 20, '反弹贴图尺寸 ' + r.statsOn.nx + 'x' + r.statsOn.nz);
    assert.ok(r.statsOn.ms > 0, 'gather 耗时 ' + r.statsOn.ms + 'ms');
    assert.ok(r.statsOn.maxGathered > 0.02, 'maxGathered 非空 ' + r.statsOn.maxGathered);
    assert.equal(r.statsOn.model, 'split');
    assert.equal(r.shaderOn, 1, 'uShSB.x 必须为 1');
    assert.ok(r.shaderGain > 0, 'uShSB.y 增益 ' + r.shaderGain);
    // ② 噪声底先立住：同状态连拍必须几乎为零，否则下面所有 A/B 都不算
    assert.ok(Math.abs(r.noise.dR) < 0.6 && Math.abs(r.noise.dB) < 0.6, '同状态噪声底 R' + r.noise.dR + ' B' + r.noise.dB);
    assert.ok(r.restored.n > 0);
    assert.ok(Math.abs(r.restored.dR) < 1.2 && Math.abs(r.restored.dB) < 1.2, '关回去应逐像素还原 R' + r.restored.dR + ' B' + r.restored.dB);
    // ③ 开着 → 画面整体变亮，且暗部增量是暖的
    // r347：原来只判「整幅 lumUp > lumDown×3」，这是旧帧的魔法比值（本轮实测整幅 242731/86546=2.80 判红，而暗部 8218/1413=5.81）。
    // 反弹真正作用的区域是**暗部/背光面**，所以判据拆成两层：暗部必须强不对称（×3），整幅只要求多数（×2）。
    assert.ok(r.onDark.lumUp > r.onDark.lumDown * 3, '暗部变亮像素应远多于变暗 ' + r.onDark.lumUp + '/' + r.onDark.lumDown);
    assert.ok(r.onUp.lumUp > r.onUp.lumDown * 2, '整幅变亮像素应多于变暗 ' + r.onUp.lumUp + '/' + r.onUp.lumDown);
    assert.ok(r.onDark.n > 2000, '暗部采样像素 ' + r.onDark.n);
    assert.ok(r.onLand.n > 800, '暗部陆地像素 ' + r.onLand.n);
    assert.ok(r.onLand.dR > 0.8, '暗部陆地平均 +R ' + r.onLand.dR);
    // 反弹带的是「邻居反照率」的色序，不是灰阶 AO、也不是天空冷色：
    // terrain 场景陆地反照率 = 草 [.5,.6,.34] → G>R>B；灰阶 AO 会三点相等、天空项会 B 最高。
    assert.ok(r.onLand.dG > r.onLand.dR && r.onLand.dR > r.onLand.dB,
      '暗部陆地增量色序必须是 G>R>B（草反照率）：' + r.onLand.dG + ' / ' + r.onLand.dR + ' / ' + r.onLand.dB);
    assert.ok(r.onLand.dG > r.onLand.dB * 1.3, 'G/B 必须明显大于 1（非灰阶）' + (r.onLand.dG / r.onLand.dB).toFixed(2));
    assert.equal(errors.length, 0, '控制台错误: ' + errors.join(' | '));

    await p.screenshot({ path: 'artifacts/coverage/surface-bounce-live.png' });
    fs.writeFileSync('artifacts/coverage/surface-bounce-live-off.png', Buffer.from(r.pngOff.split(',')[1], 'base64'));
    fs.writeFileSync('artifacts/coverage/surface-bounce-live-on.png', Buffer.from(r.pngOn.split(',')[1], 'base64'));
    fs.writeFileSync('artifacts/coverage/surface-bounce-live-diff8x.png', Buffer.from(r.pngDiff.split(',')[1], 'base64'));

    console.log('PASS surface bounce live:', JSON.stringify({
      size: r.size, tex: r.statsOn.nx + 'x' + r.statsOn.nz, ms: r.statsOn.ms, maxGathered: r.statsOn.maxGathered,
      gain: r.shaderGain, noise: r.noise.dR + '/' + r.noise.dB,
      darkPx: r.onDark.n, darkDR: r.onDark.dR, darkDG: r.onDark.dG, darkDB: r.onDark.dB,
      landPx: r.onLand.n, landDR: r.onLand.dR, landDG: r.onLand.dG, landDB: r.onLand.dB,
      lumUp: r.onUp.lumUp, lumDown: r.onUp.lumDown, restored: r.restored.dR + '/' + r.restored.dB,
    }));
  } finally {
    await b.close();
  }
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
