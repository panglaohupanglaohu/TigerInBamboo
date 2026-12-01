// 1849427564034498642 俯仰自适应（r283）：片内是一条连续航拍（开场 pitch≈1.4 近垂直俯视 → 贴海面 pitch≈0.1），
// 默认单仰角柱面卡在俯视端会把树冠压成细条。本测验证「默认档」自己跟着俯仰切档，不是靠手点按钮：
//   ① pitch 0.62（默认）→ 单仰角；② pitch 1.4 → 自动切 3 行多俯仰；③ 迟滞：1.0 不退出、0.9 退出；
//   ④ 关掉自适应后 pitch 1.4 仍保持单仰角；⑤ 重开后自动切回；⑥ 同机位像素：多俯仰的暗冠绿 > 单仰角 2×。
const { chromium } = require('playwright'), fs = require('fs'), assert = require('node:assert/strict');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = 'http://127.0.0.1:8769/impostors.html';

(async () => {
  const b = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1100, height: 820 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  try {
    await p.goto(URL);
    await p.waitForFunction(() => window.impostorReview?.api?.view?.vegetation?.impostorFields, { timeout: 60000 });

    // 设俯仰 + 立即渲一帧；返回该帧的自适应读数
    const setPitch = (pitch) => p.evaluate((pitch) => {
      const v = window.impostorReview.api.view;
      v.pitch = pitch; v.yaw = 0.5; v.distance = 24; v.target.set(-2, 2.2, -0.5); v.updateCamera();
      v.renderer.render(v.scene, v.camera);
      const s = v.postExtras.stats();
      return { auto: s.impostorAuto, pitchAtlas: s.impostorpitch ?? null };
    }, pitch);
    // 等到自适应把状态切到期望值（切档在 setTimeout 0 里、bake 同步，轮询比 sleep 稳）
    const waitActive = (want, timeout = 60000) => p.waitForFunction((want) => {
      const s = window.impostorReview?.api?.view?.postExtras?.stats?.();
      return !!s && !!s.impostorAuto && s.impostorAuto.active === want;
    }, want, { timeout });

    // ① 默认俯仰（0.62）：单仰角
    const base = await setPitch(0.62);
    assert.equal(base.auto.on, true, 'autoPitch must default on');
    assert.equal(base.auto.enter, 1.05, 'enter threshold');
    assert.equal(base.auto.exit, 0.95, 'exit threshold');
    assert.equal(base.pitchAtlas, null, 'default pitch 0.62 must stay single elevation');
    assert.equal(base.auto.active, false, 'active flag at default pitch');

    // ② 近垂直俯视（1.4）：自动切 3 行
    await setPitch(1.4);
    await waitActive(true);
    const top = await setPitch(1.4);
    assert.ok(top.pitchAtlas && top.pitchAtlas.pitches.length === 3, 'auto multi-pitch atlas not built: ' + JSON.stringify(top.pitchAtlas));
    assert.equal(top.pitchAtlas.on, true, 'multi-pitch must be the live one at pitch 1.4');
    assert.ok(top.pitchAtlas.fields >= 1 && top.pitchAtlas.instances.some((n) => n > 0), 'atlas has no instances');
    assert.ok(top.pitchAtlas.visible.pitch >= 1 && top.pitchAtlas.visible.single === 0,
      'visibility not swapped: ' + JSON.stringify(top.pitchAtlas.visible));

    // ③ 迟滞：1.0 落在 (0.95, 1.05] 之间 → 不回退；0.9 → 回退
    await setPitch(1.0);
    await p.waitForTimeout(600);
    const hold = await setPitch(1.0);
    assert.equal(hold.auto.active, true, 'hysteresis: 1.0 must not drop back to single elevation');
    await setPitch(0.9);
    await waitActive(false);
    const low = await setPitch(0.9);
    assert.equal(low.pitchAtlas.on, false, 'below 0.95 must switch back to single elevation');
    assert.ok(low.pitchAtlas.visible.pitch === 0 && low.pitchAtlas.visible.single >= 1,
      'low pitch must show single-elevation cards: ' + JSON.stringify(low.pitchAtlas.visible));

    // ④ 关掉自适应：pitch 1.4 也保持单仰角
    await p.evaluate(() => { const v = window.impostorReview.api.view; v.postExtras.autoPitch = false; });
    await setPitch(1.4);
    await p.waitForTimeout(800);
    const manual = await setPitch(1.4);
    assert.equal(manual.auto.on, false, 'autoPitch off flag');
    assert.equal(manual.auto.active, false, 'autoPitch off must not switch by itself');
    assert.equal(manual.pitchAtlas.on, false, 'autoPitch off keeps single elevation at pitch 1.4');

    // ⑤ 打开自适应：同一俯仰立刻自己切回
    await p.evaluate(() => { const v = window.impostorReview.api.view; v.postExtras.autoPitch = true; });
    await waitActive(true);

    // ⑥ 同机位像素：单仰角 vs 多俯仰的暗冠绿（取图与计数在同一次 evaluate 里，preserveDrawingBuffer=false）
    const px = await p.evaluate(() => {
      const v = window.impostorReview.api.view;
      const shoot = (on) => {
        v.pitch = 1.4; v.yaw = 0.5; v.distance = 24; v.target.set(-2, 2.2, -0.5); v.updateCamera();
        v.postExtras.set('impostorpitch', on);
        v.renderer.render(v.scene, v.camera);
        const src = v.renderer.domElement, c = document.createElement('canvas');
        c.width = src.width; c.height = src.height;
        const x = c.getContext('2d'); x.drawImage(src, 0, 0);
        const d = x.getImageData(0, 0, c.width, c.height).data;
        let crown = 0;
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i], g = d[i + 1], bl = d[i + 2];
          if (g < 125 && g > 55 && g - r > 20 && g - bl > 15) crown++;
        }
        return { crown, url: c.toDataURL('image/png') };
      };
      v.postExtras.autoPitch = false;          // 手切两档，避免自适应在两次取图之间插手
      const off = shoot(false), on = shoot(true);
      v.postExtras.autoPitch = true;
      return { off: { crown: off.crown, url: off.url }, on: { crown: on.crown, url: on.url } };
    });
    fs.writeFileSync('artifacts/coverage/impostor-auto-single-r283.png', Buffer.from(px.off.url.split(',')[1], 'base64'));
    fs.writeFileSync('artifacts/coverage/impostor-auto-pitch-r283.png', Buffer.from(px.on.url.split(',')[1], 'base64'));
    assert.ok(px.on.crown > px.off.crown * 2, `crown pixels not restored at top-down: single ${px.off.crown} -> multi ${px.on.crown}`);

    assert.equal(errors.length, 0, 'page errors: ' + errors.join('|'));

    const out = {
      thresholds: { enter: 1.05, exit: 0.95 }, defaultPitch: 0.62,
      steps: { base: base.auto, top: top.pitchAtlas, hold: hold.auto.active, low: low.auto.active, manualOff: manual.auto, restored: true },
      crown: { single: px.off.crown, multi: px.on.crown, ratio: +(px.on.crown / px.off.crown).toFixed(2) },
      files: ['artifacts/coverage/impostor-auto-single-r283.png', 'artifacts/coverage/impostor-auto-pitch-r283.png'],
      errors,
    };
    fs.writeFileSync('artifacts/coverage/impostor-pitch-auto-r283.json', JSON.stringify(out, null, 2));
    console.log(`PASS pitch auto: 0.62 single → 1.4 multi(3×8) → 1.0 hold → 0.9 single → off@1.4 single → on auto; crown ${px.off.crown} → ${px.on.crown} (${(px.on.crown / px.off.crown).toFixed(2)}x), 0 error`);
  } finally { await b.close(); }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
