// 莫西斯湖改造验证：湖面 2/3 + 三分之一岸线高山 + 水面降低
// 启动 morris-lake 实景 → 射线测量地形剖面 → 核对水面高程/范围 → 截图取证
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/panglaohu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(HERE, '..', 'artifacts', 'morris-reshape-' + new Date().toISOString().replace(/[-:.]/g, '').slice(0, 15) + 'Z');
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--mute-audio', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 960 } })).newPage();
const report = { errors: [], pass: false };
page.on('pageerror', (e) => report.errors.push('pageerror: ' + e.message));

await page.route(/(localhost:8931)/, (r) => r.continue());
await page.route((url) => !url.host.includes('localhost'), (r) => r.abort());

try {
  await page.goto('http://localhost:8931/TigerMessenger/pipeline.html#scene');
  await page.waitForFunction(() => document.querySelector('#connection')?.textContent.includes('游戏已连接'), {}, { timeout: 300000 });
  await page.waitForFunction((s) => [...document.querySelectorAll('#scene option')].some((o) => o.value === s), 'morris-lake', { timeout: 90000 });
  await page.locator('#scene').selectOption('morris-lake');
  await page.evaluate(() => {
    const url = new URL('index.html', location.href);
    for (const [k, v] of Object.entries({ dev: '1', authoringEmbed: '1', citadelRuntime: '1', morrisWinter: '0' })) url.searchParams.set(k, v);
    document.querySelector('#game').src = url.href;
  });
  await page.waitForTimeout(2500);
  const frame = page.frames().find((f) => f.url().includes('index.html'));
  await frame.waitForFunction(() => globalThis.__tmStartup?.status === 'ready', null, { timeout: 300000 });
  report.boot = 'ready';

  // ---- 地形剖面测量（岛内局部坐标系射线，复现 heightAt） ----
  const probe = await frame.evaluate(() => {
    const island = __tm.scene.getObjectByName('morris-brocade-flower-island');
    if (!island) return { error: 'island not found' };
    island.updateWorldMatrix(true, true);
    const ground = island.getObjectByName('morris-island-real-spherical-ground');
    const water = island.getObjectByName('morris-flat-inner-lake-80-percent');
    // 直接读地面网格顶点：按角度分桶统计最大/均值高度
    const pos = ground.geometry.attributes.position;
    const bins = {};
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const r = Math.hypot(x, z);
      if (r < 42 || r > 66) continue; // 山体/草甸环带
      const a = Math.atan2(z, x);
      const k = (Math.round(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 12)) * 15);
      (bins[k] ??= { max: -99, mean: 0, n: 0, rmax: 0 });
      const b = bins[k];
      b.max = Math.max(b.max, y); b.mean += y; b.n++;
    }
    for (const k in bins) bins[k].mean = +(bins[k].mean / bins[k].n).toFixed(2);
    for (const k in bins) bins[k].max = +bins[k].max.toFixed(2);
    // 湖面半径：水面网格顶点最大半径（局部）
    const wp = water.geometry.attributes.position;
    let waterR = 0;
    for (let i = 0; i < wp.count; i++) waterR = Math.max(waterR, Math.hypot(wp.getX(i), wp.getZ(i)));
    // 沿两条射线的剖面：山心（a=PI）与对岸草甸（a=0）
    const profile = (ang) => {
      const rows = [];
      for (let r = 20; r <= 70; r += 2) {
        const x = Math.cos(ang) * r, z = Math.sin(ang) * r;
        // 在顶点中找最近点近似高度
        let best = null, bd = 9;
        for (let i = 0; i < pos.count; i++) {
          const dx = pos.getX(i) - x, dz = pos.getZ(i) - z, d = dx * dx + dz * dz;
          if (d < bd) { bd = d; best = pos.getY(i); }
        }
        rows.push({ r, h: best === null ? null : +best.toFixed(2) });
      }
      return rows;
    };
    return {
      report: island.userData.morrisIsland ? {
        lakeAreaRatio: island.userData.morrisIsland.lakeAreaRatio,
        terrainLayout: island.userData.morrisIsland.terrainLayout,
        livingBank: island.userData.morrisIsland.livingBank?.active,
      } : null,
      waterY: water.position.y,
      waterRadius: +waterR.toFixed(1),
      bins, mountainProfile: profile(Math.PI), meadowProfile: profile(0),
    };
  });
  report.probe = probe;
  fs.writeFileSync(path.join(out, 'probe.json'), JSON.stringify(probe, null, 1));

  // ---- 截图：applyTownCamera 劫持 + 全屏 iframe（已验证技术） ----
  await page.addStyleTag({content:`
#system-workshop,#system-workshop :has(#game){display:contents!important;visibility:visible!important;content-visibility:visible!important}
#system-workshop :not(:has(#game)):not(#game){visibility:hidden!important}
#game{visibility:visible!important;position:fixed!important;inset:0!important;display:block!important;height:100dvh!important;width:100vw!important;z-index:2147483645!important;opacity:1!important;border:0!important}`});
  async function shot(name, eyeL, tgtL) {
    await frame.evaluate(([e, t]) => import('./src/world/morrisViewer.js').then(({ morrisViewer: v }) => {
      const island = __tm.scene.getObjectByName('morris-brocade-flower-island');
      island.updateWorldMatrix(true, true);
      const V3 = v.camera.position.constructor;
      const eye = island.localToWorld(new V3(e[0], e[1], e[2]));
      const tgt = island.localToWorld(new V3(t[0], t[1], t[2]));
      const len = eye.length(), radial = [eye.x / len, eye.y / len, eye.z / len];
      v.planetCamera = null;
      v.applyTownCamera = () => {
        v.camera.position.copy(eye);
        v.camera.up.set(radial[0], radial[1], radial[2]);
        v.camera.lookAt(tgt);
        v.camera.fov = 50; v.camera.near = .1; v.camera.far = Math.max(v.camera.far, 2400);
        v.camera.updateProjectionMatrix(); v.camera.updateMatrixWorld(true);
      };
    }), [eyeL, tgtL]);
    await page.waitForTimeout(1100);
    await page.screenshot({ path: path.join(out, name + '.png') });
    console.log('shot', name);
  }
  await shot('lake-toward-mountains', [42, 9, 0], [-55, 14, 0]);
  await shot('mountain-slope', [-18, 22, 26], [-58, 16, -8]);
  await shot('town-on-water', [16, 7, 16], [-6, 2, -4]);
  await shot('meadow-side', [-30, 10, 52], [30, 4, 20]);

  report.pass = !report.errors.length && probe.waterY === 2;
} catch (e) {
  report.failure = e.message;
}
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify({ out, pass: report.pass, failure: report.failure, errors: report.errors.slice(0, 4), waterY: report.probe?.waterY, waterRadius: report.probe?.waterRadius, bins: report.probe?.bins }, null, 1));
await browser.close();
