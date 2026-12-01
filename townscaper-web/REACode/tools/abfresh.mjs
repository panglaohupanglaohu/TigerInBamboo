/**
 * abfresh.mjs — ab.mjs 的"关缓存 + 版本号强制重建"版本。
 *
 * 与 ab.mjs 的差别只有两点，但这两点都会让 A/B 变成假数：
 *   ① CDP Network.setCacheDisabled：ESM 模块被 http.server 的 Last-Modified 缓存，
 *      "关掉开关后的第二张"可能仍是旧代码（第 50 轮踩过）。
 *   ② 关开关之后把 town.version 加一（并调 view.townMesh.invalidate()），
 *      否则网格不会重建，B 图和 A 图一模一样 → 差 0.00% 的假阴性。
 *
 *   node tools/abfresh.mjs <url> <js-that-turns-it-off> [outA outB] [w h]
 */
import pw from '/Users/panglaohu/Downloads/TigerInBamboo/REA-agent/node_modules/playwright-core/index.js';
const { chromium } = pw;

const [url, offJs, outA = '/tmp/abf-a.png', outB = '/tmp/abf-b.png', w = '1200', h = '800'] = process.argv.slice(2);
if (!url) {
  console.error('usage: node tools/abfresh.mjs <url> <js> [outA outB] [w h]');
  process.exit(1);
}

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
const cdp = await page.context().newCDPSession(page);
await cdp.send('Network.enable');
await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));

await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(2400);
if (process.env.AB_SETUP) {
  await page.evaluate(process.env.AB_SETUP);
  await page.waitForTimeout(500);
}
const triA = await page.evaluate('window.reaTown?.view?.mesh?.geometry?.attributes?.position?.count / 3 || 0');
const a = await page.screenshot({ path: outA });

if (offJs) {
  await page.evaluate(offJs);
  await page.waitForTimeout(700);
}
const triB = await page.evaluate('window.reaTown?.view?.mesh?.geometry?.attributes?.position?.count / 3 || 0');
const b = await page.screenshot({ path: outB });
await page.close();

const p2 = await browser.newPage();
await p2.setContent('<canvas id="c"></canvas>');
const res = await p2.evaluate(async ([da, db]) => {
  const load = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = u; });
  const [ia, ib] = await Promise.all([load(da), load(db)]);
  const c = document.getElementById('c');
  c.width = ia.width; c.height = ia.height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(ia, 0, 0);
  const A = ctx.getImageData(0, 0, c.width, c.height).data;
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.drawImage(ib, 0, 0);
  const B = ctx.getImageData(0, 0, c.width, c.height).data;
  let sum = 0, moved = 0, max = 0;
  for (let i = 0; i < A.length; i += 4) {
    const d = (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2])) / 3;
    sum += d;
    if (d > 6) moved++;
    if (d > max) max = d;
  }
  const n = A.length / 4;
  return { mean: +(sum / n).toFixed(2), movedPct: +((moved / n) * 100).toFixed(2), max: +max.toFixed(1) };
}, [`data:image/png;base64,${a.toString('base64')}`, `data:image/png;base64,${b.toString('base64')}`]);

console.log(JSON.stringify({ ...res, triA, triB, pageerrors: errs }));
await browser.close();
