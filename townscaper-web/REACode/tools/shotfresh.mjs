/**
 * shotfresh.mjs — shot.mjs 的"关掉缓存"版本。
 *
 * 为什么需要：index.html 用 ESM import 拉 src/*.js，python -m http.server 会给
 * Last-Modified，Chrome 于是拿内存/磁盘缓存顶掉改过的模块 —— 截图看起来"改动没生效"，
 * 而代码其实是对的（第 50 轮踩这个坑：三角面数与 window.reaPaint 都没变）。
 * 这里用 CDP 的 Network.setCacheDisabled 硬关缓存，改完立刻重跑。
 *
 *   node tools/shotfresh.mjs <url> <out.png> [w h] [js]
 */
import pw from '/Users/panglaohu/Downloads/TigerInBamboo/REA-agent/node_modules/playwright-core/index.js';
const { chromium } = pw;

const [url, out, w = '1400', h = '900', js] = process.argv.slice(2);
if (!url || !out) {
  console.error('usage: node tools/shotfresh.mjs <url> <out.png> [w h] [js]');
  process.exit(1);
}

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-lcd-text'],
});
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
const cdp = await page.context().newCDPSession(page);
await cdp.send('Network.enable');
await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });

const logs = [];
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));

await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(2500);
if (js) {
  try {
    console.log('eval:', await page.evaluate(js));
  } catch (e) {
    console.log('evalerror:', e.message);
  }
}
await page.screenshot({ path: out });
console.log(logs.filter((l) => !/GL Driver Message|favicon|404/.test(l)).join('\n') || 'no page errors');
await browser.close();
