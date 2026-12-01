// r419: 1042732450730913793 f0500 原尺寸取色 —— 支路线是**纯黄**，不是琥珀。
// 片内最亮 5 个像素 (247,243,74)(244,235,82)(239,235,84)(233,232,88)(228,230,85) ⇒ 色相 56.7–60.8°（均值 58.4°）；
// 改前 `#f2c14e` 是 42.1°（琥珀），差 16°。支路端点还画一圈同色系深黄细环（片内是暗橄榄环）。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CAMPAIGN_COLORS as CC } from '../src/campaign/campaign.js';

const hex = (h) => parseInt(h.replace('#', ''), 16);
function hsv(h) {
  const v = hex(h);
  const r = ((v >> 16) & 255) / 255, g = ((v >> 8) & 255) / 255, b = (v & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let hu = 0;
  if (d > 1e-9) {
    if (mx === r) hu = 60 * (((g - b) / d) % 6);
    else if (mx === g) hu = 60 * ((b - r) / d + 2);
    else hu = 60 * ((r - g) / d + 4);
  }
  if (hu < 0) hu += 360;
  return { hue: hu, sat: mx ? d / mx : 0, val: mx };
}

// ① 支路色相落在片内读数带里（58.4° ± 3°），且是高饱和高亮（不是灰黄）
const branch = hsv(CC.branch);
assert(Math.abs(branch.hue - 58.4) <= 3, `支路色相 ${branch.hue.toFixed(1)}° 应 ≈58.4°（片内 56.7–60.8°）`);
assert(branch.sat > .6 && branch.val > .85, `支路应为饱和亮黄：sat ${branch.sat.toFixed(2)} / v ${branch.val.toFixed(2)}`);
// ② 改前的琥珀色必须被判出界（负对照：不能让「任何黄都通过」）
const old = hsv('#f2c14e');
assert(Math.abs(old.hue - 58.4) > 10, `旧色 ${old.hue.toFixed(1)}° 应被判出界（差 ${(58.4 - old.hue).toFixed(1)}°）`);
// ③ 主路仍是青（不许被顺手改掉）
const main = hsv(CC.main);
assert(main.hue > 170 && main.hue < 190, `主路应仍是青：${main.hue.toFixed(1)}°`);
// ④ 支路端点环：同色系（|Δhue|<25°）、更暗（val 明显低于支路线）
const ring = hsv(CC.branchRing);
let dh = Math.abs(ring.hue - branch.hue); dh = Math.min(dh, 360 - dh);
assert(dh < 25, `端点环应同色系：Δhue ${dh.toFixed(1)}°`);
assert(ring.val < branch.val - .15, `端点环应更暗：${ring.val.toFixed(2)} vs ${branch.val.toFixed(2)}`);
// ⑤ 页面真的在用这组常量（不是只加了个常量没人吃）
const html = readFileSync(new URL('../campaign.html', import.meta.url), 'utf8');
assert(html.includes('CC.branch'), 'campaign.html 必须吃 CAMPAIGN_COLORS.branch');
assert(html.includes('CC.branchRing'), 'campaign.html 必须画支路端点环');
// 只要求**支路绘制路径**不再用琥珀色（COLS 是分区调色板，与支路无关，可以留着 #f2c14e）
assert(!html.includes("kind === 'branch' ? '#f2c14e'"), '旧的琥珀色应从支路绘制路径里消失');
assert(html.includes("get('branchrings')"), '端点环必须有 `?branchrings=0` 关档');

console.log('campaign-branch-color-r419 PASS', JSON.stringify({
  branch: { hex: CC.branch, ...branch }, ring: { hex: CC.branchRing, ...ring }, old: old.hue.toFixed(1), dh: +dh.toFixed(1),
}));
