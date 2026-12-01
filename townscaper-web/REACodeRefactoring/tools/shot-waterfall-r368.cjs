// r362 运行验收截图：北境岛落崖河（?waterfall=2）近景，看壁龛拱肩是否压在崖唇下方。
// 只截图 + 打印定位读数，不做断言。
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const p = await b.newPage({ viewport: { width: 1100, height: 800 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  try {
    await p.goto('http://127.0.0.1:8769/index.html?scene=badnorth&waterfall=2', { timeout: 90000 });
    await p.waitForFunction(() => window.rea && rea.view && rea.world, null, { polling: 200, timeout: 90000 });
    await p.waitForTimeout(1200);
    const info = await p.evaluate(() => {
      const { world, view } = window.rea;
      const shape = view.worldMesh?.shape;
      const at = (pt, s) => (shape ? shape.at(pt, s) : [pt.x, pt.z]);
      let pick = null;
      for (const c of world.cells) {
        if (!world.river[c.id]) continue;
        const g = world.ground(c);
        for (let i = 0; i < c.n; i++) {
          const o = world.neighbor(c, i);
          if (!o) continue;
          const og = world.top(o);
          if (og >= g) continue;
          if (og > 0 && !world.river[o.id]) continue;
          pick = { c, i, g, og };
          break;
        }
        if (pick) break;
      }
      if (!pick) return { found: false };
      const { c, i, g, og } = pick;
      const a = c.pts[i], bb = c.pts[(i + 1) % c.n];
      const [ax, az] = at(a, g), [bx, bz] = at(bb, g);
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      const nx = mx - c.cx, nz = mz - c.cz, nl = Math.hypot(nx, nz) || 1;
      view.target.set(mx, (g * 0.5 + og * 0.5) / 2 - 0.02, mz);
      view.yaw = Math.atan2(nx / nl, nz / nl);      // 相机站到崖面正前方
      view.pitch = 0.04;
      view.distance = 3.4;
      view.updateCamera();
      return { found: true, cell: c.id, edge: i, g, og, target: [mx, (g * 0.5 + og * 0.5) / 2 - 0.02, mz], yaw: view.yaw };
    });
    console.log('locate', JSON.stringify(info));
    await p.waitForTimeout(900);
    // 口径 189：验收截图不许带右侧能力面板与底部进度条
    await p.evaluate(() => {
      for (const el of document.querySelectorAll('body > *')) {
        const t = (el.id || '') + ' ' + (el.className || '');
        if (/panel|hud|capab|progress|toolbar|topbar|dock/i.test(t)) el.style.display = 'none';
      }
    });
    await p.waitForTimeout(300);
    await p.screenshot({ path: 'artifacts/coverage/waterfall-scene-r368-close.png' });
    console.log('shot artifacts/coverage/waterfall-scene-r368-close.png');
  } finally {
    await b.close();
    if (errs.length) console.error('ERRORS', errs);
  }
})().catch((e) => { console.error(e); process.exit(1); });
