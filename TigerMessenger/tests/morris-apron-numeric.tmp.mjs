// 数值验证：山体扇区水下围裙剖面连续性 + 近岸建筑基座嵌入河床（网格顶点采样，已验证技术）
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/panglaohu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(HERE, '..', 'artifacts', 'morris-apron-num-' + new Date().toISOString().replace(/[-:.]/g, '').slice(0, 15) + 'Z');
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--mute-audio', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext()).newPage();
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
const data = await frame.evaluate(() => {
  const island = __tm.scene.getObjectByName('morris-brocade-flower-island');
  if (!island) return { error: 'island not found' };
  island.updateWorldMatrix(true, true);
  const ground = island.getObjectByName('morris-island-real-spherical-ground');
  const water = island.getObjectByName('morris-flat-inner-lake-80-percent');
  const pos = ground.geometry.attributes.position;
  const waterY = water.position.y;
  const heightNear = (x, z) => {
    let best = null, bd = 0.6;
    for (let i = 0; i < pos.count; i++) {
      const dx = pos.getX(i) - x, dz = pos.getZ(i) - z, d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = pos.getY(i); }
    }
    return best;
  };
  // 山体扇区中心剖面（细步长，连续性检查）
  const profile = (ang, step = 0.5) => {
    const rows = [];
    for (let r = 30; r <= 66; r += step) {
      const h = heightNear(Math.cos(ang) * r, Math.sin(ang) * r);
      if (h != null) rows.push({ r: +r.toFixed(1), h: +h.toFixed(3) });
    }
    return rows;
  };
  const mtn = profile(Math.PI), meadow = profile(0);
  const continuity = (rows) => {
    // 只检查水线带（h 在 waterY-3..waterY+3 之间）的相邻步长——断崖会在这里暴露
    let maxStep = 0, at = 0, n = 0;
    for (let i = 1; i < rows.length; i++) {
      if (Math.min(rows[i].h, rows[i - 1].h) < waterY - 3 || Math.max(rows[i].h, rows[i - 1].h) > waterY + 3) continue;
      const d = Math.abs(rows[i].h - rows[i - 1].h);
      n++;
      if (d > maxStep) { maxStep = d; at = rows[i].r; }
    }
    return { maxStep: +maxStep.toFixed(3), at, n };
  };
  // 水下剖面（水线以下）同样检查
  const uwContinuity = (rows) => {
    let maxStep = 0, at = 0;
    for (let i = 1; i < rows.length; i++) {
      if (rows[i].h >= waterY || rows[i - 1].h >= waterY) continue;
      if (rows[i].h < waterY - 8) continue;  // 深床平缓区不考察
      const d = Math.abs(rows[i].h - rows[i - 1].h);
      if (d > maxStep) { maxStep = d; at = rows[i].r; }
    }
    return { maxStep: +maxStep.toFixed(3), at };
  };
  // 近岸建筑点基座嵌入：(-40,7) 与更深水对照点 (10,6)
  const fusion = (bx, bz) => {
    const bed = heightNear(bx, bz);
    const levelH = 0.5 * 3;
    const plinthBottom = waterY - 1.6 * levelH;
    return { bed: bed == null ? null : +bed.toFixed(3), plinthBottom: +plinthBottom.toFixed(2), depth: bed == null ? null : +(waterY - bed).toFixed(3), embedded: bed != null ? +(bed - plinthBottom).toFixed(3) : null };
  };
  return {
    waterY,
    mtnWaterline: continuity(mtn), mtnUnderwater: uwContinuity(mtn),
    meadowWaterline: continuity(meadow),
    shallowBuild: fusion(-40, 7), deepBuild: fusion(10, 6),
    mtnProfile: mtn.filter((p) => p.r % 3 === 0), meadowProfile: meadow.filter((p) => p.r % 3 === 0),
  };
});
fs.writeFileSync(path.join(out, 'numeric.json'), JSON.stringify(data, null, 1));
console.log(JSON.stringify({ out, waterY: data.waterY, mtnWaterline: data.mtnWaterline, mtnUnderwater: data.mtnUnderwater, meadowWaterline: data.meadowWaterline, shallowBuild: data.shallowBuild, deepBuild: data.deepBuild }));
await browser.close();
