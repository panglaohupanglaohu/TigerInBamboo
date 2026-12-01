// r419: 926890207298899969 —— 白模档（`?clay=1`）水面到底该不该去彩。
// 片内读数（420×420，取 y=300..419 的水面像素，按 sat=(max-min)/max）：
//   白模段 0022/0025/0029 = .135/.135/.136、0110/0114 = .155/.156、0199/0203 = .158/.158、0280/0285 = .131/.130
//   彩色段 0010 = .149、0100 = .177、0190 = .177、0330 = .150
// ⇒ 白模档的水**仍然偏粉紫**（不是灰），只是饱和度掉了约 24%（0.135/0.177 = 0.76）。
// 门禁：k=0 逐位不变；k=.24 时 sat 比值落在 0.70–0.82；亮度不变；四个色各自独立可还原。
import assert from 'node:assert/strict';
import { CLAY_WATER_DESAT, clayWaterColors, desaturateHexTowardGray, hexSaturation } from '../src/world/clay-water.js';

// 本仓默认水色（view.js 的 uniforms）
const BASE = { shallow: 0x5f9fa8, deep: 0x4f8f99, sky: 0x78b1b8, background: 0x6aa8b0 };

// ① k=0 逐位不变
for (const k of ['shallow', 'deep', 'sky', 'background']) assert.equal(desaturateHexTowardGray(BASE[k], 0), BASE[k], `k=0 必须逐位不变：${k}`);

// ② 默认 k=.24：饱和度降到 0.70–0.82 倍（片内 0.76），亮度（Rec.709）不变超过 1/255
const out = clayWaterColors(BASE);
const luma = (hex) => 0.2126 * ((hex >> 16) & 255) + 0.7152 * ((hex >> 8) & 255) + 0.0722 * (hex & 255);
for (const key of ['shallow', 'deep', 'sky', 'background']) {
  const ratio = hexSaturation(out[key]) / hexSaturation(BASE[key]);
  assert(ratio > 0.70 && ratio < 0.82, `${key} 饱和比 ${ratio.toFixed(3)} 应落在 0.70–0.82（片内 0.76）`);
  assert(Math.abs(luma(out[key]) - luma(BASE[key])) <= 1.0, `${key} 亮度应守恒（差 ${(luma(out[key]) - luma(BASE[key])).toFixed(2)}）`);
  assert.notEqual(out[key], BASE[key], `${key} 必须真的动过（否则等于没接线）`);
}

// ③ 单调 + 不会过冲：k 越大越灰，k=1 时三通道相等（纯灰）
const sats = [0, .24, .5, .75, 1].map((k) => hexSaturation(desaturateHexTowardGray(BASE.shallow, k)));
for (let i = 1; i < sats.length; i++) assert(sats[i] < sats[i - 1] + 1e-9, `k 单调递减：${sats}`);
const gray = desaturateHexTowardGray(BASE.shallow, 1);
assert.equal(hexSaturation(gray), 0, 'k=1 必须是纯灰');
assert.equal(((gray >> 16) & 255), (gray & 255), 'k=1 时 r==b');

// ④ 不改入参（关档要能按原值还原）
const snapshot = { ...BASE };
clayWaterColors(BASE);
assert.deepEqual(BASE, snapshot, 'clayWaterColors 不许改入参');

// ⑤ 参数校验
assert.throws(() => desaturateHexTowardGray(BASE.shallow, -.1), RangeError);
assert.throws(() => desaturateHexTowardGray(BASE.shallow, 1.1), RangeError);
assert.throws(() => desaturateHexTowardGray('0x5f9fa8', .2), RangeError);
assert.throws(() => clayWaterColors({ shallow: 1 }), RangeError);

console.log('clay-water-r419 PASS', JSON.stringify({
  k: CLAY_WATER_DESAT,
  base: Object.fromEntries(Object.entries(BASE).map(([k, v]) => [k, [v.toString(16), hexSaturation(v).toFixed(3)]])),
  clay: Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [v.toString(16), hexSaturation(v).toFixed(3)]])),
  satRatio: Object.fromEntries(Object.keys(BASE).map((k) => [k, +(hexSaturation(out[k]) / hexSaturation(BASE[k])).toFixed(3)])),
}));
