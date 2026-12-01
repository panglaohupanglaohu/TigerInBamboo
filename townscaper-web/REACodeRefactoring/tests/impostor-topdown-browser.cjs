// 1849427564034498642 俯视档：默认单仰角柱面卡 vs 多俯仰图集，在 pitch=1.4（近俯视）下的树冠可读性。
// 原片开场就是俯视（f0000 树冠 25–45px 仍可读），单仰角档在该角度会把树冠压成细条。
// 判据：暗冠绿像素（g<125 & g>55 & g-r>20 & g-b>15）在切档后显著增加，且整幅变化像素 > 2 万。
const { chromium } = require('playwright'), fs = require('fs'), assert = require('node:assert/strict');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

(async () => {
  const b = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1100, height: 820 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  try {
    await p.goto('http://localhost:8769/impostors.html');
    await p.waitForFunction(() => window.impostorReview?.api?.view?.vegetation?.impostorFields);

    // 计数与取图都在同一个任务里做完：preserveDrawingBuffer=false，跨任务 toDataURL 会得到全黑
    const shot = (on) => p.evaluate((on) => {
      const v = window.impostorReview.api.view;
      // r283 起默认档「俯仰自适应」会在 pitch>1.05 时自己切档 —— 本测要比两档，先关自适应改手切
      v.postExtras.autoPitch = false;
      v.postExtras.set('impostorpitch', on);
      v.pitch = 1.4; v.yaw = 0.5; v.distance = 24; v.target.set(-2, 2.2, -0.5); v.updateCamera();
      v.renderer.render(v.scene, v.camera);
      const src = v.renderer.domElement;
      const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
      const ctx = c.getContext('2d'); ctx.drawImage(src, 0, 0);
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      let crown = 0;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], bl = d[i + 2];
        if (g < 125 && g > 55 && g - r > 20 && g - bl > 15) crown++;
      }
      return { crown, url: c.toDataURL('image/png'), stats: v.postExtras.stats().impostorpitch ?? null, pitch: v.pitch };
    }, on);

    const off = await shot(false);
    const on = await shot(true);
    fs.writeFileSync('artifacts/coverage/impostor-topdown-default-r282.png', Buffer.from(off.url.split(',')[1], 'base64'));
    fs.writeFileSync('artifacts/coverage/impostor-topdown-pitch-r282.png', Buffer.from(on.url.split(',')[1], 'base64'));

    // 变化像素
    const changed = await p.evaluate(async ([ao, bo]) => {
      const img = (u) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = u; });
      const [a, b] = await Promise.all([img(ao), img(bo)]);
      const c = document.createElement('canvas'); c.width = a.width; c.height = a.height;
      const x = c.getContext('2d');
      x.drawImage(a, 0, 0); const da = x.getImageData(0, 0, c.width, c.height).data;
      x.clearRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0); const db = x.getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 0; i < da.length; i += 4) {
        if (Math.max(Math.abs(da[i] - db[i]), Math.abs(da[i + 1] - db[i + 1]), Math.abs(da[i + 2] - db[i + 2])) > 12) n++;
      }
      return n;
    }, [off.url, on.url]);

    assert.equal(errors.length, 0, 'page errors: ' + errors.join('|'));
    assert.ok(Math.abs(on.pitch - 1.4) < 1e-9, 'pitch not applied');
    assert.equal(off.stats, null, 'default must be single elevation (no pitch atlas)');
    assert.ok(on.stats && on.stats.pitches.length === 3, 'multi-pitch atlas not enabled: ' + JSON.stringify(on.stats));
    assert.ok(changed > 20000, 'toggle did not change the render: ' + changed);
    assert.ok(on.crown > off.crown * 2, `crown pixels not restored at top-down: default ${off.crown} -> pitch ${on.crown}`);

    fs.writeFileSync('artifacts/coverage/impostor-topdown-r282.json', JSON.stringify({
      changed, errors, pitch: on.pitch,
      default: { crown: off.crown, stats: off.stats },
      multiPitch: { crown: on.crown, stats: on.stats },
      files: ['artifacts/coverage/impostor-topdown-default-r282.png', 'artifacts/coverage/impostor-topdown-pitch-r282.png'],
    }, null, 2));
    console.log(`PASS top-down pitch=1.4: crown px ${off.crown} -> ${on.crown} (${(on.crown / off.crown).toFixed(2)}x), changed ${changed}px, atlas ${JSON.stringify(on.stats)}`);
  } finally { await b.close(); }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
