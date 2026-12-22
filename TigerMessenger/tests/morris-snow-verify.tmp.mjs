// 综合验证：①限高 8 层（连点 10 次应停 8）②地形积雪实景 ③基座平台雪色诊断（法线+顶点色+特写）
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/panglaohu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(HERE, '..', 'artifacts', 'morris-snow-verify-' + new Date().toISOString().replace(/[-:.]/g, '').slice(0, 15) + 'Z');
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--mute-audio', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 960 } })).newPage();
const report = { errors: [] };
page.on('pageerror', (e) => report.errors.push('pageerror: ' + e.message));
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
  await page.waitForTimeout(600);
  const activated = await frame.evaluate(async () => {
    const build = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === '构建' || x.textContent.includes('构建'));
    if (build) build.click();
    await new Promise((r) => setTimeout(r, 900));
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('开始建城'));
    if (!b) return 'toggle-not-found';
    b.click();
    return b.textContent;
  });
  report.activated = activated;
  await page.waitForTimeout(1200);
  await page.addStyleTag({ content: `
#system-workshop,#system-workshop :has(#game){display:contents!important;visibility:visible!important;content-visibility:visible!important}
#system-workshop :not(:has(#game)):not(#game){visibility:hidden!important}
#game{visibility:visible!important;position:fixed!important;inset:0!important;display:block!important;height:100dvh!important;width:100vw!important;z-index:2147483645!important;opacity:1!important;border:0!important}` });
  const setup = await frame.evaluate(() => import('./src/world/morrisViewer.js').then(({ morrisViewer: v }) => {
    const island = __tm.scene.getObjectByName('morris-brocade-flower-island');
    island.updateWorldMatrix(true, true);
    const V3 = v.camera.position.constructor;
    const eye = island.localToWorld(new V3(26, 12, 26));
    const tgt = island.localToWorld(new V3(4, 2, 2));
    v.planetCamera = null;
    v.applyTownCamera = () => {
      v.camera.position.copy(eye); v.camera.up.copy(eye.clone().normalize()); v.camera.lookAt(tgt);
      v.camera.fov = 50; v.camera.near = .1; v.camera.far = Math.max(v.camera.far, 2400);
      v.camera.updateProjectionMatrix(); v.camera.updateMatrixWorld(true);
    };
    v.applyTownCamera();
    const p = island.localToWorld(new V3(10, 2, 6));
    const ndc = p.project(v.camera);
    const canvas = [...document.querySelectorAll('canvas')].sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
    const rect = canvas.getBoundingClientRect();
    return { x: rect.left + (ndc.x + 1) / 2 * rect.width, y: rect.top + (1 - ndc.y) / 2 * rect.height };
  }));
  const frameEl = await page.$('#game');
  const box = await frameEl.boundingBox();
  const cx = box.x + setup.x, cy = box.y + setup.y;
  // 连点 10 次：8 层限高应停在 8
  for (let i = 0; i < 10; i++) { await page.mouse.click(cx, cy); await page.waitForTimeout(320); }
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(out, 'after-10-clicks.png') });
  const saved = await frame.evaluate(() => import('./src/world/morrisViewer.js').then(({ morrisViewer: v }) => v.sceneVersion?.().data || localStorage.getItem('morris-townscaper-refactor-v1')));
  fs.writeFileSync(path.join(out, 'save.txt'), saved || '');
  // 顶面法线诊断：基座平台/屋顶区域的顶点法线分布
  const diag = await frame.evaluate(() => {
    const stage = globalThis.__tmMorrisStage;
    const geo = stage?.mesh?.geometry;
    if (!geo) return { error: 'no geo' };
    const pos = geo.attributes.position, nor = geo.attributes.normal;
    if (!pos || !pos.count) return { error: 'empty', count: pos?.count };
    // 顶面（法线朝上）与高度分桶
    const buckets = {};
    for (let k = 0; k < pos.count; k += 3) {
      const ny = nor.getY(k), y = pos.getY(k);
      const key = y < 0.2 ? 'plinth-sub' : y < 0.62 ? 'plinth-mid' : y < 1.0 ? 'lv1-top' : y < 2 ? 'lv2' : 'high';
      buckets[key] ??= { n: 0, upSum: 0, upMax: 0 };
      buckets[key].n++; buckets[key].upSum += ny; buckets[key].upMax = Math.max(buckets[key].upMax, ny);
    }
    for (const b of Object.values(buckets)) b.upAvg = +(b.upSum / b.n).toFixed(3);
    return { count: pos.count, buckets };
  });
  report.diag = diag;
  // 基座特写相机：低角度看水线平台
  await frame.evaluate(() => import('./src/world/morrisViewer.js').then(({ morrisViewer: v }) => {
    const island = __tm.scene.getObjectByName('morris-brocade-flower-island');
    const V3 = v.camera.position.constructor;
    const eye = island.localToWorld(new V3(16, 4.5, 12));
    const tgt = island.localToWorld(new V3(10, 1.2, 6));
    v.applyTownCamera = () => {
      v.camera.position.copy(eye); v.camera.up.copy(eye.clone().normalize()); v.camera.lookAt(tgt);
      v.camera.fov = 42; v.camera.near = .1; v.camera.far = Math.max(v.camera.far, 2400);
      v.camera.updateProjectionMatrix(); v.camera.updateMatrixWorld(true);
    };
  }));
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(out, 'plinth-closeup.png') });
  // 地形积雪广角：拉高看全岛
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
  await page.screenshot({ path: path.join(out, 'terrain-snow-wide.png') });
  report.pass = true;
} catch (e) { report.failure = e.message; console.log('FAIL', e.message); }
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify({ out, pass: report.pass, diag: report.diag, errors: report.errors.slice(0, 2) }));
await browser.close();
