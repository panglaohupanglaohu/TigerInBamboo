// 小队命令旗（order-badge.js）纯算法测试。来源：827561690896162816（屏幕定尺 26×34 的盾形「!」旗 + 竖向避让）。
import assert from 'node:assert/strict';
import { BADGE, GLYPHS, badgeSize, naiveSize, layoutBadges, overlaps, rasterBadge, measureBadges, spriteScaleForPixels } from '../src/badnorth/order-badge.js';

// 定尺 vs 反例：按深度投影会随距离缩放，定尺不会
assert.deepEqual(badgeSize(), { w: 26, h: 34 });
assert.ok(naiveSize(2).h < BADGE.h && naiveSize(0.5).h > BADGE.h);
assert.ok(Math.abs(BADGE.w / BADGE.h - BADGE.aspect) < 0.01);

// 布局：挤在一起的 6 个小队避让后互不重叠；'none' 的不画；横向远离的不被顶
const squads = [
  { x: 100, y: 200, state: 'order' }, { x: 108, y: 204, state: 'order' }, { x: 95, y: 198, state: 'rally' },
  { x: 112, y: 210, state: 'routed' }, { x: 300, y: 200, state: 'order' }, { x: 104, y: 206, state: 'none' },
];
const raw = squads.filter((s) => s.state !== 'none').map((s) => ({ ...s, bx: s.x - 13, by: s.y - 34 * 1.45 }));
assert.ok(overlaps(raw) > 0, '不避让时确实有重叠');
const laid = layoutBadges(squads);
assert.equal(laid.length, 5);
assert.equal(overlaps(laid), 0, '避让后零重叠');
const far = laid.find((s) => s.x === 300);
assert.equal(far.by, 200 - 34 * 1.45, '孤立小队不被挪');
for (const s of laid) assert.ok(s.by <= s.y - 34 * 1.45 + 1e-9, '只往上顶不往下压');

// 光栅：三种状态都能画；像素里量出的旗面包围盒就是定尺（scale 2 → 52×68 内）
for (const state of Object.keys(GLYPHS)) {
  const img = rasterBadge(state, { scale: 2 });
  assert.equal(img.width, (26 + 2 * (Math.ceil(26 * BADGE.barOverhang) + 1)) * 2);
  assert.equal(img.height, (34 + BADGE.barH + 3) * 2);
  const boxes = measureBadges(img, img.width, img.height);
  assert.ok(boxes.length >= 1, state + ' 量到旗面');
  const big = boxes.sort((a, b) => b.px - a.px)[0];
  assert.ok(big.w <= img.rect.w && big.h <= img.rect.h, `${state} 旗面 ${big.w}×${big.h} 不超出盾体`);
  assert.ok(big.w >= img.rect.w * 0.5 && big.h >= img.rect.h * 0.5, `${state} 旗面占盾体大半`);
}
// 不同状态字形不同 → 像素不同
const d1 = rasterBadge('order').data, d2 = rasterBadge('rally').data;
let diff = 0; for (let i = 0; i < d1.length; i++) if (d1[i] !== d2[i]) diff++;
assert.ok(diff > 0);
// 改色：旗面换色后按原色量不到
const recol = rasterBadge('order', { colors: { field: '#d04040' } });
assert.equal(measureBadges(recol, recol.width, recol.height).length, 0);

// Sprite 定尺换算：fov 90° 时 P11=1 → scale = 2px/H
assert.ok(Math.abs(spriteScaleForPixels(40, 800, 90) - 0.1) < 1e-12);
assert.ok(spriteScaleForPixels(40, 800, 50) < spriteScaleForPixels(40, 800, 90), '窄视角下同像素需更小 scale');
console.log('✓ order-badge：定尺 / 避让零重叠 / 软件光栅 + 像素量尺 / Sprite 换算');
