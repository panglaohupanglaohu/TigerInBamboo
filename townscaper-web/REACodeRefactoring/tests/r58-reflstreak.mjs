// 第 58 批 c3：原版 REACode/src/reflstreak.js → src/water/refl-streak.js 实跑对照
// （1758250248483278925：低分辨率镜像 + 竖向拉丝 + 深度淡出，量核纵横比与横竖梯度比）。
// buildComparison 的渲染器用原版 bouncegi.renderRay（R 里 bouncegi 已改造成 surface-bounce，不再有 makeCanyon/renderRay），两边喂同一个渲染器。
import assert from 'node:assert/strict';
import * as R from '../src/water/refl-streak.js';
import * as O from '../../REACode/src/reflstreak.js';
import { makeCanyon, directLight, renderRay } from '../../REACode/src/bouncegi.js';
import { deepSame } from './r58-port-helpers.mjs';

let n = 0;
// 合成图：上半部分一块暗岛 + 亮水线
const w = 96, h = 80, data = new Uint8ClampedArray(w * h * 4);
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
  const o = (y * w + x) * 4, island = y < 40 && Math.abs(x - 48) < 20 - (40 - y) * 0.3;
  data[o] = island ? 60 : 140; data[o + 1] = island ? 90 : 170; data[o + 2] = island ? 50 : 190; data[o + 3] = 255;
  if ((x * 7 + y * 13) % 11 === 0) data[o] = 230;
}
const img = { w, h, data };
for (const opt of [{}, { radius: 8, taps: 5, wobble: 0, fade: 0, top: 41 }]) { deepSame(R.streak(img, opt), O.streak(img, opt)); n++; }
for (const opt of [{ waterY: 40 }, { waterY: 40, scale: 2, strength: 0.8 }]) { deepSame(R.mirrorDownsample(img, opt), O.mirrorDownsample(img, opt)); n++; }
deepSame(R.gradients(img, { from: 41 }), O.gradients(img, { from: 41 })); n++;
deepSame(R.verticalCorrLength(img, { from: 41 }), O.verticalCorrLength(img, { from: 41 })); n++;
const k = R.kernelExtent(); deepSame(k, O.kernelExtent()); n++;
assert.ok(k.aspect >= 5, `拉丝核竖长 ${k.kernelY}×${k.kernelX}`); n++;
const field = makeCanyon({ res: 40 }), light = directLight(field);
const cR = R.buildComparison(renderRay, field, light, { w: 120, h: 100 }), cO = O.buildComparison(renderRay, field, light, { w: 120, h: 100 });
deepSame(cR.numbers, cO.numbers); deepSame(cR.streaked, cO.streaked); n += 2;
const N = cR.numbers;
assert.ok(N.gradYAfter < N.gradYBefore * 0.8 && Math.abs(N.gradXAfter - N.gradXBefore) < 0.1, `拉丝只糊竖向：gy ${N.gradYBefore}→${N.gradYAfter}，gx ${N.gradXBefore}→${N.gradXAfter}`); n++;
console.log(`r58-reflstreak: ${n} 项断言通过（核 ${k.kernelY}×${k.kernelX} 纵横比 ${k.aspect}；竖向梯度 ${N.gradYBefore}→${N.gradYAfter}，横向 ${N.gradXBefore}→${N.gradXAfter}）`);
