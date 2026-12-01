// r329 探针 ③：场景组合（scene-enhancement）到底有没有落地 / 为什么没落地。
// 读数：状态行文本 + dataset.enabled + controller.enabled() + c11.on + shrub 样式（width/color）+ 页面错误。
const { chromium } = require('playwright');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = 'http://127.0.0.1:8769/index.html?scene=terrain';
const N = Number(process.argv[2] || 4);

(async () => {
  const browser = await chromium.launch({
    executablePath: CHROME, headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  const all = [];
  for (let k = 0; k < N; k++) {
    const errs = [];
    page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 220)); });
    if (k === 0) await page.goto(URL, { waitUntil: 'load' }); else await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => window.rea?.view?.renderer?.info?.render?.calls > 0, null, { polling: 200, timeout: 90000 });
    await page.waitForFunction(() => (window.rea?.world?.cells?.length || 0) > 200, null, { polling: 200, timeout: 90000 });
    const at = {};
    for (const ms of [200, 800, 2000, 4000]) {
      await page.waitForTimeout(ms === 200 ? 200 : ms - (ms === 800 ? 200 : ms === 2000 ? 800 : 2000));
      at['t' + ms] = await page.evaluate(() => {
        const st = document.getElementById('scene-enhancement-status');
        const v = window.rea.view;
        return {
          status: st?.textContent ?? null, enabledFlag: st?.dataset?.enabled ?? null,
          enh: v.sceneEnhancement?.enabled?.() ?? null,
          c11: v.c11 ? { ...v.c11.on } : null,
          style: v.shrubStyle ? [v.shrubStyle.value.x, v.shrubStyle.value.y, v.shrubStyle.value.z, v.shrubStyle.value.w] : null,
          color: v.shrubColor ? '#' + v.shrubColor.value.getHexString() : null,
          shrubOn: v.shrubOn?.value,
        };
      });
    }
    const r = { load: k + 1, at, errs: errs.slice(0, 4) };
    all.push(r);
    console.log(JSON.stringify({ load: k + 1, t200: r.at.t200, t4000: r.at.t4000, errs: r.errs }));
    page.removeAllListeners('pageerror'); page.removeAllListeners('console');
  }
  require('node:fs').writeFileSync('artifacts/coverage/_probe-shrub-load-r329c.json', JSON.stringify(all, null, 1));
  console.log('WROTE _probe-shrub-load-r329c.json');
  await Promise.race([page.close({ runBeforeUnload: false }).catch(() => {}), new Promise((r) => setTimeout(r, 8000))]);
  await Promise.race([browser.close().catch(() => {}), new Promise((r) => setTimeout(r, 8000))]);
  process.exit(0);
})().catch((e) => { console.error('PROBE FAIL', e); process.exit(1); });
