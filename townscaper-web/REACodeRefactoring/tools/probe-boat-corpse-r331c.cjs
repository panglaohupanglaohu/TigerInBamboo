// r331 探针三：mixed 档在「复原原测时序」后 goreOff 不再 −1 —— 定位是「尸体没进 mBody」还是「别的单位进/出了绘制集」。
// 只读：把 #draw 的三条过滤条件在页面里复算一遍，并列出尸体自己的标志位。
const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const out = {};
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    out.results = {};
    for (const grid of ['quad', 'mixed']) {
      await p.goto('http://localhost:8769/index.html?scene=badnorth&grid=' + grid);
      await p.waitForFunction(() => window.rea?.battle?.running, null, { timeout: 120000 });
      out.results[grid] = await p.evaluate(async () => {
        const T = await import('three');
        const b = rea.battle, v = rea.view;
        b.paused = true; b.t = 4; b.nextWave = 3; b.update(0);
        const boat = b.boats[0], u = boat.crew[0];
        b.group.position.set(2, 1, -3); b.group.rotation.y = .4; b.group.scale.setScalar(1.2); b.group.updateMatrixWorld(true);
        const arrow = (target, x, y, z) => {
          const mesh = new T.Object3D(); b.group.add(mesh);
          const a = { mesh, t: 1, dur: 1, from: [x, y, z], to: [x, y, z], shot: { v: 3, th: Math.PI / 2 }, target, stuck: false };
          b.arrows.push(a); b.update(0); return a;
        };
        u.hp = 1; arrow(u, u.x, u.y + .08, u.z);
        arrow({ dead: true }, boat.x, boat.mesh.position.y + .12, boat.z);
        b.paused = false; for (let i = 0; i < 24; i++) b.update(1 / 30); b.paused = true;
        // 复算 #draw 的过滤：sink 掉的、goreOff 下的尸体都 continue
        const DROWN_SINK_SEC = 3.5;
        const drawn = (goreOff) => b.units.filter((x) => !(x.drown && x.drown.t > DROWN_SINK_SEC) && !(x.dead && goreOff && !x.drown));
        const before = { n: drawn(false).length, count: b.mBody.count, corpseIdx: drawn(false).indexOf(u) };
        v.goreOff = true; b.update(0);
        const after = { n: drawn(true).length, count: b.mBody.count, corpseIdx: drawn(true).indexOf(u) };
        const flags = {
          dead: u.dead, drownT: u.drown?.t ?? null, onBoat: !!u.onBoat, hasAnchor: !!u.corpseAnchor,
          spriteBatch: !!b.spriteBatch.enabled, units: b.units.length,
          deadUnits: b.units.filter((x) => x.dead).length,
          sunkUnits: b.units.filter((x) => x.drown && x.drown.t > DROWN_SINK_SEC).length,
          boatState: boat.state, boatT: boat.t, crew: boat.crew.length,
          corpseAnchorEquals: u.corpseAnchor ? true : false,
        };
        v.goreOff = false; b.update(0);
        return { before, after, flags, restoreCount: b.mBody.count };
      });
    }
  } finally {
    await browser.close().catch(() => {});
  }
  fs.writeFileSync('artifacts/coverage/probe-boat-corpse-r331c.json', JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
