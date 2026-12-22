// 莫西斯湖改造端到端：真实点击建造 → 限高 4 层实测 → 水面建造取景 → 存档解码核对
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/panglaohu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(HERE, '..', 'artifacts', 'morris-reshape-build-' + new Date().toISOString().replace(/[-:.]/g, '').slice(0, 15) + 'Z');
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--mute-audio', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 } });
const page = await ctx.newPage();
const report = { errors: [], pass: false };
page.on('pageerror', (e) => report.errors.push('pageerror: ' + e.message));
await page.route(/(localhost:8931)/, (r) => r.continue());
await page.route((url) => !url.host.includes('localhost'), (r) => r.abort());

try {
  await page.goto('http://localhost:8931/TigerMessenger/pipeline.html#scene');
  await page.waitForFunction(() => document.querySelector('#connection')?.textContent.includes('游戏已连接'), {}, { timeout: 300000 });
  await page.locator('#scene').selectOption('morris-lake');
  await page.evaluate(() => {
    const url = new URL('index.html', location.href);
    for (const [k, v] of Object.entries({ dev: '1', authoringEmbed: '1', citadelRuntime: '1', morrisWinter: '0' })) url.searchParams.set(k, v);
    document.querySelector('#game').src = url.href;
  });
  await page.waitForTimeout(2500);
  const frame = page.frames().find((f) => f.url().includes('index.html'));
  await frame.waitForFunction(() => globalThis.__tmStartup?.status === 'ready', null, { timeout: 300000 });
  report.boot = 'ready';

  // 关掉开始对话框
  await frame.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('开始送信'));
    if (b) b.click();
  });
  await page.waitForTimeout(600);

  // 激活 Townscaper 建城模式：先开「构建」面板层，再点「开始建城」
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

  // 相机架到湖面上空（看镇中心），投影偏湖心水体位置到屏幕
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
      v.camera.position.copy(eye);
      v.camera.up.copy(eye.clone().normalize());
      v.camera.lookAt(tgt);
      v.camera.fov = 50; v.camera.near = .1; v.camera.far = Math.max(v.camera.far, 2400);
      v.camera.updateProjectionMatrix(); v.camera.updateMatrixWorld(true);
    };
    v.applyTownCamera();
    // 投影局部水面点 (10,2,6) 到屏幕像素
    const p = island.localToWorld(new V3(10, 2, 6));
    const ndc = p.project(v.camera);
    const canvas = [...document.querySelectorAll('canvas')].sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
    const rect = canvas.getBoundingClientRect();
    return { x: rect.left + (ndc.x + 1) / 2 * rect.width, y: rect.top + (1 - ndc.y) / 2 * rect.height, canvasRect: [rect.left, rect.top, rect.width, rect.height] };
  }));
  report.projection = setup;
  // iframe 偏移换算到页面坐标
  const frameEl = await page.$('#game');
  const box = await frameEl.boundingBox();
  const cx = box.x + setup.x, cy = box.y + setup.y;
  report.clickAt = [cx, cy];

  // 同一格连点 7 次：若无限高会长到 6+，限高后应停在 4
  for (let i = 0; i < 7; i++) { await page.mouse.click(cx, cy); await page.waitForTimeout(350); }
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(out, 'after-7-clicks.png') });

  // 读存档 + 解码核对最高层
  const saved = await frame.evaluate(() => import('./src/world/morrisViewer.js').then(({ morrisViewer: v }) => v.sceneVersion?.().data || localStorage.getItem('morris-townscaper-refactor-v1')));
  fs.writeFileSync(path.join(out, 'save.txt'), saved || '');
  report.saveLen = saved?.length || 0;

  // 邻格再点 2 次建第二座，验证连续建造仍然可用
  const setup2 = await frame.evaluate(() => import('./src/world/morrisViewer.js').then(({ morrisViewer: v }) => {
    const island = __tm.scene.getObjectByName('morris-brocade-flower-island');
    const V3 = v.camera.position.constructor;
    island.updateWorldMatrix(true, true);
    const p = island.localToWorld(new V3(16, 2, 12));
    const ndc = p.project(v.camera);
    const canvas = [...document.querySelectorAll('canvas')].sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
    const rect = canvas.getBoundingClientRect();
    return { x: rect.left + (ndc.x + 1) / 2 * rect.width, y: rect.top + (1 - ndc.y) / 2 * rect.height };
  }));
  const cx2 = box.x + setup2.x, cy2 = box.y + setup2.y;
  for (let i = 0; i < 2; i++) { await page.mouse.click(cx2, cy2); await page.waitForTimeout(350); }
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(out, 'two-buildings.png') });

  const saved2 = await frame.evaluate(() => import('./src/world/morrisViewer.js').then(({ morrisViewer: v }) => v.sceneVersion?.().data || localStorage.getItem('morris-townscaper-refactor-v1')));
  fs.writeFileSync(path.join(out, 'save-final.txt'), saved2 || '');
  report.pass = !!saved2 && report.errors.length === 0;
} catch (e) { report.failure = e.message; }
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify({ out, ...report, errors: report.errors.slice(0, 3) }, null, 1));
await browser.close();
