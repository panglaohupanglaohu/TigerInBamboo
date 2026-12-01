// 第 62 批 floatprobe：同一台机上让 Chrome 依次走不同 ANGLE 后端（SwiftShader 软件 / Metal / 桌面 OpenGL / 有头 GPU），
// 每个后端各跑一次 float-precision.html 的自报告；渲染器不同即视为不同"设备"，存成 artifacts/coverage/floatprobe-devices/<id>.json，
// 再用 mergeDeviceReports 汇总成真实矩阵（只填真跑出来的，起不来的后端记 unavailable，不造数据）。
// 用法：PORT=8799 NODE_PATH=... node tools/float-backends.cjs
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BACKENDS = [
  { id: 'swiftshader', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] },
  { id: 'angle-metal', headless: true, args: ['--use-gl=angle', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] },
  { id: 'angle-gl', headless: true, args: ['--use-gl=angle', '--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'] },
  { id: 'headful-default', headless: false, args: ['--window-position=-2400,-2400', '--window-size=400,300'] },
];
const OUT = path.join(__dirname, '..', 'artifacts', 'coverage', 'floatprobe-devices');
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const summary = [];
  for (const b of BACKENDS) {
    let browser;
    try {
      browser = await chromium.launch({ executablePath: CHROME, headless: b.headless, args: b.args });
      const p = await browser.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
      await p.goto(`http://localhost:${process.env.PORT || 8769}/float-precision.html`);
      await p.waitForFunction(() => window.floatPrecisionReport, null, { timeout: 120000 });
      const rep = await p.evaluate(() => JSON.parse(JSON.stringify(window.floatPrecisionReport)));
      rep.backend = b.id; rep.chromeArgs = b.args;
      fs.writeFileSync(path.join(OUT, b.id + '.json'), JSON.stringify(rep, null, 1));
      summary.push({ id: b.id, renderer: rep.device?.renderer, measured: rep.caps?.measured, errs });
    } catch (e) { summary.push({ id: b.id, unavailable: String(e.message).split('\n')[0] }); }
    finally { await browser?.close(); }
  }
  fs.writeFileSync(path.join(OUT, 'backends-summary.json'), JSON.stringify(summary, null, 1));
  console.log(JSON.stringify(summary, null, 1));
})();
