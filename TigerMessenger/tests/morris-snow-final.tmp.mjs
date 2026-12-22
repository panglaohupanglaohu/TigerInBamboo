// 雪色终验：地形绕序修复后广角 + 平台盖面数值/特写（程序化建 3x3 平台确保有盖面）
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/panglaohu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(HERE, '..', 'artifacts', 'morris-snow-final-' + new Date().toISOString().replace(/[-:.]/g, '').slice(0, 15) + 'Z');
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--mute-audio', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 960 } })).newPage();
const report = { errors: [], consoleErrs: [] };
page.on('pageerror', (e) => report.errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') report.consoleErrs.push(m.text().slice(0, 200)); });
await page.route(/(localhost:8931)/, (r) => r.continue());
await page.route((url) => !url.host.includes('localhost'), (r) => r.abort());
try {
  await page.goto('http://localhost:8931/TigerMessenger/pipeline.html#scene');
  await page.waitForFunction(() => document.querySelector('#connection')?.textContent.includes('游戏已连接'), {}, { timeout: 300000 });
  await page.locator('#scene').selectOption('morris-lake');
  await page.evaluate(() => {
    const url = new URL('index.html', location.href);
    for (const [k, v] of Object.entries({ dev: '1', authoringEmbed: '1', citadelRuntime: '1' })) url.searchParams.set(k, v);
    document.querySelector('#game').src = url.href;
  });
  await page.waitForTimeout(2500);
  const frame = page.frames().find((f) => f.url().includes('index.html'));
  await frame.waitForFunction(() => globalThis.__tmStartup?.status === 'ready', null, { timeout: 300000 });
  await frame.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('开始送信')); if (b) b.click(); });
  await page.waitForTimeout(800);
  // 程序化建 3x3 平台 + 角上一根柱，强制重建
  report.build = await frame.evaluate(async () => {
    const stage = globalThis.__tmMorrisStage;
    if (!stage) return 'no stage';
    const world = stage.worldMesh.world || stage.worldMesh._world || null;
    // 找 world 引用
    let W = world;
    if (!W) { for (const k of Object.keys(stage.worldMesh)) if (stage.worldMesh[k]?.cells) { W = stage.worldMesh[k]; break; } }
    if (!W || !W.cells) return 'no world';
    // 湖心附近的空格：用网格索引
    const cells = W.cells.filter((c) => Math.hypot(c.cx - 3, c.cz - 2) < 3.2).slice(0, 9);
    let n = 0;
    for (const c of cells) { W.setSolid(c, 1, true); n++; }
    if (cells[0]) { W.setSolid(cells[0], 2, true); W.setSolid(cells[0], 3, true); }
    W.touch?.();
    // 触发重建
    stage.update?.(0.01);
    return { built: n, worldRef: 'ok' };
  });
  await page.waitForTimeout(1500);
  await frame.evaluate(() => { try { globalThis.__tmMorrisStage.update(0.02); } catch {} });
  await page.waitForTimeout(1200);
  // 平台盖面顶点采样：水平面朝上程度分布 + 颜色
  report.caps = await frame.evaluate(() => {
    const stage = globalThis.__tmMorrisStage;
    const geo = stage.mesh.geometry;
    const pos = geo.attributes.position, nor = geo.attributes.normal, col = geo.attributes.color;
    if (!pos?.count) return { error: 'empty geo' };
    let up1 = 0, up0 = 0, total = 0;
    const samples = [];
    for (let k = 0; k < pos.count; k += 2) {
      const ny = nor.getY(k), y = pos.getY(k);
      if (y > 0.44 && y < 0.56) {  // level-1 盖面高度（层高 0.5）
        total++;
        if (ny > 0.9) up1++; else if (ny < 0.3) up0++;
        if (samples.length < 10) samples.push({ y: +y.toFixed(2), ny: +ny.toFixed(2), rgb: [col.getX(k), col.getY(k), col.getZ(k)].map(v => +v.toFixed(2)) });
      }
    }
    return { lv1verts: total, up90: up1, flatLow: up0, samples };
  });
  // 平台特写相机
  await page.addStyleTag({ content: `
#system-workshop,#system-workshop :has(#game){display:contents!important;visibility:visible!important;content-visibility:visible!important}
#system-workshop :not(:has(#game)):not(#game){visibility:hidden!important}
#game{visibility:visible!important;position:fixed!important;inset:0!important;display:block!important;height:100dvh!important;width:100vw!important;z-index:2147483645!important;opacity:1!important;border:0!important}` });
  await frame.evaluate(() => import('./src/world/morrisViewer.js').then(({ morrisViewer: v }) => {
    const island = __tm.scene.getObjectByName('morris-brocade-flower-island');
    island.updateWorldMatrix(true, true);
    const V3 = v.camera.position.constructor;
    const eye = island.localToWorld(new V3(10, 8, 9));
    const tgt = island.localToWorld(new V3(3, 1.2, 2));
    v.planetCamera = null;
    v.applyTownCamera = () => {
      v.camera.position.copy(eye); v.camera.up.copy(eye.clone().normalize()); v.camera.lookAt(tgt);
      v.camera.fov = 40; v.camera.near = .1; v.camera.far = Math.max(v.camera.far, 2400);
      v.camera.updateProjectionMatrix(); v.camera.updateMatrixWorld(true);
    };
  }));
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(out, 'platform-closeup.png') });
  // 地形广角
  await frame.evaluate(() => import('./src/world/morrisViewer.js').then(({ morrisViewer: v }) => {
    const island = __tm.scene.getObjectByName('morris-brocade-flower-island');
    const V3 = v.camera.position.constructor;
    const eye = island.localToWorld(new V3(40, 42, 40));
    const tgt = island.localToWorld(new V3(0, 3, 0));
    v.applyTownCamera = () => {
      v.camera.position.copy(eye); v.camera.up.copy(eye.clone().normalize()); v.camera.lookAt(tgt);
      v.camera.fov = 46; v.camera.near = .1; v.camera.far = Math.max(v.camera.far, 2400);
      v.camera.updateProjectionMatrix(); v.camera.updateMatrixWorld(true);
    };
  }));
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(out, 'terrain-wide.png') });
  report.pass = true;
} catch (e) { report.failure = e.message; console.log('FAIL', e.message); }
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify({ out, pass: report.pass, build: report.build, caps: report.caps && { lv1verts: report.caps.lv1verts, up90: report.caps.up90, flatLow: report.caps.flatLow }, errs: report.consoleErrs.slice(0, 2) }));
await browser.close();
