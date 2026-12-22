// 蓝色守军悬空复现与数值取证：单位位置 vs 实景地面高度
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/panglaohu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(HERE, '..', 'artifacts', 'battle-float-' + new Date().toISOString().replace(/[-:.]/g, '').slice(0, 15) + 'Z');
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--mute-audio', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 960 } })).newPage();
const report = { errors: [] };
page.on('pageerror', (e) => report.errors.push(e.message));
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
  // 等战斗舞台就绪 + 守军部署
  await frame.waitForFunction(() => globalThis.__tmBattleStage?.battle?.units?.length > 0, null, { timeout: 120000 });
  await page.waitForTimeout(6000);
  const data = await frame.evaluate(() => {
    const st = globalThis.__tmBattleStage;
    const b = st.battle;
    const out = { units: [], scale: st.scale, levelHeight: st.L };
    const T = st.anchor.children[0]?.constructor; // THREE 参照不可靠——直接用数学
    for (const u of b.units.filter((u) => !u.dead).slice(0, 40)) {
      // 单位在舞台局部坐标的xz（格单位），y 画高
      const x = u.x, z = u.z, drawnY = u.y ?? null;
      const c = st.index.cellAt(x, z);
      const top = c ? st.world.top(c) : 0;
      const fine = st.fineAt?.(x, z);
      const exact = st.exactAt?.(x, z);
      const trueY = c ? st.trueY.get(c.id) : null;
      out.units.push({
        team: u.team, x: +x.toFixed(2), z: +z.toFixed(2),
        drawnY: drawnY == null ? null : +drawnY.toFixed(2),
        voxelTop: top, fine: fine == null ? null : +fine.toFixed(2),
        exact: exact == null ? null : +exact.toFixed(2), trueY: trueY == null ? null : +trueY.toFixed(2),
        cellLand: !!top,
      });
    }
    return out;
  });
  report.data = data;
  // 分析：单位画高 vs 实测绘面高的差
  const analysis = data.units.map((u) => {
    const ground = u.exact ?? u.fine ?? u.trueY;
    return { ...u, ground, floatGap: u.drawnY != null && ground != null ? +(u.drawnY - ground).toFixed(2) : null, noLand: !u.cellLand };
  });
  report.analysis = analysis;
  const floating = analysis.filter((a) => a.floatGap != null && a.floatGap > 0.5);
  const offVoxel = analysis.filter((a) => a.noLand);
  console.log(JSON.stringify({ total: analysis.length, floating: floating.length, offVoxel: offVoxel.length, sample: analysis.slice(0, 6) }));
  fs.writeFileSync(path.join(out, 'float-analysis.json'), JSON.stringify({ analysis, data }, null, 1));
  report.pass = true;
} catch (e) { report.failure = e.message; console.log('FAIL', e.message); }
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify({ out, pass: report.pass, failure: report.failure }));
await browser.close();
