/* 1699038611125985317 · 层理四类视图（页内入口 + 运行验收）
 * 片内与成品交替的四档：光照成品 / 无光贴图 / 单通道（红黑）/ 族群假彩色（红黄）+ 俯视机位。
 * 本轮补的是**页面入口**（`?view=` 四档 + 机位档）与 GPU 读数，不改层理公式与几何。
 * 判据：各档掩码像素真的分得开（不是整幅一个颜色）、同状态噪声 0、World/几何零变动。
 */
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const reports = [], errors = [];
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await p.goto('http://localhost:8769/sediment.html');
    await p.waitForFunction(() => window.sedimentReview?.api?.view?.worldMesh?.geometry?.attributes?.aField?.count > 0, null, { polling: 100 });

    const report = await p.evaluate(async () => {
      const { world, view } = window.sedimentReview.api;
      const THREE = await document.querySelector('iframe').contentWindow.eval("import('three')");
      const geo = view.worldMesh.geometry;
      const positions = geo.attributes.position.array.slice(), version = world.version;
      const target = new THREE.WebGLRenderTarget(320, 240), renderer = view.renderer, old = renderer.getRenderTarget();
      const draw = () => {
        renderer.setRenderTarget(target); renderer.render(view.scene, view.camera);
        const a = new Uint8Array(320 * 240 * 4); renderer.readRenderTargetPixels(target, 0, 0, 320, 240, a); return a;
      };
      const cls = a => {
        let red = 0, black = 0, yellow = 0, other = 0;
        for (let i = 0; i < a.length; i += 4) {
          const r = a[i], g = a[i + 1], bl = a[i + 2];
          if (r > 150 && g < 95 && bl < 95) red++;
          else if (r < 45 && g < 45 && bl < 45) black++;
          else if (r > 195 && g > 160 && bl < 130) yellow++;
          else other++;
        }
        return { red, black, yellow, other };
      };
      const diff = (x, y) => { let n = 0; for (let i = 0; i < x.length; i += 4) if (x[i] !== y[i] || x[i + 1] !== y[i + 1] || x[i + 2] !== y[i + 2]) n++; return n; };
      // 档位顺序：lit → unlit → channel → family，再回 lit（回位必须逐位相同）
      const shots = {};
      try {
        window.sedimentReview.stage('lit'); shots.lit = draw();
        const litAgain = draw();
        window.sedimentReview.stage('unlit'); shots.unlit = draw();
        window.sedimentReview.stage('channel'); shots.channel = draw();
        const chanStats = window.sedimentReview.stats();
        window.sedimentReview.stage('family'); shots.family = draw();
        const famStats = window.sedimentReview.stats();
        window.sedimentReview.stage('lit'); const back = draw();
        // 俯视机位
        document.querySelector('#cam').value = 'top'; window.sedimentReview.apply(); const topStats = window.sedimentReview.stats();
        const top = draw();
        document.querySelector('#cam').value = 'orbit'; window.sedimentReview.apply();
        const backCam = window.sedimentReview.stats();
        const cLit = cls(shots.lit), cUnlit = cls(shots.unlit), cChan = cls(shots.channel), cFam = cls(shots.family);
        if (!(cChan.red > 800 && cChan.black > 800)) throw Error('channel view mask not separated ' + JSON.stringify(cChan));
        if (!(cFam.red > 400 && cFam.yellow > 400)) throw Error('family view mask not separated ' + JSON.stringify(cFam));
        if (chanStats.debug !== 1 || chanStats.textureOnly < .5) throw Error('channel uniforms wrong ' + JSON.stringify(chanStats));
        if (famStats.debug !== 2) throw Error('family uniform wrong');
        if (topStats.pitch < 1.4 || Math.abs(backCam.pitch - topStats.pitch) < .01) throw Error('camera preset not applied/reverted');
        if (diff(litAgain, shots.lit) !== 0) throw Error('same-state noise ' + diff(litAgain, shots.lit));
        if (diff(back, shots.lit) !== 0) throw Error('lit view not restored ' + diff(back, shots.lit));
        if (world.version !== version || view.worldMesh.geometry !== geo) throw Error('World changed');
        if (positions.some((v, i) => v !== geo.attributes.position.array[i])) throw Error('geometry mutated');
        return {
          version, camera: { orbitPitch: backCam.pitch, topPitch: topStats.pitch, distance: topStats.distance },
          lit: cLit, unlit: cUnlit, channel: cChan, family: cFam,
          changed: { lit_vs_unlit: diff(shots.lit, shots.unlit), lit_vs_channel: diff(shots.lit, shots.channel), lit_vs_family: diff(shots.lit, shots.family), orbit_vs_top: diff(shots.family, top) },
          noise: diff(litAgain, shots.lit), restore: diff(back, shots.lit),
          uniforms: { channel: chanStats, family: famStats, top: topStats },
        };
      } finally { renderer.setRenderTarget(old); target.dispose(); }
    });

    for (const [name, sel] of [['lit', 'lit'], ['unlit', 'unlit'], ['channel', 'channel'], ['family', 'family']]) {
      await p.evaluate(n => window.sedimentReview.stage(n), sel);
      await p.waitForTimeout(220);
      await p.screenshot({ path: `artifacts/coverage/sediment-views-r287-${name}.png`, fullPage: true });
    }
    await p.evaluate(() => { document.querySelector('#view').value = 'family'; document.querySelector('#cam').value = 'top'; window.sedimentReview.apply(); });
    await p.waitForTimeout(220);
    await p.screenshot({ path: 'artifacts/coverage/sediment-views-r287-family-top.png', fullPage: true });

    reports.push(report);
    if (errors.length) throw Error(errors.join('\n'));
    fs.writeFileSync('artifacts/coverage/sediment-views-r287.json', JSON.stringify({ reports, errors }, null, 2));
    console.log('PASS strata four views: channel/family masks separated, camera preset, zero noise/restore, World untouched');
    console.log(JSON.stringify(reports, null, 1));
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
