// 综合验证：悬浮修复数值 + 战役画面截图序列 + 全控制台告警捕获
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/panglaohu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(HERE, '..', 'artifacts', 'battle-verify-' + new Date().toISOString().replace(/[-:.]/g, '').slice(0, 15) + 'Z');
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--mute-audio', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 810 } })).newPage();
const report = { errors: [], warns: [] };
page.on('pageerror', (e) => report.errors.push(e.message));
page.on('console', (m) => { const t = m.text(); if ((m.type() === 'warning' || m.type() === 'error') && /shader|three|webgl|program|glsl/i.test(t)) report.warns.push(t.slice(0, 260)); });
await page.route(/(localhost:8931)/, (r) => r.continue());
await page.route((url) => !url.host.includes('localhost'), (r) => r.abort());
try {
  await page.goto('http://localhost:8931/TigerMessenger/pipeline.html#scene');
  await page.waitForFunction(() => document.querySelector('#connection')?.textContent.includes('游戏已连接'), {}, { timeout: 300000 });
  await page.locator('#scene').selectOption('apostles');
  await page.evaluate(() => {
    const url = new URL('index.html', location.href);
    for (const [k, v] of Object.entries({ dev: '1', authoringEmbed: '1', citadelRuntime: '1', battleAt: 'apostles' })) url.searchParams.set(k, v);
    document.querySelector('#game').src = url.href;
  });
  await page.waitForTimeout(2500);
  const frame = page.frames().find((f) => f.url().includes('index.html'));
  await frame.waitForFunction(() => globalThis.__tmStartup?.status === 'ready', null, { timeout: 300000 });
  await frame.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('开始送信'));
    if (b) b.click();
  });
  await frame.waitForFunction(() => globalThis.__tmBattleStage?.battle?.units?.length > 0, null, { timeout: 120000 });
  await page.waitForTimeout(6000);
  // 1) 悬浮修复数值验证：重放 visualOffset 新逻辑
  const floats = await frame.evaluate(() => {
    const st = globalThis.__tmBattleStage;
    const rows = [];
    for (const u of st.battle.units.filter((u) => !u.dead)) {
      const c = st.index.cellAt(u.x, u.z);
      if (!c) continue;
      const top = st.world.top(c); if (!top) continue;
      // 直接调真实 visualOffset 并比对地面
      const vo = st.view.visualOffset(u.x, u.z);
      const exact = st.exactAt?.(u.x, u.z), fine = st.fineAt?.(u.x, u.z), trueY = st.trueY.get(c.id);
      const ground = exact ?? fine ?? trueY;
      rows.push({
        x: +u.x.toFixed(2), z: +u.z.toFixed(2), team: u.team, uY: +u.y.toFixed(2),
        vo: +vo.toFixed(2), drawn: +(u.y + vo).toFixed(2),
        ground: ground == null ? null : +ground.toFixed(2),
        gap: ground == null ? null : +(u.y + vo - ground).toFixed(2),
        top, fine: fine == null ? null : +fine.toFixed(2), exact: exact == null ? null : +exact.toFixed(2), trueY: trueY == null ? null : +trueY.toFixed(2),
      });
    }
    return rows;
  });
  const bad = floats.filter((r) => r.gap != null && r.gap > 0.45);
  report.floats = { total: floats.length, bad: bad.length, badRows: bad.slice(0, 8), rows: floats.slice(0, 30) };
  console.log('floats', floats.length, 'bad>0.45:', bad.length, bad.slice(0, 3).map((r) => `(${r.x},${r.z})gap${r.gap}`));
  // 2) 游戏画面截图序列：当前视角 + 战役关注区
  await page.addStyleTag({ content: `
#system-workshop,#system-workshop :has(#game){display:contents!important;visibility:visible!important;content-visibility:visible!important}
#system-workshop :not(:has(#game)):not(#game){visibility:hidden!important}
#game{visibility:visible!important;position:fixed!important;inset:0!important;display:block!important;height:100dvh!important;width:100vw!important;z-index:2147483645!important;opacity:1!important;border:0!important}` });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(out, 'game-view-0.png') });
  // 相机拉到战场俯瞰（用 applyTownCamera 劫持技术）
  await frame.evaluate(() => import('./src/world/morrisViewer.js').then(({ morrisViewer: v }) => {
    const st = globalThis.__tmBattleStage;
    const focus = st.battle.units.find((u) => u.team === 0 && !u.dead);
    if (!focus) return;
    const w = st.toWorld(focus.x, focus.y, focus.z);
    v.planetCamera = null;
    const eye = w.clone().multiplyScalar(1.35);
    v.applyTownCamera = () => {
      v.camera.position.copy(eye); v.camera.up.copy(w.clone().normalize()); v.camera.lookAt(w);
      v.camera.fov = 50; v.camera.near = .1; v.camera.far = Math.max(v.camera.far, 2400);
      v.camera.updateProjectionMatrix(); v.camera.updateMatrixWorld(true);
    };
  }).catch(() => {}));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(out, 'game-view-battlefield.png') });
  console.log('shots done');
  report.pass = true;
} catch (e) { report.failure = e.message; console.log('FAIL', e.message); }
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify({ out, pass: report.pass, failure: report.failure, warns: report.warns.slice(0, 3), errors: report.errors.slice(0, 3) }));
await browser.close();
