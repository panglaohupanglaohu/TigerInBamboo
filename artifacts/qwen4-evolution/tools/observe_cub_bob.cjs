// Supervisor observation: cub vertical bobbing amplitude/frequency + guard counts.
const { chromium } = require('/Users/panglaohu/Downloads/GenAIWorkPipeline/envs/rea-tests/node_modules/playwright');
const fs = require('fs'); const path = require('path');
const url = process.argv[2] || 'http://localhost:8931/frontend/evo/tiger-skin-g40-mxk2gpx1/tiger.html';
const secs = Number(process.argv[3] || 40);
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e.message || e)));
  await p.goto(url, { timeout: 120000 });
  await p.waitForFunction(() => window.__dbg?.tiger && window.__dbg?.cub, { timeout: 120000 });
  await p.waitForTimeout(3000);
  const samples = [];
  const t0 = Date.now();
  while (Date.now() - t0 < secs * 1000) {
    const s = await p.evaluate(() => {
      const d = window.__dbg;
      const wp = (o) => { if (!o) return null; const v = new o.position.constructor(); o.getWorldPosition(v); return +v.y.toFixed(4); };
      const cubApi = d.cub.group.userData.tigerV3, momApi = d.tiger.group.userData.tigerV3;
      return {
        cubGroupY: +d.cub.group.position.y.toFixed(4),
        momGroupY: +d.tiger.group.position.y.toFixed(4),
        cubRootY: wp(cubApi?.bones?.root), cubChestY: wp(cubApi?.bones?.chest),
        momRootY: wp(momApi?.bones?.root),
        cubState: d.cub.state, momState: d.tiger.state,
        dist: +d.cub.group.position.distanceTo(d.tiger.group.position).toFixed(2),
      };
    });
    samples.push({ t: +((Date.now() - t0) / 1000).toFixed(2), ...s });
    await p.waitForTimeout(100);
  }
  const guard = await p.evaluate(() => ({
    cub: window.__dbg.cub.group.userData.tigerV3?.guard || null,
    mom: window.__dbg.tiger.group.userData.tigerV3?.guard || null,
  }));
  const stat = (key) => {
    const xs = samples.map(s => s[key]).filter(v => v != null);
    if (!xs.length) return null;
    const mean = xs.reduce((a, v) => a + v, 0) / xs.length;
    const sd = Math.sqrt(xs.reduce((a, v) => a + (v - mean) ** 2, 0) / xs.length);
    let crossings = 0;
    for (let i = 1; i < xs.length; i++) if ((xs[i - 1] - mean) * (xs[i] - mean) < 0) crossings++;
    return { mean: +mean.toFixed(4), sd: +sd.toFixed(4), min: Math.min(...xs), max: Math.max(...xs), range: +(Math.max(...xs) - Math.min(...xs)).toFixed(4), crossings, approxHz: +(crossings / 2 / secs).toFixed(2) };
  };
  const out = { url, secs, n: samples.length, cubGroupY: stat('cubGroupY'), momGroupY: stat('momGroupY'), cubRootY: stat('cubRootY'), cubChestY: stat('cubChestY'), momRootY: stat('momRootY'), guard, errs: [...new Set(errs)].slice(0, 5) };
  const OUT = path.join(__dirname, '../shots/longrun'); fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'cub-bob-obs.json'), JSON.stringify({ ...out, samples }, null, 1));
  console.log(JSON.stringify(out, null, 1));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
