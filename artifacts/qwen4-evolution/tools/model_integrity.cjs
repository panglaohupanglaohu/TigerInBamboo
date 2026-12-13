/**
 * Pre-promotion hard gate: multi-view / multi-action tiger model shots.
 * Usage: node model_integrity.cjs <url> <tag>
 */
const { chromium } = require('/Users/panglaohu/Downloads/GenAIWorkPipeline/envs/rea-tests/node_modules/playwright');
const fs = require('fs');
const path = require('path');

const url = process.argv[2] || 'http://localhost:8931/frontend/tiger.html';
const tag = process.argv[3] || 'live';
const OUT = path.join(__dirname, '../shots/model-integrity');
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e.message || e)));

  await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => window.__dbg?.tiger, { timeout: 120000 });
  await p.waitForTimeout(4000);

  const shots = [];
  async function shot(name) {
    const file = path.join(OUT, `${tag}-${name}.png`);
    await p.screenshot({ path: file });
    shots.push(name);
    return file;
  }

  async function placeCam(mode) {
    await p.evaluate((mode) => {
      const d = window.__dbg;
      const g = d.tiger.group;
      const px = g.position.x, py = g.position.y, pz = g.position.z;
      // forward from quaternion (local +Z)
      const q = g.quaternion;
      const fx = 2 * (q.x * q.z + q.w * q.y);
      const fy = 2 * (q.y * q.z - q.w * q.x);
      const fz = 1 - 2 * (q.x * q.x + q.y * q.y);
      // right from quaternion (local +X)
      const rx = 1 - 2 * (q.y * q.y + q.z * q.z);
      const ry = 2 * (q.x * q.y + q.w * q.z);
      const rz = 2 * (q.x * q.z - q.w * q.y);
      const fl = Math.hypot(fx, fy, fz) || 1;
      const rl = Math.hypot(rx, ry, rz) || 1;
      const fX = fx / fl, fY = fy / fl, fZ = fz / fl;
      const rX = rx / rl, rY = ry / rl, rZ = rz / rl;
      let ex, ey, ez;
      if (mode === 'side') { ex = px + rX * 8; ey = py + 3.2; ez = pz + rZ * 8; }
      else if (mode === 'front') { ex = px + fX * 9; ey = py + 3.0; ez = pz + fZ * 9; }
      else if (mode === 'oblique') { ex = px + rX * 6 - fX * 5; ey = py + 4.0; ez = pz + rZ * 6 - fZ * 5; }
      else if (mode === 'rear') { ex = px - fX * 8; ey = py + 3.5; ez = pz - fZ * 8; }
      else { ex = px; ey = py + 12; ez = pz + 14; }
      if (d.director) d.director.preset = 'panorama';
      document.querySelectorAll('#camera-presets .preset').forEach((b) => b.classList.remove('active'));
      d.controls.enabled = false;
      d.camera.position.set(ex, ey, ez);
      d.controls.target.set(px, py + 1.2, pz);
      d.camera.lookAt(d.controls.target);
      d.camera.updateMatrixWorld(true);
    }, mode);
    await p.waitForTimeout(700);
  }

  async function forceAction(kind) {
    await p.evaluate((kind) => {
      const t = window.__dbg.tiger;
      if (!t) return;
      const g = t.group;
      const q = g.quaternion;
      const fx = 2 * (q.x * q.z + q.w * q.y);
      const fy = 2 * (q.y * q.z - q.w * q.x);
      const fz = 1 - 2 * (q.x * q.x + q.y * q.y);
      const fl = Math.hypot(fx, fy, fz) || 1;
      const fX = fx / fl, fY = fy / fl, fZ = fz / fl;
      if (kind === 'walk') {
        t.state = '巡游'; t._hunt = null;
        if (t.speedCur != null) t.speedCur = 1.4;
        if (t.targetSpeed != null) t.targetSpeed = 1.6;
      } else if (kind === 'run') {
        t.state = '接近'; t._hunt = null;
        if (t.speedCur != null) t.speedCur = 4.8;
        if (t.targetSpeed != null) t.targetSpeed = 5.5;
      } else if (kind === 'pounce') {
        const from = { x: g.position.x, y: g.position.y, z: g.position.z };
        const leapTo = { x: from.x + fX * 12, y: from.y, z: from.z + fZ * 12 };
        // Prefer real Vector3 if available on group.position
        const From = g.position.clone();
        const Leap = g.position.clone(); Leap.x = leapTo.x; Leap.y = leapTo.y; Leap.z = leapTo.z;
        t._hunt = {
          stage: 'pounce',
          from: From,
          leapTo: Leap,
          t0: performance.now() / 1000,
          dur: 0.85,
          caught: false,
        };
        t.state = '飞扑';
      } else if (kind === 'land') {
        if (t._hunt) t._hunt.t0 = performance.now() / 1000 - (t._hunt.dur || 0.85) * 0.92;
      }
    }, kind);
    await p.waitForTimeout(kind === 'pounce' ? 400 : 900);
  }

  await forceAction('walk');
  for (const m of ['side', 'front', 'oblique', 'rear']) {
    await placeCam(m);
    await shot(`walk-${m}`);
  }

  await forceAction('run');
  await placeCam('side'); await shot('run-side');
  await placeCam('oblique'); await shot('run-oblique');

  await forceAction('pounce');
  await placeCam('side'); await shot('pounce-side');
  await placeCam('oblique'); await shot('pounce-oblique');
  await placeCam('front'); await shot('pounce-front');

  await forceAction('land');
  await placeCam('side'); await shot('land-side');

  await p.evaluate(() => document.querySelector('[data-preset=follow]')?.click());
  await p.waitForTimeout(2500); await shot('preset-follow');
  await p.evaluate(() => document.querySelector('[data-preset=stream]')?.click());
  await p.waitForTimeout(2000); await shot('preset-stream');
  await p.evaluate(() => document.querySelector('[data-preset=panorama]')?.click());
  await p.waitForTimeout(1500); await shot('preset-panorama');

  const diag = await p.evaluate(() => {
    const d = window.__dbg; const t = d.tiger; const c = d.cub;
    let bones = 0, skinned = 0;
    t.group.traverse((o) => { if (o.isBone) bones++; if (o.isSkinnedMesh) skinned++; });
    return {
      tigerState: t.state,
      tigerScale: t.group.scale.x,
      cubScale: c ? c.group.scale.x : null,
      dist: c ? +c.group.position.distanceTo(t.group.position).toFixed(2) : null,
      bones, skinned,
      href: location.href,
    };
  });

  const report = {
    tag, url, at: new Date().toISOString(), shots, shotDir: OUT, diag,
    errors: errs.filter((e) => !/404/.test(e)).slice(0, 8),
  };
  fs.writeFileSync(path.join(OUT, `${tag}-report.json`), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  await b.close();
})().catch((e) => { console.error(String(e && e.stack || e)); process.exit(1); });
