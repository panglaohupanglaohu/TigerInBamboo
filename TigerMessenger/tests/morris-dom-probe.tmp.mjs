import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/panglaohu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--mute-audio', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 960 } })).newPage();
await page.route(/(localhost:8931)/, (r) => r.continue());
await page.route((url) => !url.host.includes('localhost'), (r) => r.abort());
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
const info = await frame.evaluate(() => {
  const buttons = [...document.querySelectorAll('button')].map((b) => b.textContent.slice(0, 40)).filter((t) => t.trim());
  const canvases = [...document.querySelectorAll('canvas')].map((c) => { const r = c.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
  const panels = [...document.querySelectorAll('div')].filter((d) => d.textContent.includes('Townscaper')).length;
  return { buttonCount: buttons.length, buttons: buttons.slice(0, 60), canvases, panels, hasStart: buttons.some((t) => t.includes('开始送信')) };
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
