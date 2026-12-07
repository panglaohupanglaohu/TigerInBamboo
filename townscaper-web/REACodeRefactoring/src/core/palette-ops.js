/**
 * palette-ops.js — 材质色表的三种整体调色：主色归并（加权 k-means）、整体色调（HSL 旋转/缩放/偏移）、靠向风格包最近色。
 * 纯数据（0–1 RGB / '#rrggbb'），不 import three。
 *
 * 学自 1200520827898343425（调色板换色：REACode src/palette.js 的 hexToRgb / rgbToHsl / hslToRgb / mixPalette）。
 * 通用场景工坊 scene.palette-unify / scene.tone / scene.style-pack 的实现落点。
 */

export const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
export const rgb2hex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
export function rgb2hsl([r, g, b]) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return [0, 0, l]; const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h / 6, s, l]; }
export function hsl2rgb([h, s, l]) { if (!s) return [l, l, l]; const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }; return [f(h + 1 / 3), f(h), f(h - 1 / 3)]; }
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/**
 * 确定性加权 k-means：pts [{ id, c:[r,g,b], w }]；初始中心按权重降序（同权按 id）取前 k 个，迭代 iterations 次。
 * 返回 { centers, labels }（labels[j] 是 pts[j] 所属中心）。
 */
export function weightedKMeans(pts, k, iterations = 12) {
  let centers = [...pts].sort((a, b) => b.w - a.w || a.id.localeCompare(b.id)).slice(0, k).map((x) => x.c.slice());
  let labels = [];
  for (let it = 0; it < iterations; it++) {
    labels = pts.map((x) => { let bi = 0, bd = 9; centers.forEach((c, i) => { const d = dist(x.c, c); if (d < bd) { bd = d; bi = i; } }); return bi; });
    centers = centers.map((c, i) => { const mem = pts.filter((_, j) => labels[j] === i); const W = mem.reduce((a, x) => a + x.w, 0); return W ? [0, 1, 2].map((d) => mem.reduce((a, x) => a + x.c[d] * x.w, 0) / W) : c; });
  }
  return { centers, labels };
}

/** 主色归并：materials [{ id, color, uses }] → { colors:{id:hex}, centers:[hex] }，每色向所属主色靠拢 strength。 */
export function unifyPalette(materials, { colors: n, strength }) {
  const pts = materials.map((m) => ({ id: m.id, c: hex2rgb(m.color), w: Math.max(1, m.uses) }));
  const k = Math.min(n, pts.length), { centers, labels } = weightedKMeans(pts, k);
  const colors = {}; pts.forEach((x, j) => { colors[x.id] = rgb2hex(mix(x.c, centers[labels[j]], strength)); });
  return { colors, k, centers: centers.map(rgb2hex) };
}

/** 整体色调：色相旋转 hue°、饱和度 ×sat、明度 +light（钳到 0–1）。 */
export function toneShift(hex, { hue, sat, light }) {
  const [h, s, l] = rgb2hsl(hex2rgb(hex));
  return rgb2hex(hsl2rgb([(h + hue / 360 + 1) % 1, Math.min(1, s * sat), Math.max(0, Math.min(1, l + light))]));
}

/** 靠向色板里 RGB 距离最近的颜色 strength（色板为 0–1 RGB 数组）。 */
export function nearestPaletteMix(hex, palette, strength) {
  const c = hex2rgb(hex); let best = palette[0], bd = 9;
  for (const q of palette) { const d = dist(c, q); if (d < bd) { bd = d; best = q; } }
  return rgb2hex(mix(c, best, strength));
}
