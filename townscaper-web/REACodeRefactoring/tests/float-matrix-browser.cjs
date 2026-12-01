// 第 59 批 floatprobe 跨设备真机矩阵：float-precision.html 本机自报告自动并入汇总；粘贴另一台设备的 JSON 后设备数 +1，
// 目录外组合（mediump 运算）被单列。用法：python3 tools/serve.py 8784 后 PORT=8784 node tests/float-matrix-browser.cjs
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const p = await browser.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://localhost:${process.env.PORT || 8769}/float-precision.html`);
  await p.waitForFunction(() => window.floatProbeMatrix, null, { timeout: 120000 });
  const own = await p.evaluate(() => { localStorage.removeItem('floatprobe.reports'); document.querySelector('#clr').click(); const M = window.floatProbeMatrix; return { n: M.n, claimed: Object.keys(M.claimed), rows: document.querySelectorAll('#merged tr').length, gpuAgree: M.devices[0]?.rows.filter((r) => r.agree === true).length }; });
  const foreign = await p.evaluate(() => {
    const m = { mediumpBits: 10, highpBits: 23, halfRounding: 'rtz', unorm8Rounding: 'rtz', filterBits: 8 };
    const path = (store) => ({ store, arith: 'mediump', filterBits: 8 });
    const rep = { device: { renderer: 'Mali-test', version: 'WebGL 2.0' }, caps: { measured: m }, predicted: { RGBA32F: { path: path('f32'), predictedVsReference: { meanAbsError: 1e-3 } }, RGBA16F: { path: path('f16-rtz'), predictedVsReference: { meanAbsError: 2e-3 } } } };
    document.querySelector('#imp').value = JSON.stringify(rep); document.querySelector('#doimp').click();
    const M = window.floatProbeMatrix; return { n: M.n, novel: Object.keys(M.novel), stored: JSON.parse(localStorage.getItem('floatprobe.reports')).length, stat: document.querySelector('#mstat').textContent };
  });
  await browser.close();
  const ok = own.n === 1 && own.claimed.includes('fp32') && own.rows === 3 && foreign.n === 2 && foreign.novel.length === 2 && foreign.stored === 1 && !errs.length;
  console.log(ok ? 'PASS' : 'FAIL', 'float-matrix', JSON.stringify({ own, foreign, errs }));
  process.exit(ok ? 0 : 1);
})();
