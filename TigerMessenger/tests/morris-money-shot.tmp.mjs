// 收官构图：山侧近岸小镇群——基座出水、山体环抱（对标用户参考图）
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/panglaohu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(HERE, '..', 'artifacts', 'morris-money-' + new Date().toISOString().replace(/[-:.]/g, '').slice(0, 15) + 'Z');
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--mute-audio', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 960 } })).newPage();
const report = { errors: [] };
page.on('pageerror', (e) => report.errors.push(e.message));
await page.route(/(localhost:8931)/, (r) => r.continue());
await page.route((url) => !url.host.includes('localhost'), (r) => r.abort());
const gameCmd = (action, payload = {}) => page.evaluate(([a, pl]) => new Promise((res) => {
  const id = Math.random().toString(36).slice(2);
  const h = (e) => { if (e.data?.type === 'tm.pipeline.reply' && e.data.id === id) { removeEventListener('message', h); res(e.data.error ? { error: e.data.error } : e.data.result); } };
  addEventListener('message', h);
  document.querySelector('iframe').contentWindow.postMessage({ type: 'tm.pipeline.command', id, action: a, payload: pl }, location.origin);
  setTimeout(() => res({ timeout: true }), 30000);
}), [action, payload]);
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
  await gameCmd('apply', { version: 1, scene: 'morris-lake', goal: '收官构图', nodes: [{ id: 'water.surface', enabled: true }, { id: 'light.time', enabled: true }, { id: 'weather.atmosphere', enabled: true }], settings: { waves: true, reflection: true, time: 'day', fog: false, snow: false } });
  await frame.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('开始送信'));
    if (b) b.click();
  });
  await frame.evaluate(async () => {
    const build = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === '构建' || x.textContent.includes('构建'));
    if (build) build.click();
    await new Promise((r) => setTimeout(r, 900));
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('开始建城'));
    if (b) b.click();
  });
  await page.waitForTimeout(1200);
  await page.addStyleTag({ content: `
#system-workshop,#system-workshop :has(#game){display:contents!important;visibility:visible!important;content-visibility:visible!important}
#system-workshop :not(:has(#game)):not(#game){visibility:hidden!important}
#game{visibility:visible!important;position:fixed!important;inset:0!important;display:block!important;height:100dvh!important;width:100vw!important;z-index:2147483645!important;opacity:1!important;border:0!important}` });
  // 初始相机：低位平视融合带
  const setup = await frame.evaluate(() => import('./src/world/morrisViewer.js').then(({ morrisViewer: v }) => {
    const island = __tm.scene.getObjectByName('morris-brocade-flower-island');
    island.updateWorldMatrix(true, true);
    const V3 = v.camera.position.constructor;
    const eye = island.localToWorld(new V3(-24, 6, 16));
    const tgt = island.localToWorld(new V3(-43, 2, 1));
    v.planetCamera = null;
    v.applyTownCamera = () => {
      v.camera.position.copy(eye); v.camera.up.copy(eye.clone().normalize()); v.camera.lookAt(tgt);
      v.camera.fov = 50; v.camera.near = .1; v.camera.far = Math.max(v.camera.far, 2400);
      v.camera.updateProjectionMatrix(); v.camera.updateMatrixWorld(true);
    };
    v.applyTownCamera();
    const project = (x, y, z) => {
      const p = island.localToWorld(new V3(x, y, z)).project(v.camera);
      const canvas = [...document.querySelectorAll('canvas')].sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
      const rect = canvas.getBoundingClientRect();
      return [rect.left + (p.x + 1) / 2 * rect.width, rect.top + (1 - p.y) / 2 * rect.height];
    };
    return { a: project(-44, 2, 2), b: project(-42, 2, -3), c: project(-41, 2, 6) };
  }));
  report.setup = setup;
  const box = await (await page.$('#game')).boundingBox();
  const click = async (pt, n) => { for (let i = 0; i < n; i++) { await page.mouse.click(box.x + pt[0], box.y + pt[1]); await page.waitForTimeout(380); } };
  await click(setup.a, 3);   // 主楼 3 层
  await click(setup.b, 2);   // 邻格 2 层
  await click(setup.c, 4);   // 塔 4 层（上限）
  await page.waitForTimeout(1800);
  async function shot(name, eyeL, tgtL, fov = 45) {
    await frame.evaluate(([e, t, f]) => import('./src/world/morrisViewer.js').then(({ morrisViewer: v }) => {
      const island = __tm.scene.getObjectByName('morris-brocade-flower-island');
      island.updateWorldMatrix(true, true);
      const V3 = v.camera.position.constructor;
      const eye = island.localToWorld(new V3(e[0], e[1], e[2]));
      const tgt = island.localToWorld(new V3(t[0], t[1], t[2]));
      const up = eye.clone().normalize();
      v.applyTownCamera = () => {
        v.camera.position.copy(eye); v.camera.up.copy(up); v.camera.lookAt(tgt);
        v.camera.fov = f; v.camera.near = .1; v.camera.far = Math.max(v.camera.far, 2400);
        v.camera.updateProjectionMatrix(); v.camera.updateMatrixWorld(true);
      };
    }), [eyeL, tgtL, fov]);
    await page.waitForTimeout(1100);
    await page.screenshot({ path: path.join(out, name + '.png') });
    console.log('shot', name);
  }
  await shot('money-waterline', [-30, 3.4, 12], [-43, 2.6, 1], 42);
  await shot('money-wide', [-20, 7, 20], [-44, 3, 0], 50);
  await shot('money-close', [-34, 2.5, 7], [-43.5, 2.2, 2], 38);
  report.pass = !report.errors.length;
} catch (e) { report.failure = e.message; }
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify({ out, pass: report.pass, failure: report.failure, errors: report.errors.slice(0, 3) }));
await browser.close();
