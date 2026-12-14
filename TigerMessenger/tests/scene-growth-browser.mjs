// Opt-in integration: the real local game and one short local Qwen4 inference per scene.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { mkdtemp } from 'node:fs/promises';
const require = createRequire(import.meta.url);
const { chromium } = require(require.resolve('playwright', {
  paths: [process.cwd(), join(homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]
}));
const url = 'http://localhost:8931/TigerMessenger/pipeline.html?learningFocus=all#learning';
const out = await mkdtemp(join(tmpdir(), 'tm-growth-'));
console.log('Evidence:', out);
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 1450, height: 950 } });
  await ctx.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.origin !== new URL(url).origin || u.pathname === '/api/workshop/experience') return r.abort();
    return r.continue();
  });
  const page = await ctx.newPage();
  let calls = 0;
  const errors = [], failures = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
  page.on('response', async r => {
    if (r.url().endsWith('/api/llm/chat')) {
      calls++;
      const data = await r.json();
      console.log('Model:', data.model, data.choices?.[0]?.message?.content?.slice(0,300));
    }
  });
  const panel = page.locator('#scene-growth'), scene = panel.getByLabel('学习场景');
  const ready = async () => {
    await page.waitForFunction(() => document.querySelectorAll('#scene option').length >= 10, null, { timeout: 240000 });
    const ids = q => page.locator(q+' option').evaluateAll(a => a.map(o => o.value));
    const list = await ids('#scene');
    assert.deepEqual(await ids('#scene-growth select:first-child'), list);
    assert.equal(list.length, new Set(list).size);
    return list;
  };
  const click = async text => {
    await panel.getByText(text, { exact: true }).first().evaluate(b => b.click());
    await page.waitForFunction(() => !document.querySelector('#scene-growth fieldset').disabled, null, { timeout: 125000 });
    return panel.locator('[role=status]').textContent();
  };
  const protectedKeys = () => page.evaluate(() => Object.fromEntries(Object.entries(localStorage)
    .filter(([k]) => /adopted|\.final\.|style\.overrides|scene-objects\.edits|lake\.build/.test(k))));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  const ids = await ready(), before = await protectedKeys();
  console.log('Scenes:', ids);
  assert.equal(await page.locator('.growth-source').count(), 0);
  await scene.selectOption('bookshop');
  await panel.getByLabel('配方层').selectOption('lightlife');
  const light = await click('扫描实景');
  console.log('Lightlife:', light);
  assert.match(light, /匹配 [1-9]/);
  assert.equal(await page.evaluate(() => window.__tmCurrentScene), 'morris-lake');
  const targets = process.argv.includes('--smoke') ? ['bookshop'] : ids;
  for (const id of targets) {
    await scene.selectOption(id);
    await panel.getByLabel('配方层').selectOption(id === 'morris-lake' ? 'object' : 'gscene');
    const note = await click('本机 Qwen4 生成候选');
    if (await panel.locator('[data-status=candidate]').count() !== 1) {
      console.error(id, note); failures.push(id); continue;
    }
    const result = await click('副本验证');
    console.log(id, await panel.locator('[data-status] code').textContent(), result);
    if (!await panel.locator('[data-status=verified]').count()) failures.push(id);
  }
  assert.deepEqual(await protectedKeys(), before);
  await page.screenshot({ path: join(out, 'learning.png') });
  const total = calls;
  assert.equal(total, targets.length);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await ready();
  await scene.selectOption('bookshop');
  assert.equal(await panel.locator('[data-status]').count(), 1);
  assert.equal(await panel.locator('[data-status=verified]').count(), 0);
  assert.match(await panel.locator('[data-status] summary').textContent(), /Qwen4 补充/);
  console.log('After reload:', await click('副本验证'));
  assert.equal(await panel.locator('[data-status=verified]').count(), 1);
  await page.locator('button[data-learning-stage="tree"]').evaluate(b => b.click());
  const palette = page.locator('.ctree-line[data-line=palette]');
  await palette.locator('.growth-source').waitFor({ state: 'attached' });
  await palette.evaluate(b => b.click());
  assert.equal(await page.locator('.ctree-line[data-line=terrain] .growth-source').count(), 0);
  assert.equal(await page.locator('.ctree-exec .growth-source').count(), 0);
  const detail = page.locator('.ctree-drawer [data-supplement=details]');
  assert.match(await detail.textContent(), /Qwen4 补充 · ✓ 副本已验证/);
  assert.match(await detail.textContent(), /chatcmpl-/);
  await detail.scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(out, 'tree.png') });
  console.log('Replay:', await click('复用到工坊预览'));
  assert.equal(await page.evaluate(() => window.__tmCurrentScene), 'bookshop');
  assert.equal(await panel.isVisible(), false);
  assert.ok(await page.locator('#gscene-workshop .step-report li').count());
  assert.equal(calls, total);
  await page.screenshot({ path: join(out, 'preview.png') });
  await page.locator('#gscene-workshop').getByText('放弃', { exact: true }).first().click();
  await page.locator('#gscene-workshop .step-report').waitFor({ state: 'detached' });
  assert.deepEqual(await protectedKeys(), before);
  console.log({ calls, errors, failures });
  assert.deepEqual(errors, []);
  assert.deepEqual(failures, []);
} finally { await browser.close(); }
