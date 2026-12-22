// 改造全景取证：关雾白天 → 高山环湖广角 / 岸线水缘特写 / 草甸侧对照
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/panglaohu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(HERE, '..', 'artifacts', 'morris-reshape-vista-' + new Date().toISOString().replace(/[-:.]/g, '').slice(0, 15) + 'Z');
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--mute-audio', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 960 } })).newPage();
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.route(/(localhost:8931)/, (r) => r.continue());
await page.route((url) => !url.host.includes('localhost'), (r) => r.abort());
const gameCmd = (action, payload = {}) => page.evaluate(([a, pl]) => new Promise((res) => {
  const id = Math.random().toString(36).slice(2);
  const h = (e) => { if (e.data?.type === 'tm.pipeline.reply' && e.data.id === id) { removeEventListener('message', h); res(e.data.error ? { error: e.data.error } : e.data.result); } };
  addEventListener('message', h);
  document.querySelector('iframe').contentWindow.postMessage({ type: 'tm.pipeline.command', id, action: a, payload: pl }, location.origin);
  setTimeout(() => res({ timeout: true }), 30000);
}), [action, payload]);

await page.goto('http://localhost:8931/TigerMessenger/pipeline.html#scene');
await page.waitForFunction(() => document.querySelector('#connection')?.textContent.includes('游戏已连接'), {}, { timeout: 300000 });
await page.locator('#scene').selectOption('morris-lake');
await page.evaluate(() => {
  const url = new URL('index.html', location.href);
  for (const [k, v] of Object.entries({ dev: '1', authoringEmbed: '1', citadelRuntime: '1', morrisInk: '1', morrisWinter: '0' })) url.searchParams.set(k, v);
  document.querySelector('#game').src = url.href;
});
await page.waitForTimeout(2500);
const frame = page.frames().find((f) => f.url().includes('index.html'));
await frame.waitForFunction(() => globalThis.__tmStartup?.status === 'ready', null, { timeout: 300000 });
// 白天、无雾无雪、波纹反射全开
const NODES = ['water.surface', 'light.time', 'weather.atmosphere'].map((id) => ({ id, enabled: true }));
const applied = await gameCmd('apply', { version: 1, scene: 'morris-lake', goal: '改造取证', nodes: NODES, settings: { waves: true, reflection: true, time: 'day', fog: false, snow: false } });
console.log('applied', JSON.stringify(applied?.settings || applied));
await frame.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('开始送信'));
  if (b) b.click();
});
await page.addStyleTag({ content: `
#system-workshop,#system-workshop :has(#game){display:contents!important;visibility:visible!important;content-visibility:visible!important}
#system-workshop :not(:has(#game)):not(#game){visibility:hidden!important}
#game{visibility:visible!important;position:fixed!important;inset:0!important;display:block!important;height:100dvh!important;width:100vw!important;z-index:2147483645!important;opacity:1!important;border:0!important}` });
async function shot(name, eyeL, tgtL, fov = 50) {
  await frame.evaluate(([e, t, f]) => import('./src/world/morrisViewer.js').then(({ morrisViewer: v }) => {
    const island = __tm.scene.getObjectByName('morris-brocade-flower-island');
    island.updateWorldMatrix(true, true);
    const V3 = v.camera.position.constructor;
    const eye = island.localToWorld(new V3(e[0], e[1], e[2]));
    const tgt = island.localToWorld(new V3(t[0], t[1], t[2]));
    v.planetCamera = null;
    v.applyTownCamera = () => {
      v.camera.position.copy(eye);
      v.camera.up.copy(eye.clone().normalize());
      v.camera.lookAt(tgt);
      v.camera.fov = f; v.camera.near = .1; v.camera.far = Math.max(v.camera.far, 2400);
      v.camera.updateProjectionMatrix(); v.camera.updateMatrixWorld(true);
    };
    v.applyTownCamera();
  }), [eyeL, tgtL, fov]);
  await page.waitForTimeout(1300);
  await page.screenshot({ path: path.join(out, name + '.png') });
  console.log('shot', name);
}
// 高位全景：湖心上空望向山体扇区（a=PI 在 -x 方向）
await shot('panorama-mountain-ring', [30, 26, 30], [-40, 8, -10], 55);
// 湖面平视望山
await shot('water-level-to-mountains', [36, 4, 8], [-45, 12, -6], 50);
// 山脚石滩水缘特写（扇区内的岸线）
await shot('mountain-shoreline', [-30, 5, 14], [-52, 8, -8], 45);
// 草甸侧对照（a=0 方向不应有山）
await shot('meadow-side-control', [-30, 12, 0], [45, 4, 0], 55);
// 山顶俯瞰全湖：验证湖面缩小后的形态
await shot('peak-overlook-lake', [-52, 30, 2], [10, 2, 0], 55);
console.log('done', out);
await browser.close();
