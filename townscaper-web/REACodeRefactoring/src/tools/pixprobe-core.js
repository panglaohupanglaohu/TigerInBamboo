/**
 * pixprobe-core.js — 从抽出的帧图里量数字（不靠眼睛估）的纯算法部分。
 * 重构自 REACode/tools/pixprobe.mjs（2026-11-26 新增）：原版把算法塞在 Chrome 页面里跑，
 * 这里拆成纯函数，输入 { data: RGBA Uint8 数组, width, height }，node 与浏览器都能用。
 *
 * 模式（与原版同口径、同阈值）：
 *   foam  : 近白（L>0.94 且饱和<0.10）像素的水平游程 = 岸线泡沫带厚度
 *   badge : 亮蓝白（b>120、b-r>35、L>0.42）四连通块边长 = 单位等级徽章屏幕尺寸（块≥12px）
 *   area  : 与四角+上中均值色差 >22·√3 的像素 = 建造进度面积
 *   color : 16 级量化色簇 top-5 + 按色相分段均值（屋顶黄/墙红关系）
 *   crop  : 最近邻放大裁切，返回新的 RGBA 图
 */

const lum = (r, g, b) => (0.299 * r + 0.587 * g + 0.114 * b) / 255;
const hex = (r, g, b) => '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
function hue(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (!d) return 0;
  let h = mx === r ? 60 * (((g - b) / d) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  return h < 0 ? h + 360 : h;
}

export const PIXPROBE_MODES = ['foam', 'badge', 'area', 'color', 'crop'];

export function probeFoam({ data: d, width: W, height: H }) {
  let n = 0; const runs = []; const bbox = [W, H, 0, 0];
  for (let y = 0; y < H; y++) {
    let run = 0;
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2];
      const sat = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
      if (lum(r, g, b) > 0.94 && sat < 0.10) {
        n++; run++;
        bbox[0] = Math.min(bbox[0], x); bbox[2] = Math.max(bbox[2], x);
        bbox[1] = Math.min(bbox[1], y); bbox[3] = Math.max(bbox[3], y);
      } else if (run) { runs.push(run); run = 0; }
    }
    if (run) runs.push(run);
  }
  runs.sort((a, b) => a - b);
  const med = runs.length ? runs[runs.length >> 1] : 0;
  const mean = runs.reduce((a, b) => a + b, 0) / (runs.length || 1);
  return { mode: 'foam', W, H, whitePx: n, pct: +(100 * n / (W * H)).toFixed(2), runs: runs.length, runMed: med, runMean: +mean.toFixed(2), bbox };
}

export function probeBadge({ data: d, width: W, height: H }) {
  const mask = new Uint8Array(W * H);
  for (let p = 0; p < W * H; p++) {
    const r = d[p * 4], g = d[p * 4 + 1], b = d[p * 4 + 2];
    if (b > 120 && b - r > 35 && lum(r, g, b) > 0.42) mask[p] = 1;
  }
  const seen = new Uint8Array(W * H); const blobs = [];
  for (let i = 0; i < W * H; i++) {
    if (!mask[i] || seen[i]) continue;
    const st = [i]; seen[i] = 1; let minx = W, maxx = 0, miny = H, maxy = 0, cnt = 0;
    while (st.length) {
      const p = st.pop(); const x = p % W, y = (p - x) / W; cnt++;
      if (x < minx) minx = x; if (x > maxx) maxx = x;
      if (y < miny) miny = y; if (y > maxy) maxy = y;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const q = ny * W + nx;
        if (mask[q] && !seen[q]) { seen[q] = 1; st.push(q); }
      }
    }
    if (cnt >= 12) blobs.push({ w: maxx - minx + 1, h: maxy - miny + 1, px: cnt, ar: +((maxx - minx + 1) / (maxy - miny + 1)).toFixed(2) });
  }
  blobs.sort((a, b) => b.px - a.px);
  return { mode: 'badge', W, H, blobs: blobs.slice(0, 6), count: blobs.length };
}

export function probeArea({ data: d, width: W, height: H }) {
  // 背景是均匀灰蓝：取四角 + 上中 5 点均值作背景色
  const bg = [0, 0, 0]; let bn = 0;
  for (const [x, y] of [[2, 2], [W - 3, 2], [2, H - 3], [W - 3, H - 3], [W >> 1, 2]]) {
    const i = (y * W + x) * 4; bg[0] += d[i]; bg[1] += d[i + 1]; bg[2] += d[i + 2]; bn++;
  }
  bg[0] /= bn; bg[1] /= bn; bg[2] /= bn;
  let n = 0;
  for (let i = 0; i < W * H * 4; i += 4) {
    const dr = d[i] - bg[0], dg = d[i + 1] - bg[1], db = d[i + 2] - bg[2];
    if (dr * dr + dg * dg + db * db > 22 * 22 * 3) n++;
  }
  return { mode: 'area', W, H, bg: bg.map(v => Math.round(v)), area: n, pct: +(100 * n / (W * H)).toFixed(2) };
}

export function probeColor({ data: d, width: W, height: H }) {
  const N = W * H * 4;
  const hist = new Map();
  for (let i = 0; i < N; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const k = (r >> 4) + ',' + (g >> 4) + ',' + (b >> 4);
    const e = hist.get(k) || [0, 0, 0, 0];
    e[0]++; e[1] += r; e[2] += g; e[3] += b; hist.set(k, e);
  }
  const top = [...hist.values()].sort((a, b) => b[0] - a[0]).slice(0, 5).map(e => {
    const r = Math.round(e[1] / e[0]), g = Math.round(e[2] / e[0]), b = Math.round(e[3] / e[0]);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    return { rgb: [r, g, b], hex: hex(r, g, b), pct: +(100 * e[0] / (W * H)).toFixed(2), h: Math.round(hue(r, g, b)), s: +(mx ? (mx - mn) / mx : 0).toFixed(2), v: +(mx / 255).toFixed(2) };
  });
  // 屋顶（黄）和墙（红）在 top-N 里常被背景挤掉，按色相段取均值才量得到"墙→屋顶"色相关系
  const bands = [[0, 25], [25, 50], [50, 75], [75, 160], [160, 260], [260, 360]].map(([lo, hi]) => {
    let n = 0, r = 0, g = 0, b = 0;
    for (let i = 0; i < N; i += 4) {
      const rr = d[i], gg = d[i + 1], bb = d[i + 2];
      const mx = Math.max(rr, gg, bb), dd = mx - Math.min(rr, gg, bb);
      if (!dd || mx < 60 || dd / mx < 0.35) continue;
      const h = hue(rr, gg, bb);
      if (h < lo || h >= hi) continue;
      n++; r += rr; g += gg; b += bb;
    }
    if (!n) return { band: `${lo}-${hi}`, n: 0 };
    const R = Math.round(r / n), G = Math.round(g / n), B = Math.round(b / n);
    const mx = Math.max(R, G, B), dd = mx - Math.min(R, G, B);
    return { band: `${lo}-${hi}`, n, hex: hex(R, G, B), h: Math.round(hue(R, G, B)), s: +(dd / mx).toFixed(2), v: +(mx / 255).toFixed(2) };
  }).filter(x => x.n > 200);
  return { mode: 'color', W, H, top, bands };
}

/** 最近邻放大裁切（原版 imageSmoothingEnabled=false 的 drawImage）。 */
export function cropImage({ data: d, width: W, height: H }, cx, cy, cw, ch, sc) {
  const w = cw * sc, h = ch * sc, out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sx = Math.min(W - 1, Math.max(0, cx + Math.floor(x / sc))), sy = Math.min(H - 1, Math.max(0, cy + Math.floor(y / sc)));
    const s = (sy * W + sx) * 4, t = (y * w + x) * 4;
    out[t] = d[s]; out[t + 1] = d[s + 1]; out[t + 2] = d[s + 2]; out[t + 3] = d[s + 3];
  }
  return { data: out, width: w, height: h };
}

export function probeImage(mode, img) {
  if (mode === 'foam') return probeFoam(img);
  if (mode === 'badge') return probeBadge(img);
  if (mode === 'area') return probeArea(img);
  if (mode === 'color') return probeColor(img);
  throw new Error('未知模式：' + mode);
}
