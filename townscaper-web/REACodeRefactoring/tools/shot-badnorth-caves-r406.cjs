// shot-badnorth-caves-r406.cjs — 只读截图：北境洞穴档（?bncaves=3&cavelight=1）整岛视角
// 目的：给 `906416813810049025`（洞口/洞内变暗）留一张可 ViewImage 的实拍，不跑判据。
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const p = await browser.newPage({ viewport: { width: 1120, height: 800 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  try {
    await p.goto('http://127.0.0.1:8769/index.html?scene=badnorth&grid=quad&bncaves=3&cavelight=1', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.rea?.view?.camera, null, { timeout: 120000 });
    // 整岛外视角：拉到能看见整座岛，俯角抬高一点
    const info = await p.evaluate(async () => {
      const w = rea.world, v = rea.view;
      const land = w.cells.filter((c) => w.top(c) > 0);
      const cx = land.reduce((a, c) => a + c.cx, 0) / land.length;
      const cz = land.reduce((a, c) => a + c.cz, 0) / land.length;
      v.target.set(cx, 1.2, cz);
      v.yaw = 0.9; v.pitch = 0.52; v.distance = 26;
      v.updateCamera();
      const cav = (w.bnCaves ?? []).map((c) => ({ f: c.f, n: c.n, through: !!c.through }));
      return { caves: cav.length, detail: cav, caveLight: !!w.caveLight, cells: w.cells.length };
    });
    await p.waitForTimeout(1200);
    const dir = path.resolve(__dirname, '../artifacts/coverage');
    fs.writeFileSync(path.join(dir, 'bncaves-r406.png'), await p.screenshot());
    // 第二张：贴到第一个洞口正面（洞轴两端都在 tunnels[i].cells 里）
    const mouth = await p.evaluate(() => {
      const w = rea.world, v = rea.view;
      const t = w.caveLight?.tunnels?.[0];
      if (!t) return null;
      const id = t.cells[0], c = w.cells[id];
      const land = w.cells.filter((x) => w.top(x) > 0);
      const cx = land.reduce((a, x) => a + x.cx, 0) / land.length;
      const cz = land.reduce((a, x) => a + x.cz, 0) / land.length;
      const dx = c.cx - cx, dz = c.cz - cz, dl = Math.hypot(dx, dz) || 1;
      const nx = dx / dl, nz = dz / dl;
      const g = w.ground(c);
      v.target.set(c.cx, g * 0.5 - 0.2, c.cz);
      v.yaw = Math.atan2(nx, nz);
      v.pitch = 0.18;
      v.distance = 7.5;
      v.updateCamera();
      return { cell: id, cx: +c.cx.toFixed(2), cz: +c.cz.toFixed(2), ground: g, cells: t.cells.length, floor: t.floor, mouths: t.mouthCount };
    });
    await p.waitForTimeout(1200);
    fs.writeFileSync(path.join(dir, 'bncaves-r406-mouth.png'), await p.screenshot());
    console.log(JSON.stringify({ ...info, mouth, errors }, null, 1));
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
