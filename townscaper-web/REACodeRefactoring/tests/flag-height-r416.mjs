// r416 · 926834721392340992：军旗旗面高度标定。
// 旧实现写死 H = 0.10（代码里自带注释 "not an exact source measurement"）⇒ 0.10/0.18 = 0.556 兵高，
// 片内读数是 0.6–0.7 兵高。本测两段：
//   ① 纯换算（旗面高 / 兵高 / 挂点 / 放大倍数 / 非法输入）；
//   ② 在**真实 Battle**（fixture 起真岛 + 真 update）里量旗面条带顶点的垂直跨度，必须等于标定值而不是 0.10。
import assert from 'node:assert/strict';
import { makeIsland, makeView, Battle } from './fixtures/g5-battle.mjs';
import { UNIT_TOP, BANNER_H_RATIO, FLAG_HANG_Y, bannerHeight, bannerHeightRatio, bannerBottomY } from '../src/badnorth/flag-metrics.js';

// ① 纯换算
assert.equal(UNIT_TOP, 0.18, '兵高 = 躯干 0.12 + 头盔球顶 0.145+0.035');
assert.equal(BANNER_H_RATIO, 0.65);
assert(Math.abs(bannerHeight() - 0.117) < 1e-12, `默认旗面高应为 0.117，实得 ${bannerHeight()}`);
assert(Math.abs(bannerHeightRatio() - 0.65) < 1e-12);
assert(Math.abs(bannerHeight({ scale: 2.5 }) - 0.2925) < 1e-12, '龙纛 ×2.5 必须同比放大');
assert(Math.abs(bannerBottomY() - (FLAG_HANG_Y - 0.117)) < 1e-12);
assert(bannerBottomY() > UNIT_TOP * 2.5, `旗面下沿 ${bannerBottomY().toFixed(3)} 必须远高于头顶 ${UNIT_TOP}`);

// 旧档落在片内带之外（0.6–0.7）—— 这就是本轮要改的理由，写在断言里防回退
assert(0.10 / UNIT_TOP < 0.6, `旧档 0.10 = ${(0.10 / UNIT_TOP).toFixed(3)} 兵高，低于片内 0.6–0.7`);

for (const bad of [{ unitTop: 0 }, { unitTop: -1 }, { ratio: 0 }, { ratio: 1.5 }, { scale: 0 }, { scale: NaN }])
  assert.throws(() => bannerHeight(bad), RangeError, `必须拒绝 ${JSON.stringify(bad)}`);
assert.throws(() => bannerBottomY({ scale: 0 }), RangeError);

// ② 真实 Battle：旗面条带 = (SEG+1)×2 个顶点，第 0 行挂点在杆顶、第 1 行往下 H·(1-0.25u)
const { world, index } = makeIsland('quad', 7);
const b = new Battle(makeView(world, index));
b.start(world);
b.nextWave = 1e9;
for (let k = 0; k < 12; k++) b.update(1 / 30);
assert(b.squads.length >= 1, '岛上必须有小队');
const cloth = b.squads[0].flag.userData.cloth;
const pos = cloth.geometry.attributes.position;
assert.equal(pos.count, 22, '条带必须是 (10+1)×2 个顶点');
let top = -Infinity, bottom = Infinity;
for (let i = 0; i < pos.count; i++) { top = Math.max(top, pos.getY(i)); bottom = Math.min(bottom, pos.getY(i)); }
const span = top - bottom;
assert(Math.abs(span - 0.117) < 2e-3, `旗面垂直跨度应为 0.117，实得 ${span.toFixed(4)}`);
assert(Math.abs(span / UNIT_TOP - 0.65) < .02, `旗面/兵高应为 0.65，实得 ${(span / UNIT_TOP).toFixed(3)}`);
assert(span > 0.10 * 1.05, `必须比旧档 0.10 高（旧档 ${0.10}，实得 ${span.toFixed(4)}）`);
// 旗尾稍窄：u=1 处跨度 = 0.75H
const tail = pos.getY(20) - pos.getY(21);
assert(Math.abs(tail - 0.117 * .75) < 2e-3, `旗尾跨度应为 0.75H = ${(0.117 * .75).toFixed(4)}，实得 ${tail.toFixed(4)}`);
// 下沿不遮头盔：旗面最低点相对旗杆基座仍高于兵高
const gy = b.squads[0].flag.position.y;
assert(bottom - gy > UNIT_TOP, `旗面最低点相对旗座 ${(bottom - gy).toFixed(3)} 必须高于兵高 ${UNIT_TOP}`);
console.log(`PASS flag height ${span.toFixed(4)} = 0.65 × ${UNIT_TOP} (old 0.10 = 0.556), tail ${tail.toFixed(4)} = 0.75H, bottom +${(bottom - gy).toFixed(3)} above base, 22 vertices`);
