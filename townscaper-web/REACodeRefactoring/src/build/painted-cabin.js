/**
 * painted-cabin.js — 手绘橙木屋贴图（墙板 / 茅草顶）+ 笔触保持的自定义 mip 链（P4 原创重构，纯 CPU、确定性）。
 *
 * 依据 777501038274281472 / 777596437534240768（2016-09-18，artifacts/coverage/<id>-review.md + 抽帧 0 / 44）：
 *   三栋手绘橙木屋（单开间 / 两层 / 三层塔屋）立在锯齿边绿草地片上：橙红竖向木板墙，板缝与木纹是深色墨线，
 *   白色墙角收边，白框窗带深色窗棂，绿门；屋顶黄橙，满是一个个「C」形墨笔小弧（茅草 / 瓦片），屋檐一道墨线带短垂笔。
 *   777596437534240768 原文："I tried out some custom mipmap filtering. I'm def on to something. Not entirely sure what."
 * REACode 只读参考：src/mipcustom.js、src/mipfilter.js（线性空间平均、远处收敛、中景要把对比度还回去）——
 *   它们用棋盘 / 砖纹测试图量四档滤波；R 里已迁成 src/light/mip-chain.js（buildMips / levelStats），这里复用其色彩空间换算做对照。
 * 原创部分：
 *   ① 贴图分两层生成：paint（底色 + 色带笔刷）与 ink（墨线覆盖率 0..1），而不是一张已合成的图；
 *   ② strokeMips：两层分开降采样 —— paint 在线性空间 2×2 平均，ink 覆盖率按面积平均，
 *      再用 c → mix(c, c^γ, s_L) 把细墨线在中景「加粗」（s_L 随级数线性退到 0，远处收敛回真实平均覆盖率，不出摩尔纹）；
 *   ③ strokeRetention：墨线处保住了多少「满墨变暗量」（第 0 级 = 1，box 链随线变细按覆盖率掉）；strokeContrast 量平均亮度 / RMS。
 */
import { srgbToLinear, linearToSrgb, buildMips } from '../light/mip-chain.js';

/** 画面取色（sRGB 0..1）：木板橙红两档、墨、白收边、屋顶黄橙两档、门绿、窗玻璃浅灰。 */
export const CABIN_PALETTE = {
  plank: [0.87, 0.40, 0.17], plankDark: [0.74, 0.29, 0.12], ink: [0.13, 0.08, 0.07], trim: [0.95, 0.94, 0.90],
  roof: [0.99, 0.73, 0.27], roofDark: [0.93, 0.55, 0.16], door: [0.20, 0.46, 0.31], glass: [0.86, 0.89, 0.90],
};

/** 确定性整数哈希 → [0,1)。 */
export function hash01(a, b = 0, c = 0) {
  let h = (Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0; h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const layerBuf = (size) => ({ w: size, h: size, paint: new Float32Array(size * size * 3), ink: new Float32Array(size * size), inkColor: CABIN_PALETTE.ink });
const put = (L, x, y, rgb) => { if (x < 0 || y < 0 || x >= L.w || y >= L.h) return; const i = (y * L.w + x) * 3; L.paint[i] = rgb[0]; L.paint[i + 1] = rgb[1]; L.paint[i + 2] = rgb[2]; };
const inkAt = (L, x, y, v = 1) => { if (x < 0 || y < 0 || x >= L.w || y >= L.h) return; const i = y * L.w + x; L.ink[i] = Math.max(L.ink[i], v); };
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

/**
 * 墙板：size×size，planks 条竖板（每条一档底色 + 沿竖向的低频色带 = 刷子来回刷的深浅），板缝 1px 墨线（按哈希断笔），
 * 木纹短竖笔若干，左右 trim px 白收边（内侧一道墨线），window=true 时中上部一扇白框窗（十字窗棂），door=true 时底部绿门。
 */
export function paintWall({ size = 64, seed = 1, planks = 6, window = false, door = false, trim = 3, palette = CABIN_PALETTE } = {}) {
  const L = layerBuf(size), pw = size / planks;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const p = Math.min(planks - 1, Math.floor(x / pw)), base = mix3(palette.plank, palette.plankDark, hash01(seed, p, 11) * 0.7);
    const band = 0.92 + 0.08 * Math.sin((y / size) * Math.PI * (2 + hash01(seed, p, 12) * 3) + hash01(seed, p, 13) * 6.28) + (hash01(seed, x, y) - 0.5) * 0.04;
    put(L, x, y, shade(base, band));
  }
  for (let p = 1; p < planks; p++) {
    const x = Math.round(p * pw);
    for (let y = 0; y < size; y++) if (hash01(seed, p, (y >> 3) + 100) > 0.12) inkAt(L, x, y);
  }
  const grains = Math.round(size * size / 90);
  for (let g = 0; g < grains; g++) {
    const x = Math.floor(hash01(seed, g, 21) * size), y = Math.floor(hash01(seed, g, 22) * size), len = 2 + Math.floor(hash01(seed, g, 23) * 3);
    for (let k = 0; k < len; k++) inkAt(L, x, y + k, 0.85);
  }
  for (let y = 0; y < size; y++) for (let t = 0; t < trim; t++) { put(L, t, y, palette.trim); put(L, size - 1 - t, y, palette.trim); L.ink[y * size + t] = 0; L.ink[y * size + size - 1 - t] = 0; }
  for (let y = 0; y < size; y++) { inkAt(L, trim, y); inkAt(L, size - 1 - trim, y); }
  const rect = (x0, y0, x1, y1, fill, frame) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { put(L, x, y, fill); L.ink[y * size + x] = 0; }
    if (frame) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x === x0 || x === x1 || y === y0 || y === y1) inkAt(L, x, y);
  };
  if (window) {
    const s = Math.round(size * 0.34), x0 = Math.round((size - s) / 2), y0 = Math.round(size * 0.18);
    rect(x0 - 1, y0 - 1, x0 + s, y0 + s, palette.trim, true);
    rect(x0 + 2, y0 + 2, x0 + s - 3, y0 + s - 3, palette.glass, true);
    for (let k = y0 + 2; k <= y0 + s - 3; k++) inkAt(L, x0 + (s >> 1), k);
    for (let k = x0 + 2; k <= x0 + s - 3; k++) inkAt(L, k, y0 + (s >> 1));
  }
  if (door) {
    const w = Math.round(size * 0.3), h = Math.round(size * 0.5), x0 = Math.round((size - w) / 2);
    rect(x0 - 1, size - h - 1, x0 + w, size - 1, palette.trim, true);
    rect(x0 + 1, size - h + 1, x0 + w - 2, size - 1, palette.door, true);
  }
  return L;
}

/**
 * 茅草 / 瓦顶：黄橙底（上浅下深渐变 + 逐行色带），每 rowH 行一排交错的「C」形墨笔小弧（半径 3–4px，开口朝下），
 * 屋檐最下 2 行一道墨线，檐下按哈希垂下 2–4px 的短笔（画面里屋檐那圈参差的墨线）。
 */
export function paintRoof({ size = 64, seed = 2, rowH = 8, palette = CABIN_PALETTE } = {}) {
  const L = layerBuf(size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const t = y / size, row = Math.floor(y / rowH);
    put(L, x, y, shade(mix3(palette.roof, palette.roofDark, t * 0.75 + hash01(seed, row, 31) * 0.2), 0.96 + (hash01(seed, x, y) - 0.5) * 0.05));
  }
  for (let row = 0; row * rowH < size - rowH; row++) {
    const cy = row * rowH + 4, off = row % 2 ? rowH / 2 : 0;
    for (let cx = off; cx < size; cx += rowH) {
      const r = 3 + hash01(seed, row, cx) * 1.2, jx = Math.round((hash01(seed, cx, row + 50) - 0.5) * 2);
      for (let a = 0; a <= 16; a++) {
        const th = Math.PI * (0.1 + 0.8 * a / 16);
        inkAt(L, Math.round(cx + jx + Math.cos(th) * r), Math.round(cy - Math.sin(th) * r * 0.7), 0.9);
      }
    }
  }
  for (let x = 0; x < size; x++) {
    inkAt(L, x, size - 2); inkAt(L, x, size - 1);
    if (hash01(seed, x, 77) < 0.18) for (let k = 0; k < 2 + Math.floor(hash01(seed, x, 78) * 3); k++) inkAt(L, x, size - 3 - k, 0.8);
  }
  return L;
}

/** 两层合成一张 sRGB 图 { w, h, data: Float32Array(w·h·3) }（与 mip-chain 同格式）：线性空间里 paint 与墨按覆盖率混合。 */
export function composeLayers(L, cover = L.ink) {
  const n = L.w * L.h, data = new Float32Array(n * 3), ink = L.inkColor.map(srgbToLinear);
  for (let i = 0; i < n; i++) {
    const c = Math.max(0, Math.min(1, cover[i]));
    for (let k = 0; k < 3; k++) data[i * 3 + k] = linearToSrgb(srgbToLinear(L.paint[i * 3 + k]) * (1 - c) + ink[k] * c);
  }
  return { w: L.w, h: L.h, data };
}

/**
 * 笔触保持 mip 链：返回 [{ w, h, data, ink, boost }]（data 已合成，可直接上 GPU；ink 为该级未加粗的真实覆盖率）。
 * 第 L 级显示覆盖率 = mix(c, c^gamma, s_L)，s_L = keep·max(0, 1 − L/fade)：中景细线被加粗保住，fade 级之后回到真实平均（远处收敛，不偏暗）。
 */
export function strokeMips(L, { gamma = 0.5, keep = 1, fade = 4 } = {}) {
  const chain = [{ ...composeLayers(L), paint: L.paint, ink: L.ink, inkColor: L.inkColor, boost: 0 }];
  let cur = { w: L.w, h: L.h, paint: L.paint, ink: L.ink, inkColor: L.inkColor }, level = 0;
  while (cur.w > 1 || cur.h > 1) {
    level++;
    const W = Math.max(1, cur.w >> 1), H = Math.max(1, cur.h >> 1), paint = new Float32Array(W * H * 3), ink = new Float32Array(W * H);
    const ix = (x, y) => Math.min(cur.h - 1, y) * cur.w + Math.min(cur.w - 1, x);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const q = [ix(2 * x, 2 * y), ix(2 * x + 1, 2 * y), ix(2 * x, 2 * y + 1), ix(2 * x + 1, 2 * y + 1)], o = y * W + x;
      ink[o] = (cur.ink[q[0]] + cur.ink[q[1]] + cur.ink[q[2]] + cur.ink[q[3]]) / 4;
      for (let k = 0; k < 3; k++) paint[o * 3 + k] = linearToSrgb(q.reduce((s, j) => s + srgbToLinear(cur.paint[j * 3 + k]), 0) / 4);
    }
    cur = { w: W, h: H, paint, ink, inkColor: L.inkColor };
    const s = keep * Math.max(0, 1 - level / fade), shown = ink.map((c) => c + (Math.pow(c, gamma) - c) * s);
    chain.push({ ...composeLayers(cur, shown), paint, ink, inkColor: L.inkColor, boost: s });
  }
  return chain;
}

/** 对照：先合成再用 R mip-chain 的线性 box 降采样（GPU 默认那条路的「正确版」）。 */
export const boxMips = (L) => buildMips(composeLayers(L), { filter: 'linear' });

const lum = (r, g, b) => 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);

/**
 * 笔触保持率：level = strokeMips 的某一级（带该级真实 paint / ink 覆盖率），shown = 同尺寸的显示图（stroke 链自己或 box 链同级）。
 * = Σ c·(L_paint − L_shown) / Σ c·(L_paint − L_ink)：墨线覆盖处实际变暗了满墨变暗量的几成。box 链在线宽 < 像素后≈覆盖率加权平均，迅速掉到 0.5 以下。
 */
export function strokeRetention(level, shown = level) {
  const n = level.w * level.h, ink = level.inkColor ?? CABIN_PALETTE.ink, Li = lum(...ink); let num = 0, den = 0;
  for (let i = 0; i < n; i++) {
    const c = level.ink[i]; if (c <= 0) continue;
    const Lp = lum(level.paint[i * 3], level.paint[i * 3 + 1], level.paint[i * 3 + 2]), Ls = lum(shown.data[i * 3], shown.data[i * 3 + 1], shown.data[i * 3 + 2]);
    num += c * (Lp - Ls); den += c * (Lp - Li);
  }
  return den > 0 ? num / den : 0;
}

/** 线性亮度 RMS 对比度（std）与平均亮度：量笔触糊没糊、远处偏没偏暗。 */
export function strokeContrast(img) {
  const n = img.w * img.h; let s = 0, s2 = 0;
  for (let i = 0; i < n; i++) {
    const v = 0.2126 * srgbToLinear(img.data[i * 3]) + 0.7152 * srgbToLinear(img.data[i * 3 + 1]) + 0.0722 * srgbToLinear(img.data[i * 3 + 2]);
    s += v; s2 += v * v;
  }
  const mean = s / n;
  return { mean, rms: Math.sqrt(Math.max(0, s2 / n - mean * mean)) };
}

/** sRGB Float32 图 → RGBA Uint8（three DataTexture / mipmaps 用）。 */
export function toRGBA8(img) {
  const n = img.w * img.h, out = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.round(Math.max(0, Math.min(1, img.data[i * 3 + k])) * 255); out[i * 4 + 3] = 255; }
  return out;
}
