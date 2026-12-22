// 存档备份实证：预置一份大湖时代存档 → 开机后方案列表应出现「湖面改造前备份」
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/panglaohu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--mute-audio', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext()).newPage();
await page.route(/(localhost:8931)/, (r) => r.continue());
await page.route((url) => !url.host.includes('localhost'), (r) => r.abort());
await page.goto('http://localhost:8931/TigerMessenger/pipeline.html#scene');
// 先用上一轮真实建造产生的存档做种子（含 2 格建筑）
import fs from 'node:fs';
const seed = fs.readFileSync('artifacts/morris-reshape-build-20261219T140958Z/save-final.txt', 'utf-8').trim();
await page.evaluate((data) => {
  localStorage.setItem('morris-townscaper-refactor-v1', data);
}, seed);
await page.waitForFunction(() => document.querySelector('#connection')?.textContent.includes('游戏已连接'), {}, { timeout: 300000 });
await page.waitForFunction((v) => [...document.querySelectorAll('#scene option')].some((o) => o.value === v), 'morris-lake', { timeout: 120000 });
await page.locator('#scene').selectOption('morris-lake');
await page.evaluate(() => {
  const url = new URL('index.html', location.href);
  for (const [k, v] of Object.entries({ dev: '1', authoringEmbed: '1', citadelRuntime: '1', morrisWinter: '0' })) url.searchParams.set(k, v);
  document.querySelector('#game').src = url.href;
});
await page.waitForTimeout(2500);
const frame = page.frames().find((f) => f.url().includes('index.html'));
await frame.waitForFunction(() => globalThis.__tmStartup?.status === 'ready', null, { timeout: 300000 });
const check = await frame.evaluate(() => {
  const rows = JSON.parse(localStorage.getItem('tm.morris.town.saves') || localStorage.getItem('morris-townscaper-saves-v5') || '[]');
  const keys = Object.keys(localStorage).filter((k) => /morris|town/i.test(k));
  let savesKeys = keys.filter((k) => /save/i.test(k));
  const found = [];
  for (const k of savesKeys) {
    try { for (const r of JSON.parse(localStorage.getItem(k) || '[]')) found.push({ key: k, name: r.name }); } catch { }
  }
  return { flag: localStorage.getItem('tm.morris.reshape-backup-v1'), backupEntries: found.filter((r) => /改造前备份/.test(r.name)), allSaveNames: found.map((r) => r.name).slice(0, 8) };
});
console.log(JSON.stringify(check, null, 1));
await browser.close();
