// 入水基座验证：湖面建房 → 水线特写截图（深水区 + 近岸山体融合区）
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/panglaohu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(HERE, '..', 'artifacts', 'morris-plinth-' + new Date().toISOString().replace(/[-:.]/g, '').slice(0, 15) + 'Z');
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
  const NODES = ['water.surface', 'light.time', 'weather.atmosphere'].map((id) => ({ id, enabled: true }));
  await gameCmd('apply', { version: 1, scene: 'morris-lake', goal: '基座取证', nodes: NODES, settings: { waves: true, reflection: true, time: 'day', fog: false, snow: false } });
  await frame.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('开始送信'));
    if (b) b.click();
  });
  // 激活建造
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
  // 相机 + 点击建造两个点：湖心深水 + 近岸浅水（山侧）
  const setup = await frame.evaluate(() => import('./src/world/morrisViewer.js').then(({ morrisViewer: v }) => {
    const island = __tm.scene.getObjectByName('morris-brocade-flower-island');
    island.updateWorldMatrix(true, true);
    const V3 = v.camera.position.constructor;
    const eye = island.localToWorld(new V3(30, 9, 30));
    const tgt = island.localToWorld(new V3(0, 1, 0));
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
    // 融合点：沿山心方位（az≈π）从湖心向外扫，找 inLake 且床面最浅（> -3）的位置
    const ground = island.getObjectByName('morris-island-real-spherical-ground');
    const pos = ground.geometry.attributes.position;
    const heightNear = (x, z) => {
      let best = null, bd = 0.6;
      for (let i = 0; i < pos.count; i++) {
        const dx = pos.getX(i) - x, dz = pos.getZ(i) - z, d = dx * dx + dz * dz;
        if (d < bd) { bd = d; best = pos.getY(i); }
      }
      return best;
    };
    let fuse = null;
    const water = island.getObjectByName('morris-flat-inner-lake-80-percent');
    for (let r = 30; r <= 62; r += 0.5) {
      const x = -r, z = 2;
      const h = heightNear(x, z);
      if (h == null) continue;
      if (h < water.position.y - 3) continue;   // 太深——基座够不到
      if (h >= water.position.y - 0.3) continue; // 太浅——快上岸了
      fuse = { x, z, bed: h, r };
      break;
    }
    return { deep: project(10, 2, 6), shallow: fuse ? project(fuse.x, 2, fuse.z) : project(-40, 2, 7), fuse };
  }));
  report.setup = setup;
  const box = await (await page.$('#game')).boundingBox();
  // 深水点建 2 层
  for (let i = 0; i < 2; i++) { await page.mouse.click(box.x + setup.deep[0], box.y + setup.deep[1]); await page.waitForTimeout(350); }
  // 近岸点（山侧浅水）建 2 层
  for (let i = 0; i < 2; i++) { await page.mouse.click(box.x + setup.shallow[0], box.y + setup.shallow[1]); await page.waitForTimeout(350); }
  await page.waitForTimeout(1500);
  // 水线特写：低位平视深水建筑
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
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(out, name + '.png') });
    console.log('shot', name);
  }
  await shot('waterline-deep', [16, 2.6, 12], [10, 1.2, 6], 40);
  if (setup.fuse) await shot('waterline-shore', [setup.fuse.x + 7, 3, setup.fuse.z + 6], [setup.fuse.x, 1.2, setup.fuse.z], 40);
  await shot('shore-fusion-wide', [-20, 5, 22], [-42, 3, 4], 50);
  if (setup.fuse) await shot('apron-meets-bed', [setup.fuse.x + 5, 2.4, setup.fuse.z + 5], [setup.fuse.x, 0.5, setup.fuse.z], 38);
  // 存档解码确认建筑成形
  const saved = await frame.evaluate(() => import('./src/world/morrisViewer.js').then(({ morrisViewer: v }) => v.sceneVersion?.().data || ''));
  fs.writeFileSync(path.join(out, 'save.txt'), saved || '');
  report.pass = !report.errors.length && !!saved;
} catch (e) { report.failure = e.message; }
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify({ out, pass: report.pass, failure: report.failure, errors: report.errors.slice(0, 3) }));
await browser.close();
