// 白屏复现：用户实景——系统工坊页 + 十二门徒战役，整页截图看哪里白
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/panglaohu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(HERE, '..', 'artifacts', 'battle-white-' + new Date().toISOString().replace(/[-:.]/g, '').slice(0, 15) + 'Z');
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--mute-audio', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 810 } })).newPage();
const report = { errors: [], consoleErrors: [] };
page.on('pageerror', (e) => report.errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') report.consoleErrors.push(m.text().slice(0, 300)); });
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
  // 关开始对话框（用户常态）
  await frame.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('开始送信'));
    if (b) b.click();
  });
  await frame.waitForFunction(() => globalThis.__tmBattleStage?.battle?.units?.length > 0, null, { timeout: 120000 }).catch(() => {});
  await page.waitForTimeout(5000);
  // 整页截图（用户视角）
  await page.screenshot({ path: path.join(out, 'page-full.png') });
  // iframe 内部状态取证
  const state = await frame.evaluate(() => {
    const r = { canvas: [], webgl: null, battleStage: !!globalThis.__tmBattleStage };
    for (const c of document.querySelectorAll('canvas')) {
      r.canvas.push({ w: c.width, h: c.height, clientW: c.clientWidth, clientH: c.clientHeight, visible: c.style.visibility || 'default', display: c.style.display || 'default' });
    }
    try {
      const cv = document.querySelector('canvas');
      const gl = cv?.getContext('webgl2') || cv?.getContext('webgl');
      r.webgl = gl ? { lost: gl.isContextLost() } : 'no-context';
    } catch (e) { r.webgl = 'err:' + e.message; }
    // 主相机状态
    try {
      const cam = __tm.camera;
      r.camera = cam ? { pos: cam.position.toArray().map((v) => +v.toFixed(1)), near: cam.near, far: cam.far } : null;
    } catch { r.camera = 'n/a'; }
    return r;
  }).catch((e) => ({ evalErr: e.message }));
  report.state = state;
  console.log(JSON.stringify({ state: JSON.stringify(state).slice(0, 500), errors: report.errors.slice(0, 3), consoleErr: report.consoleErrors.slice(0, 5) }));
  report.pass = true;
} catch (e) { report.failure = e.message; console.log('FAIL', e.message); }
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify({ out, pass: report.pass, failure: report.failure }));
await browser.close();
