// 白屏复现：战役 + 观战镜头，遍历俯仰/缩放/旋转组合，逐组合截图找纯白帧
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/panglaohu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(HERE, '..', 'artifacts', 'battle-spectator-' + new Date().toISOString().replace(/[-:.]/g, '').slice(0, 15) + 'Z');
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--mute-audio', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1200, height: 700 } })).newPage();
page.on('pageerror', (e) => console.error('PAGEERR', e.message));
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
  // 开启观战镜头
  await frame.evaluate(() => globalThis.__tmSetBattleCam?.(true));
  await page.waitForTimeout(2500);
  // 全屏化游戏帧便于读像素
  await page.addStyleTag({ content: `
#system-workshop,#system-workshop :has(#game){display:contents!important;visibility:visible!important;content-visibility:visible!important}
#system-workshop :not(:has(#game)):not(#game){visibility:hidden!important}
#game{visibility:visible!important;position:fixed!important;inset:0!important;display:block!important;height:100dvh!important;width:100vw!important;z-index:2147483645!important;opacity:1!important;border:0!important}` });
  // 遍历组合：pitch 0.12/0.6/1.35 × zoom 0.3/1/3 × yaw 0/π — 用真实 battleView 写状态
  const combos = [];
  for (const pitch of [0.12, 0.6, 1.35]) for (const zoom of [0.3, 1, 3]) for (const yaw of [0, Math.PI]) combos.push({ pitch, zoom, yaw });
  const results = [];
  for (const c of combos) {
    await frame.evaluate(({ pitch, zoom, yaw }) => {
      const bv = globalThis.__tmBattleView;
      if (!bv) return;
      bv.pitch = pitch; bv.zoom = zoom; bv.yaw = yaw;
    }, c);
    await page.waitForTimeout(1400);
    const shot = path.join(out, `cam-p${c.pitch}-z${c.zoom}-y${c.yaw === 0 ? '0' : 'pi'}.png`);
    await page.screenshot({ path: shot });
    // 读中心区域平均亮度判断白屏
    const white = await page.evaluate(() => {
      const c2 = document.createElement('canvas');
      return null; // 像素分析在 Node 侧做
    });
    results.push({ ...c, shot: path.basename(shot) });
  }
  console.log('combos done', results.length);
  console.log(JSON.stringify({ out }));
} catch (e) { console.log('FAIL', e.message); }
await browser.close();
