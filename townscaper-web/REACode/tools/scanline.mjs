/**
 * scanline.mjs — 沿一条线打印像素 RGB / 亮度（第 51 轮）。
 *
 * 岸线那一圈"白边到底多宽、外面水是变亮还是变暗"，靠游程统计是量不出来的：
 * 游程只给一个宽度，不给"渐变的方向"。这里直接把一条扫描线上的像素原样打出来，
 * 峰在哪、谷在哪、几像素回到水色，一眼就能读。
 *
 *   node tools/scanline.mjs <png> <x0> <y0> <x1> <y1> [step]
 *   node tools/scanline.mjs <png> row <y> <x0> <x1> [step]
 *
 * 输出：每行 `x y  r  g  b   L   sat   <- 标记`
 *   <- 标记：W = 近白（L>0.86 且 sat<0.12）；· = 其它
 */
import pw from '/Users/panglaohu/Downloads/TigerInBamboo/REA-agent/node_modules/playwright-core/index.js';
const { chromium } = pw;

const [file, ...rest] = process.argv.slice(2);
if (!file) { console.error('usage: node tools/scanline.mjs <png> <x0 y0 x1 y1|row y x0 x1> [step]'); process.exit(1); }

let x0, y0, x1, y1, step;
if (rest[0] === 'row') { [y1, x0, x1] = [+rest[1], +rest[2], +rest[3]]; y0 = y1; step = +(rest[4] || 1); }
else { [x0, y0, x1, y1] = rest.slice(0, 4).map(Number); step = +(rest[4] || 1); }

const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true, args: ['--no-sandbox', '--allow-file-access-from-files'],
});
const page = await browser.newPage({ viewport: { width: 300, height: 200 } });
await page.goto('file:///tmp/vidcap/probe.html');

const out = await page.evaluate(async ({ src, x0, y0, x1, y1, step }) => {
  const img = new Image();
  img.src = src;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const W = c.width, H = c.height;
  const d = ctx.getImageData(0, 0, W, H).data;
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / step));
  const rows = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t);
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    const o = (y * W + x) * 4;
    const r = d[o], g = d[o + 1], b = d[o + 2];
    const L = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const sat = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
    rows.push({ x, y, r, g, b, L: +L.toFixed(3), sat: +sat.toFixed(3), w: L > 0.86 && sat < 0.12 });
  }
  return { W, H, rows };
}, { src: 'file://' + file, x0, y0, x1, y1, step });

console.log(`# ${file}  ${out.W}x${out.H}  (${x0},${y0}) -> (${x1},${y1}) step ${step}`);
for (const r of out.rows) console.log(`${String(r.x).padStart(4)} ${String(r.y).padStart(4)}  ${String(r.r).padStart(3)} ${String(r.g).padStart(3)} ${String(r.b).padStart(3)}  ${r.L.toFixed(3)}  ${r.sat.toFixed(3)}  ${r.w ? '<- W' : ''}`);
await browser.close();
