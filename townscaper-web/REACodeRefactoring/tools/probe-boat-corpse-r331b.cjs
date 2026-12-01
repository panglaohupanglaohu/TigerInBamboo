// r331 探针二：按 `boat-corpse-browser.cjs` 的**原始时序**复刻到 goreOff 那一步，把每一步的
// `mBody.count` / `blood.visible` / `units.length` 都打出来 —— 用来分清「产品不隐藏尸体」还是「夹具自己把计数搞乱了」。
// 只读，不改码。
const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const out = { grids: {} };
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    for (const grid of ['quad', 'mixed']) {
      await p.goto('http://localhost:8769/index.html?scene=badnorth&grid=' + grid);
      await p.waitForFunction(() => window.rea?.battle?.running, null, { timeout: 120000 });
      out.grids[grid] = await p.evaluate(async () => {
        const T = await import('three');
        const b = rea.battle, v = rea.view;
        const trace = [];
        const snap = (tag) => trace.push({ tag, body: b.mBody.count, blood: b.blood.visible, units: b.units.length, dead: b.units.filter((u) => u.dead).length, goreOff: !!v.goreOff });

        b.paused = true; b.t = 4; b.nextWave = 3; b.update(0);
        const boat = b.boats[0], u = boat.crew[0];
        b.group.position.set(2, 1, -3); b.group.rotation.y = .4; b.group.scale.setScalar(1.2); b.group.updateMatrixWorld(true);
        const arrow = (target, x, y, z) => {
          const mesh = new T.Object3D(); b.group.add(mesh);
          const a = { mesh, t: 1, dur: 1, from: [x, y, z], to: [x, y, z], shot: { v: 3, th: Math.PI / 2 }, target, stuck: false };
          b.arrows.push(a); b.update(0); return a;
        };
        snap('init');
        u.hp = 1; arrow(u, u.x, u.y + .08, u.z);
        snap('death');
        // missed arrow → attaches to boat
        const a = arrow({ dead: true }, boat.x, boat.mesh.position.y + .12, boat.z);
        snap('arrowAttached');
        b.paused = false; for (let i = 0; i < 24; i++) b.update(1 / 30); b.paused = true;
        snap('after24');
        const before = b.mBody.count;
        v.goreOff = true; b.update(0);
        snap('goreOff');
        const res = { before, after: b.mBody.count, expect: before - 1, blood: b.blood.visible, trace };
        v.goreOff = false; b.update(0);
        snap('restore');
        return res;
      });
    }
    out.errors = errs;
  } finally {
    await browser.close().catch(() => {});
  }
  fs.writeFileSync('artifacts/coverage/probe-boat-corpse-r331b.json', JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
