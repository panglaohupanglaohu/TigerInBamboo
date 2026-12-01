/** r419：白模档（`?clay=1`）里的**海面**要不要一起去彩。
 *
 * 片内读数（926890207298899969，420×420，4 段白模：0020–0030 / 0104–0116 / 0196–0205 / 0277–0287）：
 * 取画面下部 y=300..419 的水面（r+g+b>240 的像素，约 50 400 个/帧）算 HSV 里的
 * `sat=(max-min)/max`，白模段 0.131–0.136、彩色段 0.149–0.177 ⇒ **白模档的水仍然偏粉紫**，
 * 只是饱和度掉了约 **24%**（0.135/0.177 = 0.76），并没有变成灰。
 * 所以这一档不是「把海刷白」，而是「往中性色收 24%」：r417 记的「海天仍彩色」是**误记**，
 * 需要补的是这个 0.24 的收敛量，不是去饱和到 0。
 */
export const CLAY_WATER_DESAT = 0.24;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** 把一个 sRGB 十六进制色往它的亮度（Rec.709 灰）线性收 `k`。`k=0` 逐位返回原值。 */
export function desaturateHexTowardGray(hex, k = CLAY_WATER_DESAT) {
  if (!Number.isInteger(hex) || hex < 0 || hex > 0xffffff) throw new RangeError('hex must be 0x000000..0xffffff');
  if (!Number.isFinite(k) || k < 0 || k > 1) throw new RangeError('k must be 0..1');
  const r = ((hex >> 16) & 255) / 255, g = ((hex >> 8) & 255) / 255, b = (hex & 255) / 255;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const mix = (v) => Math.round(clamp01(v + (y - v) * k) * 255);
  return (mix(r) << 16) | (mix(g) << 8) | mix(b);
}

/** `sat=(max-min)/max`（片内就是按这个量的），黑像素记 0。 */
export function hexSaturation(hex) {
  const r = ((hex >> 16) & 255) / 255, g = ((hex >> 8) & 255) / 255, b = (hex & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  return mx ? (mx - mn) / mx : 0;
}

/** 白模档要收哪几个颜色：浅水 / 深水 / 天光 / 场景背景。返回新值表（不改入参）。 */
export function clayWaterColors(colors, k = CLAY_WATER_DESAT) {
  if (!colors || typeof colors !== 'object') throw new RangeError('colors object required');
  const out = {};
  for (const key of ['shallow', 'deep', 'sky', 'background']) {
    const v = colors[key];
    if (!Number.isInteger(v)) throw new RangeError(`colors.${key} must be a hex integer`);
    out[key] = desaturateHexTowardGray(v, k);
  }
  return out;
}
