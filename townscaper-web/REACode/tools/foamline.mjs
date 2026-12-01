/**
 * foamline.mjs — 岸线白边的"指定扫描行"探针（第 51 轮）。
 *
 * 第 50 轮的卡点：整幅 `pixprobe foam` 会把白墙/白栏杆也算成泡沫（2595 段游程、bbox 满幅），
 * 于是"岸线白边到底几个像素"这个数一直没量准，`src/shore.js` 的 rim 也就没敢动。
 *
 * 解法：不靠颜色猜，靠**差分**。
 *   A = 正常渲染
 *   B = 关掉 skirt（岸线裙边）           → |A-B| 里只有裙边（rim + halo）
 *   C = 关掉城镇网格（岛体 + 倒影）      → |A-C| 里只有陆地
 * 然后在**逐行**上：
 *   陆地宽度 = 该行 landMask 最长游程
 *   白边厚度 = 该行 (foamMask ∧ 近白) 的游程中位数   ← 近白这一层把 halo（水色淡染）排除掉
 * 最后报「白边 / 岛宽」的百分比 —— 与片子用同一个口径量（第 50 轮在片子上量到 0.55%）。
 *
 *   node tools/foamline.mjs <url> [outPrefix] [w h]
 * 输出：outPrefix 三张图（a/b/c）+ JSON。
 */
import pw from '/Users/panglaohu/Downloads/TigerInBamboo/REA-agent/node_modules/playwright-core/index.js';
const { chromium } = pw;

const [url = 'http://127.0.0.1:8765/index.html', pre = '/tmp/foamline', w = '1200', h = '800'] = process.argv.slice(2);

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
await page.waitForTimeout(2500);
// HUD / 学习面板会把水面和岸线盖住 → 全撤
await page.addStyleTag({ content: '#hud,#learnpanel,#toast{display:none!important}' });
await page.waitForTimeout(400);

const shot = async (name) => (await page.screenshot({ path: `${pre}-${name}.png` }));
const A = await shot('a');
// 只关 skirt：浪带（waves）必须留着，否则 pale 的浪会被算成"裙边"，10% 画幅全是浪不是岸线
await page.evaluate(() => { window.reaTown.view.skirt.visible = false; });
await page.waitForTimeout(250);
const B = await shot('b');
await page.evaluate(() => { const v = window.reaTown.view; v.skirt.visible = true; v.mesh.visible = false; if (v.reflection) v.reflection.visible = false; });
await page.waitForTimeout(250);
const C = await shot('c');
const skirtVerts = await page.evaluate(() => window.reaTown.view.skirt.geometry.attributes.position.count);
await page.close();

const p2 = await browser.newPage();
const res = await p2.evaluate(async ([da, db, dc]) => {
  const load = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = u; });
  const [ia, ib, ic] = await Promise.all([load(da), load(db), load(dc)]);
  const mk = (img) => {
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0);
    return x.getImageData(0, 0, c.width, c.height).data;
  };
  const A = mk(ia), B = mk(ib), C = mk(ic);
  const W = ia.width, H = ia.height;
  const lum = (d, i) => (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
  const sat = (d, i) => (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2])) / 255;
  const diff = (P, Q, i) => (Math.abs(P[i] - Q[i]) + Math.abs(P[i + 1] - Q[i + 1]) + Math.abs(P[i + 2] - Q[i + 2])) / 3;

  const runsOf = (mask, y) => {
    const out = [];
    let run = 0;
    for (let x = 0; x < W; x++) {
      if (mask[y * W + x]) run++;
      else if (run) { out.push(run); run = 0; }
    }
    if (run) out.push(run);
    return out;
  };
  const median = (a) => (a.length ? a.slice().sort((p, q) => p - q)[a.length >> 1] : 0);

  const foam = new Uint8Array(W * H), rim = new Uint8Array(W * H), halo = new Uint8Array(W * H), land = new Uint8Array(W * H);
  let foamPx = 0, rimPx = 0, landPx = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    if (diff(A, B, i) > 4) {
      foam[y * W + x] = 1; foamPx++;
      if (lum(A, i) > 0.86 && sat(A, i) < 0.12) { rim[y * W + x] = 1; rimPx++; } else halo[y * W + x] = 1;
    }
    if (diff(A, C, i) > 6) { land[y * W + x] = 1; landPx++; }
  }

  const rows = [];
  for (let y = 0; y < H; y++) {
    const lr = runsOf(land, y).sort((p, q) => q - p);
    const rr = runsOf(rim, y);
    if (!lr.length || lr[0] < 40 || !rr.length) continue;
    rows.push({ y, island: lr[0], rim: median(rr), crossings: rr.length, rimRuns: rr, haloRuns: runsOf(halo, y) });
  }
  // 只信"岛上确实有岸线"的行：白边 <= 岛宽 5%（超过说明那一行量到的是白墙）
  const ok = rows.filter((r) => r.rim / r.island < 0.05);
  const pcts = ok.map((r) => (100 * r.rim) / r.island);
  const allRim = ok.flatMap((r) => r.rimRuns);
  const allHalo = ok.flatMap((r) => r.haloRuns);
  return {
    W, H,
    foamPx, foamPct: +(100 * foamPx / (W * H)).toFixed(2),
    rimPx, rimPct: +(100 * rimPx / (W * H)).toFixed(2),
    landPx, landPct: +(100 * landPx / (W * H)).toFixed(1),
    rowsTested: rows.length, rowsKept: ok.length,
    islandMedianPx: median(ok.map((r) => r.island)),
    rimMedianPx: median(ok.map((r) => r.rim)),
    rimRunMedian: median(allRim),
    rimRunP90: allRim.length ? allRim.slice().sort((p, q) => p - q)[Math.floor(allRim.length * 0.9)] : 0,
    haloRunMedian: median(allHalo),
    haloRunP90: allHalo.length ? allHalo.slice().sort((p, q) => p - q)[Math.floor(allHalo.length * 0.9)] : 0,
    ratioPctMedian: +median(pcts).toFixed(2),
    ratioPctMean: +(pcts.reduce((a, b) => a + b, 0) / (pcts.length || 1)).toFixed(2),
    sample: ok.slice(0, 6).map((r) => [r.y, r.island, r.rim, r.crossings]),
  };
}, [`data:image/png;base64,${A.toString('base64')}`, `data:image/png;base64,${B.toString('base64')}`, `data:image/png;base64,${C.toString('base64')}`]);

console.log(JSON.stringify({ ...res, skirtVerts, pageerrors: errs }, null, 1));
await browser.close();
