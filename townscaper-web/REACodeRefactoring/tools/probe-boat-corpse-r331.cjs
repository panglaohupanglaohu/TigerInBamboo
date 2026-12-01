// r331 探针：`boat-corpse-browser.cjs` 的红到底卡在哪一条语义 —— 只读数，不改码。
// 问三件事：① 船上单位死后，`mBody.count` 是否 -1（尸体进 body 实例）；② `goreOff=true` 后 body 是否让位；
// ③ 船离开时尸体/血污是否清掉（这条旧的已经在测，顺带读一遍）。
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
    const p = await browser.newPage({ viewport: { width: 1200, height: 800 } });
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    for (const grid of ['quad', 'mixed']) {
      await p.goto('http://localhost:8769/index.html?scene=badnorth&grid=' + grid);
      await p.waitForFunction(() => window.rea?.battle?.running, null, { timeout: 120000 });
      out.grids[grid] = await p.evaluate(async () => {
        const b = rea.battle, v = rea.view;
        b.paused = true; b.t = 4; b.nextWave = 3; b.update(0);
        const boat = b.boats[0], u = boat.crew[0];
        const before = { body: b.mBody.count, blood: b.blood.visible };
        u.hp = 1; u.dead = true; b.update(0);
        const afterDeath = { body: b.mBody.count, blood: b.blood.visible, inUnits: b.units.indexOf(u) };
        v.goreOff = true; b.update(0);
        const goreOff = {
          body: b.mBody.count, blood: b.blood.visible,
          unitStillInUnits: b.units.indexOf(u), deadFlag: u.dead,
          // 尸体是「单位格」还是「船上的装饰」：看 body 实例里有没有它
          bodyDeltaFromBefore: b.mBody.count - before.body,
          bodyDeltaFromDeath: b.mBody.count - afterDeath.body,
        };
        v.goreOff = false; b.update(0);
        const restore = { body: b.mBody.count, blood: b.blood.visible };
        return { before, afterDeath, goreOff, restore, crew: boat.crew.length, boats: b.boats.length };
      });
    }
    out.errors = errs;
  } finally {
    await browser.close().catch(() => {});
  }
  fs.writeFileSync('artifacts/coverage/probe-boat-corpse-r331.json', JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
